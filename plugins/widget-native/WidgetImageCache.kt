package com.flashlens.app.widget

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

object WidgetImageCache {
    private const val DIR_NAME = "widget_thumbs"
    private const val MAX_CACHE_FILES = 80
    private const val THUMB_SIZE_PX = 160
    private val executor: ExecutorService = Executors.newFixedThreadPool(3)

    fun runAsync(task: () -> Unit) {
        executor.execute {
            try {
                task()
            } catch (_: Exception) {
            }
        }
    }

    fun prefetch(context: Context, urls: List<String>) {
        val appCtx = context.applicationContext
        val seen = HashSet<String>()
        var count = 0
        for (raw in urls) {
            if (count >= 30) break
            val url = raw.trim()
            if (url.isEmpty() || !seen.add(url)) continue
            if (!url.startsWith("http://") && !url.startsWith("https://")) continue

            val dir = getCacheDir(appCtx)
            val cacheFile = File(dir, "${sha256(url)}.jpg")
            if (cacheFile.exists() && cacheFile.length() > 512L) continue

            count++
            executor.execute {
                try {
                    resolveOrDownload(appCtx, url)
                } catch (_: Exception) {
                }
            }
        }
    }

    fun resolveOrDownload(context: Context, rawUrl: String): String? {
        val urlStr = rawUrl.trim()
        if (urlStr.isEmpty()) return null

        if (urlStr.startsWith("data:image")) {
            return urlStr
        }

        if (urlStr.startsWith("file://")) {
            val localFile = File(urlStr.removePrefix("file://"))
            return if (localFile.exists() && localFile.length() > 0L) urlStr else null
        }

        if (!urlStr.startsWith("http://") && !urlStr.startsWith("https://")) {
            return null
        }

        val appCtx = context.applicationContext
        val dir = getCacheDir(appCtx)
        val hash = sha256(urlStr)
        val cacheFile = File(dir, "$hash.jpg")
        if (cacheFile.exists() && cacheFile.length() > 512L) {
            return "file://${cacheFile.absolutePath}"
        }

        val decoded = downloadBitmap(urlStr) ?: return null
        val square = centerCropAndScale(decoded, THUMB_SIZE_PX)
        if (square !== decoded) {
            decoded.recycle()
        }

        val tmpFile = File(dir, "$hash-${Thread.currentThread().id}.tmp")
        return try {
            FileOutputStream(tmpFile).use { fos ->
                square.compress(Bitmap.CompressFormat.JPEG, 85, fos)
                fos.flush()
            }
            if (!square.isRecycled) {
                square.recycle()
            }
            if (tmpFile.exists() && tmpFile.length() > 512L) {
                if (cacheFile.exists()) cacheFile.delete()
                tmpFile.renameTo(cacheFile)
                pruneCacheIfNeeded(dir)
                "file://${cacheFile.absolutePath}"
            } else {
                tmpFile.delete()
                null
            }
        } catch (_: Exception) {
            tmpFile.delete()
            if (!square.isRecycled) {
                square.recycle()
            }
            null
        }
    }

    private fun downloadBitmap(initialUrl: String): Bitmap? {
        var currentUrl = initialUrl
        for (redirect in 0 until 4) {
            var conn: HttpURLConnection? = null
            try {
                conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                    instanceFollowRedirects = true
                    connectTimeout = 5000
                    readTimeout = 7000
                    setRequestProperty("User-Agent", "FlashLens/1.1")
                    setRequestProperty("Accept", "image/*,*/*;q=0.8")
                    connect()
                }

                val code = conn.responseCode
                if (code == HttpURLConnection.HTTP_MOVED_TEMP ||
                    code == HttpURLConnection.HTTP_MOVED_PERM ||
                    code == 307 ||
                    code == 308
                ) {
                    val location = conn.getHeaderField("Location") ?: return null
                    currentUrl = URL(URL(currentUrl), location).toString()
                    conn.disconnect()
                    continue
                }

                if (code !in 200..299) {
                    return null
                }

                conn.inputStream.use { stream ->
                    return BitmapFactory.decodeStream(stream)
                }
            } catch (_: Exception) {
                return null
            } finally {
                conn?.disconnect()
            }
        }
        return null
    }

    private fun centerCropAndScale(src: Bitmap, targetSize: Int): Bitmap {
        val w = src.width
        val h = src.height
        if (w <= 0 || h <= 0) return src
        val minEdge = minOf(w, h)
        val x = (w - minEdge) / 2
        val y = (h - minEdge) / 2
        val cropped = Bitmap.createBitmap(src, x, y, minEdge, minEdge)
        return if (minEdge == targetSize) {
            cropped
        } else {
            val scaled = Bitmap.createScaledBitmap(cropped, targetSize, targetSize, true)
            if (scaled !== cropped) {
                cropped.recycle()
            }
            scaled
        }
    }

    private fun pruneCacheIfNeeded(dir: File) {
        val files = dir.listFiles { f -> f.isFile && f.name.endsWith(".jpg") } ?: return
        if (files.size <= MAX_CACHE_FILES) return
        val sorted = files.sortedBy { it.lastModified() }
        val toRemove = sorted.size - MAX_CACHE_FILES
        for (i in 0 until toRemove) {
            sorted[i].delete()
        }
    }

    fun clearAll(context: Context) {
        try {
            val dir = File(context.applicationContext.filesDir, DIR_NAME)
            if (!dir.exists()) return
            val files = dir.listFiles { f ->
                f.isFile && (f.name.endsWith(".jpg") || f.name.endsWith(".tmp"))
            } ?: return
            for (f in files) {
                f.delete()
            }
        } catch (_: Exception) {
        }
    }

    private fun getCacheDir(context: Context): File {
        val dir = File(context.filesDir, DIR_NAME)
        if (!dir.exists()) {
            dir.mkdirs()
        }
        return dir
    }

    private fun sha256(input: String): String {
        val bytes = MessageDigest.getInstance("SHA-256").digest(input.toByteArray())
        val sb = StringBuilder(bytes.size * 2)
        for (b in bytes) {
            sb.append(String.format("%02x", b))
        }
        return sb.toString()
    }
}
