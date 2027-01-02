import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';

export type AdProviderName = 'WORTISE' | 'STARTIO' | 'DEMO';

export interface RewardedAdResult {
  rewarded: boolean;
  provider: AdProviderName;
  adUnitId?: string;
  reason?: 'UNAVAILABLE' | 'DISMISSED' | 'ERROR' | 'PREMIUM' | 'NOT_SUPPORTED';
  message?: string;
}

export interface AdProvider {
  readonly name: AdProviderName;
  initialize(): Promise<void>;
  preloadRewarded(): void;
  preloadInterstitial(): void;
  showRewardedForLife(): Promise<RewardedAdResult>;
  showInterstitial(): Promise<boolean>;
}

const LESSON_INTERSTITIAL_COUNTER_KEY = '@flashlens_ads_lesson_counter';
const INTERSTITIAL_EVERY_N_LESSONS = 3;

const WORTISE_ASSET_KEY =
  process.env.EXPO_PUBLIC_WORTISE_ASSET_KEY ||
  'e4e90963-6c0d-4742-96b6-5d13ef1c152c';
const WORTISE_REWARDED_ID =
  process.env.EXPO_PUBLIC_WORTISE_REWARDED_ID ||
  'bb78e485-e064-40e6-ad18-93118b34ae66';
const WORTISE_INTERSTITIAL_ID =
  process.env.EXPO_PUBLIC_WORTISE_INTERSTITIAL_ID ||
  '6afcaf5b-5baa-479d-9a62-7303ef0ddc78';
const ADS_TEST_MODE =
  process.env.EXPO_PUBLIC_ADS_TEST_MODE !== undefined
    ? process.env.EXPO_PUBLIC_ADS_TEST_MODE === 'true'
    : __DEV__;

class WortiseAdProvider implements AdProvider {
  public readonly name: AdProviderName = 'WORTISE';
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private sdkModule: any = null;
  private listenersAttached = false;

  private rewardedLoading = false;
  private rewardedLoadStartedAt = 0;
  private rewardedLoadWaiters: Array<(ok: boolean) => void> = [];
  private activeRewardedHandlers: {
    onCompleted?: (event: { success?: boolean }) => void;
    onDismissed?: () => void;
    onFailedToShow?: (event?: any) => void;
  } | null = null;

  private interstitialLoading = false;
  private interstitialLoadStartedAt = 0;
  private interstitialLoadWaiters: Array<(ok: boolean) => void> = [];
  private activeInterstitialHandlers: {
    onDismissed?: () => void;
    onFailedToShow?: (event?: any) => void;
  } | null = null;

  private static readonly LOAD_STALE_MS = 20000;

