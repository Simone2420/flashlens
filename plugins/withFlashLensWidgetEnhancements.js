const {
  withAndroidManifest,
  withMainApplication,
  withAppBuildGradle,
  withDangerousMod,
} = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

/**
 * Expo Config Plugin unificado e idempotente para widgets v2 de FlashLens en Android:
 * - Declara RECEIVE_BOOT_COMPLETED y FlashLensWidgetBootReceiver en AndroidManifest.xml
 * - Registra FlashLensWidgetHelperPackage en MainApplication.kt
 * - Copia los archivos Kotlin nativos (TTS, WorkManager refresh, BootReceiver) a android/
 * Compatible con `npx expo prebuild --platform android --clean` sin versionar `android/` en Git.
 */
function withFlashLensWidgetEnhancements(config) {
  config = withAndroidManifest(config, async (manifestConfig) => {
    const manifest = manifestConfig.modResults.manifest;
    const application = manifest.application?.[0];
    if (!application) return manifestConfig;

    // 1. Permiso RECEIVE_BOOT_COMPLETED
    if (!manifest['uses-permission']) {
      manifest['uses-permission'] = [];
    }
    const bootPerm = 'android.permission.RECEIVE_BOOT_COMPLETED';
    if (!manifest['uses-permission'].some((p) => p.$ && p.$['android:name'] === bootPerm)) {
      manifest['uses-permission'].push({
        $: { 'android:name': bootPerm },
      });
    }

    // 2. Receiver FlashLensWidgetBootReceiver
    if (!application.receiver) {
      application.receiver = [];
    }
    const receiverName = '.widget.FlashLensWidgetBootReceiver';
    const existing = application.receiver.find(
      (r) => r.$ && r.$['android:name'] === receiverName
    );

    if (!existing) {
      application.receiver.push({
        $: {
          'android:name': receiverName,
          'android:exported': 'true',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
              { $: { 'android:name': 'android.intent.action.MY_PACKAGE_REPLACED' } },
              { $: { 'android:name': 'android.intent.action.TIME_SET' } },
              { $: { 'android:name': 'android.intent.action.TIMEZONE_CHANGED' } },
            ],
          },
        ],
      });
    }

    return manifestConfig;
  });

  // 3. Registrar FlashLensWidgetHelperPackage en MainApplication.kt
  config = withMainApplication(config, async (mainAppConfig) => {
    let contents = mainAppConfig.modResults.contents;
    const pkgEntry = 'add(com.flashlens.app.widget.FlashLensWidgetHelperPackage())';

    if (!contents.includes(pkgEntry)) {
      contents = contents.replace(
        /PackageList\(this\)\.packages\.apply\s*\{([\s\S]*?)\}/,
        (match, body) => `PackageList(this).packages.apply {${body}\n              ${pkgEntry}\n            }`
      );
      mainAppConfig.modResults.contents = contents;
    }

    return mainAppConfig;
  });

  // 3b. Agregar androidx.work:work-runtime-ktx al módulo :app para FlashLensWidgetRefreshWorker
  config = withAppBuildGradle(config, async (gradleConfig) => {
    let contents = gradleConfig.modResults.contents;
    const workDep = 'implementation("androidx.work:work-runtime-ktx:2.12.0")';

    if (!contents.includes('androidx.work:work-runtime')) {
      contents = contents.replace(
        /dependencies\s*\{/,
        `dependencies {\n    ${workDep}`
      );
      gradleConfig.modResults.contents = contents;
    }

    return gradleConfig;
  });

  // 4. Copiar templates Kotlin a android/app/src/main/java/com/flashlens/app/widget/
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const projectRoot = modConfig.modRequest.projectRoot;
      const templatesDir = path.join(projectRoot, 'plugins', 'widget-native');
      const androidAppDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main'
      );

      if (!fs.existsSync(androidAppDir) || !fs.existsSync(templatesDir)) {
        return modConfig;
      }

      const javaWidgetDir = path.join(
        androidAppDir,
        'java',
        'com',
        'flashlens',
        'app',
        'widget'
      );
      if (!fs.existsSync(javaWidgetDir)) {
        fs.mkdirSync(javaWidgetDir, { recursive: true });
      }

      const files = [
        'WidgetTtsManager.kt',
        'WidgetImageCache.kt',
        'FlashLensWidgetRefreshWorker.kt',
        'FlashLensWidgetBootReceiver.kt',
        'FlashLensWidgetHelperModule.kt',
        'FlashLensWidgetHelperPackage.kt',
      ];

      for (const file of files) {
        const src = path.join(templatesDir, file);
        const dest = path.join(javaWidgetDir, file);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, dest);
        }
      }

      return modConfig;
    },
  ]);

  return config;
}

module.exports = withFlashLensWidgetEnhancements;
