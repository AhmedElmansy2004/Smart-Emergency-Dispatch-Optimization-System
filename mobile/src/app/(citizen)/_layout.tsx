import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';

import { Icon } from '@/components/Icon';
import { type, useTheme } from '@/theme';

/** Penpot: 11px labels, 600 when active, 500 otherwise. */
function TabLabel({ focused, color, children }: { focused: boolean; color: ColorValue; children: string }) {
  return <Text style={[focused ? type.tabActive : type.tab, { color }]}>{children}</Text>;
}

/** Citizen tab bar: Report and My reports. My reports is its own stack (list → incident status). */
export default function CitizenLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.red,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: 1 },
        tabBarLabel: (props) => <TabLabel {...props} />,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Report',
          tabBarIcon: ({ color, focused }) => <Icon name="report" focused={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'My reports',
          // Coming back to the tab shows the list, not the last incident opened
          popToTopOnBlur: true,
          tabBarIcon: ({ color, focused }) => <Icon name="reports" focused={focused} color={color} />,
        }}
      />
    </Tabs>
  );
}
