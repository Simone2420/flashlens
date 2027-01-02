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
        this.initialized = true;
        this.preloadRewarded();
        this.preloadInterstitial();
      } catch (err) {
        console.warn('[AdsService] Wortise init error:', err);
      }
    })();

    return this.initPromise;
  }

  public preloadRewarded(): void {
    const sdk = this.getSdk();
    if (!sdk || !this.initialized || !WORTISE_REWARDED_ID) return;
    try {
      sdk.RNWortiseRewarded?.setAdUnitId?.(WORTISE_REWARDED_ID);
      sdk.RNWortiseRewarded?.loadAd?.();
    } catch {}
  }

  public preloadInterstitial(): void {
    const sdk = this.getSdk();
    if (!sdk || !this.initialized || !WORTISE_INTERSTITIAL_ID) return;
    try {
      sdk.RNWortiseInterstitial?.setAdUnitId?.(WORTISE_INTERSTITIAL_ID);
      sdk.RNWortiseInterstitial?.loadAd?.();
    } catch {}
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

    const rewardedApi = sdk.RNWortiseRewarded;
    rewardedApi.setAdUnitId(WORTISE_REWARDED_ID);

    let available = false;
    try {
      available = Boolean(await rewardedApi.isAvailable);
    } catch {}

    if (!available) {
      // Intento único de carga bajo demanda con espera breve (máx. 8s)
      available = await new Promise<boolean>((resolve) => {
        let settled = false;
        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          rewardedApi.removeAllListeners?.('onRewardedLoaded');
          rewardedApi.removeAllListeners?.('onRewardedFailedToLoad');
          resolve(ok);
        };
        rewardedApi.removeAllListeners?.('onRewardedLoaded');
        rewardedApi.removeAllListeners?.('onRewardedFailedToLoad');
        rewardedApi.addEventListener?.('onRewardedLoaded', () => finish(true));
        rewardedApi.addEventListener?.('onRewardedFailedToLoad', () => finish(false));
        const timer = setTimeout(() => finish(false), 8000);
        try {
          rewardedApi.loadAd();
        } catch {
          finish(false);
        }
      });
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
        rewardedApi.removeAllListeners?.('onRewardedCompleted');
        rewardedApi.removeAllListeners?.('onRewardedDismissed');
        rewardedApi.removeAllListeners?.('onRewardedFailedToShow');
        this.preloadRewarded();
        resolve(result);
      };

      rewardedApi.removeAllListeners?.('onRewardedCompleted');
      rewardedApi.removeAllListeners?.('onRewardedDismissed');
      rewardedApi.removeAllListeners?.('onRewardedFailedToShow');

      rewardedApi.addEventListener?.(
        'onRewardedCompleted',
        (event: { success?: boolean }) => {
          if (event?.success !== false) {
            earned = true;
          }
        }
      );

      rewardedApi.addEventListener?.('onRewardedDismissed', () => {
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
      });

      rewardedApi.addEventListener?.('onRewardedFailedToShow', () => {
        finish({
          rewarded: false,
          provider: this.name,
          reason: 'ERROR',
          message: 'No se pudo reproducir el anuncio. Intenta más tarde.',
        });
      });

      const timer = setTimeout(() => {
        finish({
          rewarded: earned,
          provider: this.name,
          adUnitId: WORTISE_REWARDED_ID,
          reason: earned ? undefined : 'ERROR',
        });
      }, 65000);

      try {
        rewardedApi.showAd();
      } catch {
        finish({
          rewarded: false,
          provider: this.name,
          reason: 'ERROR',
          message: 'Error al abrir el video recompensado.',
        });
      }
    });
  }

  public async showInterstitial(): Promise<boolean> {
    if (Platform.OS !== 'android') return false;
    await this.initialize();
    const sdk = this.getSdk();
    if (!sdk || !sdk.RNWortiseInterstitial || !WORTISE_INTERSTITIAL_ID) {
      return false;
    }

    const interstitialApi = sdk.RNWortiseInterstitial;
    interstitialApi.setAdUnitId(WORTISE_INTERSTITIAL_ID);

    let available = false;
    try {
      available = Boolean(await interstitialApi.isAvailable);
    } catch {}

    if (!available) {
      this.preloadInterstitial();
      return false;
    }

    return new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (shown: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        interstitialApi.removeAllListeners?.('onInterstitialDismissed');
        interstitialApi.removeAllListeners?.('onInterstitialFailedToShow');
        this.preloadInterstitial();
        resolve(shown);
      };

      interstitialApi.removeAllListeners?.('onInterstitialDismissed');
      interstitialApi.removeAllListeners?.('onInterstitialFailedToShow');
      interstitialApi.addEventListener?.('onInterstitialDismissed', () =>
        finish(true)
      );
      interstitialApi.addEventListener?.('onInterstitialFailedToShow', () =>
        finish(false)
      );
      const timer = setTimeout(() => finish(false), 30000);

      try {
        interstitialApi.showAd();
      } catch {
        finish(false);
      }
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
      if (nextCount % INTERSTITIAL_EVERY_N_LESSONS !== 0) {
        this.provider.preloadInterstitial();
        return false;
      }
      return await this.provider.showInterstitial();
    } catch {
      return false;
    }
  }
}

export const adsService = new AdsService();