  private getSdk(): any | null {
    if (Platform.OS !== 'android') return null;
    if (!NativeModules.RNWortiseSdk) return null;
    if (this.sdkModule) return this.sdkModule;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      this.sdkModule = require('@wortise/react-native-sdk');
      return this.sdkModule;
    } catch {
      return null;
    }
  }

  private resolveLoadWaiters(
    waiters: Array<(ok: boolean) => void>,
    ok: boolean
  ): void {
    while (waiters.length > 0) {
      const waiter = waiters.shift();
      waiter?.(ok);
    }
  }

  private attachListeners(sdk: any): void {
    if (this.listenersAttached) return;
    this.listenersAttached = true;

    const rewardedApi = sdk.RNWortiseRewarded;
    if (rewardedApi) {
      rewardedApi.removeAllListeners?.('onRewardedLoaded');
      rewardedApi.removeAllListeners?.('onRewardedFailedToLoad');
      rewardedApi.removeAllListeners?.('onRewardedCompleted');
      rewardedApi.removeAllListeners?.('onRewardedDismissed');
      rewardedApi.removeAllListeners?.('onRewardedFailedToShow');

      rewardedApi.addEventListener?.('onRewardedLoaded', () => {
        this.rewardedLoading = false;
        console.log('[AdsService] Rewarded ad loaded');
        this.resolveLoadWaiters(this.rewardedLoadWaiters, true);
      });

      rewardedApi.addEventListener?.('onRewardedFailedToLoad', (event: any) => {
        this.rewardedLoading = false;
        console.warn('[AdsService] Rewarded failed to load:', event);
        this.resolveLoadWaiters(this.rewardedLoadWaiters, false);
      });

      rewardedApi.addEventListener?.(
        'onRewardedCompleted',
        (event: { success?: boolean }) => {
          this.activeRewardedHandlers?.onCompleted?.(event);
        }
      );

      rewardedApi.addEventListener?.('onRewardedDismissed', () => {
        this.activeRewardedHandlers?.onDismissed?.();
      });

      rewardedApi.addEventListener?.('onRewardedFailedToShow', (event: any) => {
        console.warn('[AdsService] Rewarded failed to show:', event);
        this.activeRewardedHandlers?.onFailedToShow?.(event);
      });
    }

    const interstitialApi = sdk.RNWortiseInterstitial;
    if (interstitialApi) {
      interstitialApi.removeAllListeners?.('onInterstitialLoaded');
      interstitialApi.removeAllListeners?.('onInterstitialFailedToLoad');
      interstitialApi.removeAllListeners?.('onInterstitialShown');
      interstitialApi.removeAllListeners?.('onInterstitialDismissed');
      interstitialApi.removeAllListeners?.('onInterstitialFailedToShow');

      interstitialApi.addEventListener?.('onInterstitialLoaded', () => {
        this.interstitialLoading = false;
        console.log('[AdsService] Interstitial ad loaded');
        this.resolveLoadWaiters(this.interstitialLoadWaiters, true);
      });

      interstitialApi.addEventListener?.(
        'onInterstitialFailedToLoad',
        (event: any) => {
          this.interstitialLoading = false;
          console.warn('[AdsService] Interstitial failed to load:', event);
          this.resolveLoadWaiters(this.interstitialLoadWaiters, false);
        }
      );

      interstitialApi.addEventListener?.('onInterstitialShown', () => {
        console.log('[AdsService] Interstitial ad shown');
      });

      interstitialApi.addEventListener?.('onInterstitialDismissed', () => {
        this.activeInterstitialHandlers?.onDismissed?.();
      });

      interstitialApi.addEventListener?.(
        'onInterstitialFailedToShow',
        (event: any) => {
          console.warn('[AdsService] Interstitial failed to show:', event);
          this.activeInterstitialHandlers?.onFailedToShow?.(event);
        }
      );
    }
  }

  public async initialize(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const sdk = this.getSdk();
      if (!sdk || !WORTISE_ASSET_KEY) return;
      try {
        sdk.RNWortiseAdSettings?.setTestEnabled?.(ADS_TEST_MODE);
        await sdk.RNWortiseSdk?.initialize?.(WORTISE_ASSET_KEY);
        try {
          await sdk.RNWortiseConsentManager?.requestIfRequired?.();
        } catch {}
        this.attachListeners(sdk);
        this.initialized = true;
        console.log(
          `[AdsService] Wortise initialized (testMode=${ADS_TEST_MODE})`
        );
        this.preloadRewarded();
        this.preloadInterstitial();
      } catch (err) {
        this.initPromise = null;
        console.warn('[AdsService] Wortise init error:', err);
      }
    })();

    return this.initPromise;
  }

  private async isRewardedAvailable(sdk: any): Promise<boolean> {
    try {
      return Boolean(await sdk.RNWortiseRewarded?.isAvailable);
    } catch {
      return false;
    }
  }

  private async isInterstitialAvailable(sdk: any): Promise<boolean> {
    try {
      return Boolean(await sdk.RNWortiseInterstitial?.isAvailable);
    } catch {
      return false;
    }
  }

  private async ensureRewardedLoading(sdk: any): Promise<boolean> {
    if (await this.isRewardedAvailable(sdk)) {
      this.rewardedLoading = false;
      return true;
    }

    const loadAge = Date.now() - this.rewardedLoadStartedAt;
    if (this.rewardedLoading && loadAge < WortiseAdProvider.LOAD_STALE_MS) {
      return false;
    }

    try {
      this.rewardedLoading = true;
      this.rewardedLoadStartedAt = Date.now();
      // Solo recrear la instancia cuando NO hay anuncio cargado ni en carga,
      // porque setAdUnitId() llama destroy() en Kotlin.
      sdk.RNWortiseRewarded?.setAdUnitId?.(WORTISE_REWARDED_ID);
      sdk.RNWortiseRewarded?.loadAd?.();
    } catch (err) {
      this.rewardedLoading = false;
      console.warn('[AdsService] Rewarded preload error:', err);
    }
    return false;
  }

  private async ensureInterstitialLoading(sdk: any): Promise<boolean> {
    if (await this.isInterstitialAvailable(sdk)) {
      this.interstitialLoading = false;
      return true;
    }

    const loadAge = Date.now() - this.interstitialLoadStartedAt;
    if (this.interstitialLoading && loadAge < WortiseAdProvider.LOAD_STALE_MS) {
      return false;
    }

    try {
      this.interstitialLoading = true;
      this.interstitialLoadStartedAt = Date.now();
      // Solo recrear la instancia cuando NO hay anuncio cargado ni en carga,
      // porque setAdUnitId() llama destroy() en Kotlin.
      sdk.RNWortiseInterstitial?.setAdUnitId?.(WORTISE_INTERSTITIAL_ID);
      sdk.RNWortiseInterstitial?.loadAd?.();
    } catch (err) {
      this.interstitialLoading = false;
      console.warn('[AdsService] Interstitial preload error:', err);
    }
    return false;
  }

  private waitForLoad(
    waiters: Array<(ok: boolean) => void>,
    timeoutMs: number
  ): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const idx = waiters.indexOf(done);
        if (idx >= 0) waiters.splice(idx, 1);
        resolve(ok);
      };
      waiters.push(done);
      const timer = setTimeout(() => done(false), timeoutMs);
    });
  }

  public preloadRewarded(): void {
    const sdk = this.getSdk();
    if (!sdk || !this.initialized || !WORTISE_REWARDED_ID) return;
    this.ensureRewardedLoading(sdk).catch(() => {});
  }

  public preloadInterstitial(): void {
    const sdk = this.getSdk();
    if (!sdk || !this.initialized || !WORTISE_INTERSTITIAL_ID) return;
    this.ensureInterstitialLoading(sdk).catch(() => {});
  }

  public async showRewardedForLife(): Promise<RewardedAdResult> {
    if (Platform.OS !== 'android') {
      return {
        rewarded: false,
        provider: this.name,
        reason: 'NOT_SUPPORTED',
        message: 'Los anuncios de video recompensado están disponibles en Android.',
      };
    }

    await this.initialize();
    const sdk = this.getSdk();
    if (!sdk || !sdk.RNWortiseRewarded || !WORTISE_REWARDED_ID) {
      return {
        rewarded: false,
        provider: this.name,
        reason: 'UNAVAILABLE',
        message: 'El servicio de anuncios no está disponible en esta compilación.',
      };
    }

    this.attachListeners(sdk);
    let available = await this.ensureRewardedLoading(sdk);

    if (!available) {
      // Esperar la carga en curso o la recién disparada (máx. 8s) sin destruirla
      available = await this.waitForLoad(this.rewardedLoadWaiters, 8000);
      if (!available) {
        available = await this.isRewardedAvailable(sdk);
      }
    }

    if (!available) {
      return {
        rewarded: false,
        provider: this.name,
        reason: 'UNAVAILABLE',
        message: 'No hay video disponible en este momento. Intenta de nuevo en unos segundos.',
      };
    }

    return new Promise<RewardedAdResult>((resolve) => {
      let earned = false;
      let settled = false;

      const finish = (result: RewardedAdResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.activeRewardedHandlers = null;
        setTimeout(() => this.preloadRewarded(), 300);
        resolve(result);
      };

      this.activeRewardedHandlers = {
        onCompleted: (event) => {
          if (event?.success !== false) {
            earned = true;
          }
        },
        onDismissed: () => {
          if (earned) {
            finish({
              rewarded: true,
              provider: this.name,
              adUnitId: WORTISE_REWARDED_ID,
            });
          } else {
            finish({
              rewarded: false,
              provider: this.name,
              reason: 'DISMISSED',
              message: 'Debes ver el video completo para recibir +1 vida.',
            });
          }
        },
        onFailedToShow: () => {
          finish({
            rewarded: false,
            provider: this.name,
            reason: 'ERROR',
            message: 'No se pudo reproducir el anuncio. Intenta más tarde.',
          });
        },
      };

      const timer = setTimeout(() => {
        finish({
          rewarded: earned,
          provider: this.name,
          adUnitId: WORTISE_REWARDED_ID,
          reason: earned ? undefined : 'ERROR',
        });
      }, 65000);

      Promise.resolve(NativeModules.RNWortiseRewarded?.showAd?.())
        .then((started: any) => {
          if (started === false) {
            finish({
              rewarded: false,
              provider: this.name,
              reason: 'UNAVAILABLE',
              message: 'No hay video disponible en este momento. Intenta de nuevo en unos segundos.',
            });
          }
        })
        .catch(() => {
          finish({
            rewarded: false,
            provider: this.name,
            reason: 'ERROR',
            message: 'Error al abrir el video recompensado.',
          });
        });
    });
  }

  public async showInterstitial(): Promise<boolean> {
    if (Platform.OS !== 'android') return false;
    await this.initialize();
    const sdk = this.getSdk();
    if (!sdk || !sdk.RNWortiseInterstitial || !WORTISE_INTERSTITIAL_ID) {
      return false;
    }

    this.attachListeners(sdk);
    let available = await this.ensureInterstitialLoading(sdk);
    console.log(`[AdsService] Interstitial available before wait=${available}`);

    if (!available) {
      // Esperar brevemente si está precargando (máx. 5s) sin destruir el anuncio
      available = await this.waitForLoad(this.interstitialLoadWaiters, 5000);
      if (!available) {
        available = await this.isInterstitialAvailable(sdk);
      }
      console.log(`[AdsService] Interstitial available after wait=${available}`);
    }

    if (!available) {
      return false;
    }

    return new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (shown: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.activeInterstitialHandlers = null;
        setTimeout(() => this.preloadInterstitial(), 300);
        resolve(shown);
      };

      this.activeInterstitialHandlers = {
        onDismissed: () => finish(true),
        onFailedToShow: () => finish(false),
      };

      const timer = setTimeout(() => finish(false), 30000);

      Promise.resolve(NativeModules.RNWortiseInterstitial?.showAd?.())
        .then((started: any) => {
          if (started === false) {
            finish(false);
          }
        })
        .catch(() => {
          finish(false);
        });
    });
  }
}

