import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono/400Regular';
import { IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono/500Medium';
import { IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono/600SemiBold';
import { IBMPlexMono_700Bold } from '@expo-google-fonts/ibm-plex-mono/700Bold';
import { IBMPlexSans_400Regular } from '@expo-google-fonts/ibm-plex-sans/400Regular';
import { IBMPlexSans_500Medium } from '@expo-google-fonts/ibm-plex-sans/500Medium';
import { IBMPlexSans_600SemiBold } from '@expo-google-fonts/ibm-plex-sans/600SemiBold';
import { IBMPlexSans_700Bold } from '@expo-google-fonts/ibm-plex-sans/700Bold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AuthProvider, useAuth } from '@/lib/auth';
import { radii, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    IBMPlexSans_400Regular,
    IBMPlexSans_500Medium,
    IBMPlexSans_600SemiBold,
    IBMPlexSans_700Bold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
    IBMPlexMono_600SemiBold,
    IBMPlexMono_700Bold,
  });

  return (
    <AuthProvider>
      <RootNavigator fontsReady={loaded || !!error} />
    </AuthProvider>
  );
}

/** Sends each user to their group: logged out → (auth), citizen → (citizen), operator → (operator). */
function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { colors, dark } = useTheme();
  const { session, isLoading } = useAuth();
  const ready = fontsReady && !isLoading;

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  const role = session?.role;

  // The navigation theme colors what our screens don't cover (transitions, sheet edges).
  const navTheme = dark ? DarkTheme : DefaultTheme;

  return (
    <ThemeProvider value={{ ...navTheme, colors: { ...navTheme.colors, background: colors.background, card: colors.surface } }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={role === 'CITIZEN'}>
          <Stack.Screen name="(citizen)" />
        </Stack.Protected>
        <Stack.Protected guard={role === 'OPERATOR'}>
          <Stack.Screen name="(operator)" />
        </Stack.Protected>
        <Stack.Protected guard={!!session}>
          <Stack.Screen
            name="account"
            options={{
              presentation: 'formSheet',
              sheetAllowedDetents: [0.62, 1],
              sheetGrabberVisible: true,
              sheetCornerRadius: radii.sheet,
              contentStyle: { backgroundColor: colors.background },
            }}
          />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
