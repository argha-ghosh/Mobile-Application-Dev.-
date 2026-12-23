import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { StudentsProvider } from '@/context/students-context';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <StudentsProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
          <Stack.Screen
            name="scan-id"
            options={{
              presentation: "modal",
              headerTitle: "Scan Student ID",
              headerStyle: { backgroundColor: "#0D1F4E" },
              headerTintColor: "#FFFFFF",
            }}
          />
        </Stack>
        <StatusBar style="auto" />
      </ThemeProvider>
    </StudentsProvider>
  );
}
