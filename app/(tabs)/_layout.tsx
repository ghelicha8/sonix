import { Slot } from 'expo-router';
import React from 'react';
import { AppShell } from '../../src/components/layout/AppShell';

/**
 * Custom 5-Tab Layout wrapping the persistent Sonix Global AppShell
 * (Top Header Bar + 5-Tab Musical-Note Bottom Navigation + Desktop Wide Sidebar + Floating Mini-Player).
 */
export default function TabsLayout() {
  return (
    <AppShell>
      <Slot />
    </AppShell>
  );
}
