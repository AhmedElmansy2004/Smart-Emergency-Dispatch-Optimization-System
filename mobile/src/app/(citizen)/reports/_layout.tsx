import { Stack } from 'expo-router';

import { useTheme } from '@/theme';

/** Opening an incident straight from the Report tab still puts the list underneath it. */
export const unstable_settings = { anchor: 'index' };

/** My reports tab: the list, and the incident status screen pushed on top (the tab bar stays visible). */
export default function ReportsLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[id]" />
    </Stack>
  );
}
