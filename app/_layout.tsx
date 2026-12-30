import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SonixStoreProvider } from '../src/state/SonixStore';
import { SonixThemeProvider, useSonixTheme } from '../src/theme/ThemeContext';

function RootNavigator() {
  const { palette } = useSonixTheme();
  return (
    <>
      <StatusBar style={palette.isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade_from_bottom',
          contentStyle: { backgroundColor: palette.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="artist/[id]" options={{ presentation: 'card' }} />
        <Stack.Screen name="lyrics" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
        <Stack.Screen name="player" options={{ presentation: 'modal' }} />
        <Stack.Screen name="audio-lab" options={{ presentation: 'modal' }} />
        <Stack.Screen name="dj-studio" options={{ presentation: 'modal' }} />
        <Stack.Screen name="story-maker" options={{ presentation: 'modal' }} />
        <Stack.Screen name="note-shield" options={{ presentation: 'modal' }} />
        <Stack.Screen name="ar-visualizer" options={{ presentation: 'modal' }} />
        <Stack.Screen name="ai-social" options={{ presentation: 'modal' }} />
        <Stack.Screen name="utilities" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SonixStoreProvider>
        <SonixThemeProvider>
          <RootNavigator />
        </SonixThemeProvider>
      </SonixStoreProvider>
    </SafeAreaProvider>
  );
}
