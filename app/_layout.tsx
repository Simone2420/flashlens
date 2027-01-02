import React, { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  useFonts,
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import * as SplashScreen from 'expo-splash-screen';
import { View, ActivityIndicator, StyleSheet, AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { COLORS } from '../src/constants/theme';
import { NotificationToast } from '../src/components/notifications/NotificationToast';
import { NetworkBanner } from '../src/components/common/NetworkBanner';
import { StreakCelebrationModal } from '../src/components/gamification/StreakCelebrationModal';
import { useUserStore } from '../src/store/useUserStore';
import { notificationService } from '../src/services/notificationService';
import { widgetService } from '../src/services/widgetService';
import { adsService } from '../src/services/adsService';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
  });

  const router = useRouter();
  const { isLoggedIn, isOnboarded, pendingCelebration, dismissCelebration } = useUserStore();

  useEffect(() => {
    // Si las fuentes cargaron o si hubo error/offline, ocultar splash screen de inmediato
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    // Esperar a que Zustand hidrate sesión y onboarding desde AsyncStorage
    if (isLoggedIn && isOnboarded) {
      notificationService.ensurePermissionsIfUndetermined().catch(() => {});
      adsService.initialize().catch(() => {});
    }
  }, [isLoggedIn, isOnboarded]);

  useEffect(() => {
    const syncNotificationsForSession = () => {
      const { isLoggedIn, isOnboarded } = useUserStore.getState();
      if (isLoggedIn && isOnboarded) {
        notificationService.ensurePermissionsIfUndetermined().catch(() => {});
      }
    };

    const syncWidgetsAndPendingReviews = () => {
      widgetService
        .flushPendingWidgetReviews()
        .then(() => widgetService.refreshWidgetsOnResume())
        .catch(() => {});
    };

    // Sincronizar notificaciones solo si hay sesión activa
    syncNotificationsForSession();
    // Sincronizar repasos realizados desde el widget, regeneración de vidas y widgets al montar
    syncWidgetsAndPendingReviews();

    // Enrutamiento centralizado para taps en notificaciones (background y cold start)
    const unsubNav = notificationService.addNavigationListener((route, data) => {
      const { isLoggedIn, isOnboarded } = useUserStore.getState();
      if (!isLoggedIn || !isOnboarded) {
        router.navigate('/(auth)/login' as any);
        return;
      }

      if (
        route === 'STREAK_DANGER' ||
        route === 'STREAK_EMERGENCY' ||
        route === '/(tabs)/roadmap'
      ) {
        router.navigate('/(tabs)/roadmap' as any);
      } else if (route === 'PILL_MODAL' || route === 'REVIEW_MODAL') {
        notificationService.setPendingModalRoute(route, data);
        router.navigate('/(tabs)' as any);
      } else if (route.startsWith('/')) {
        router.navigate(route as any);
      }
    });

    notificationService.checkInitialNotificationResponse().catch(() => {});

    // Escuchar cuando la app pasa a primer plano (active) o se envía al fondo (background)
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncNotificationsForSession();
        syncWidgetsAndPendingReviews();
      } else if (nextState === 'background') {
        syncWidgetsAndPendingReviews();
      }
    });

    return () => {
      unsubNav();
      appStateSub.remove();
    };
  }, [router]);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" backgroundColor={COLORS.background} />
      <NotificationToast />
      <NetworkBanner />
      <StreakCelebrationModal
        visible={!!pendingCelebration?.visible}
        streak={pendingCelebration?.streak || 1}
        xpEarned={pendingCelebration?.xpEarned || 25}
        title={pendingCelebration?.title}
        message={pendingCelebration?.message}
        onClose={dismissCelebration}
      />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: COLORS.background },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen
          name="srs/review"
          options={{
            headerShown: false,
            presentation: 'card',
          }}
        />
        <Stack.Screen
          name="lesson/[id]"
          options={{
            headerShown: false,
            presentation: 'card',
          }}
        />
        <Stack.Screen
          name="diagnostic/index"
          options={{
            headerShown: false,
            presentation: 'card',
          }}
        />
        <Stack.Screen
          name="diagnostic/result"
          options={{
            headerShown: false,
            presentation: 'card',
          }}
        />
      </Stack>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: '#FDF8F8',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