class AdsService {
  private provider: AdProvider = new WortiseAdProvider();

  /** Permite intercambiar proveedor (ej. Start.io) sin tocar pantallas. */
  public setProvider(provider: AdProvider): void {
    this.provider = provider;
  }

  public getProviderName(): AdProviderName {
    return this.provider.name;
  }

  public isTestMode(): boolean {
    return ADS_TEST_MODE;
  }

  public async initialize(): Promise<void> {
    await this.provider.initialize();
  }

  public async showRewardedForLife(isPremium?: boolean): Promise<RewardedAdResult> {
    if (isPremium) {
      return {
        rewarded: false,
        provider: this.provider.name,
        reason: 'PREMIUM',
      };
    }
    return this.provider.showRewardedForLife();
  }

  /**
   * Muestra un intersticial únicamente al finalizar lección completa,
   * con tope de frecuencia: máx. 1 cada 3 lecciones completadas.
   */
  public async maybeShowLessonInterstitial(isPremium?: boolean): Promise<boolean> {
    if (isPremium || Platform.OS !== 'android') return false;
    try {
      const raw = await AsyncStorage.getItem(LESSON_INTERSTITIAL_COUNTER_KEY);
      const nextCount = (raw ? parseInt(raw, 10) || 0 : 0) + 1;
      await AsyncStorage.setItem(LESSON_INTERSTITIAL_COUNTER_KEY, String(nextCount));
      const shouldShow = nextCount % INTERSTITIAL_EVERY_N_LESSONS === 0;
      console.log(
        `[AdsService] Interstitial gate: lesson=${nextCount}, every=${INTERSTITIAL_EVERY_N_LESSONS}, shouldShow=${shouldShow}`
      );
      if (!shouldShow) {
        this.provider.preloadInterstitial();
        return false;
      }
      return await this.provider.showInterstitial();
    } catch (err) {
      console.warn('[AdsService] maybeShowLessonInterstitial error:', err);
      return false;
    }
  }
}

export const adsService = new AdsService();
