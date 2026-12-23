// components/location-field.tsx
//
// Lab Section 5: Detect the city from GPS
// Lab Task Feature 3 (3 marks):
//   - onChange now passes { label, latitude, longitude } instead of a plain string.
//   - Callers (AddStudentForm) can store latitude/longitude alongside the label.

import * as Location from "expo-location";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { showAlert } from "../services/alert";

export interface LocationValue {
  label: string;
  latitude: number | null;
  longitude: number | null;
}

interface LocationFieldProps {
  value: LocationValue;
  onChange: (location: LocationValue) => void;
}

export default function LocationField({ value, onChange }: LocationFieldProps) {
  // Same hook pattern as the camera: [status, requestFunction]
  const [permission, requestPermission] = Location.useForegroundPermissions();
  const [isLoading, setIsLoading] = useState(false);

  const detectLocation = async () => {
    // 1) Ensure permission
    let granted = permission?.granted ?? false;
    if (!granted) {
      const result = await requestPermission();
      granted = result.granted;
    }
    if (!granted) {
      showAlert(
        "Location permission needed",
        "Allow location access for this app in your device settings to detect your city."
      );
      return;
    }

    setIsLoading(true);
    try {
      // 2) Read GPS position once
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = position.coords;

      // 3) Reverse geocode to a readable city name; fall back to coordinates
      let label = `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`;
      try {
        const [place] = await Location.reverseGeocodeAsync({
          latitude,
          longitude,
        });
        const city =
          place?.city ?? place?.subregion ?? place?.region;
        if (city) {
          label = place.country ? `${city}, ${place.country}` : city;
        }
      } catch {
        // reverseGeocodeAsync is unavailable in the browser — coordinates are the fallback
      }

      // Feature 3: pass label + raw coordinates so the caller can store them
      onChange({ label, latitude, longitude });
    } catch {
      showAlert(
        "Error",
        "Could not get your location. Is location turned on?"
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Location</Text>
      <View style={styles.row}>
        <Pressable
          style={styles.button}
          onPress={detectLocation}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Use My Location</Text>
          )}
        </Pressable>
        <Text style={[styles.value, !value.label && styles.empty]}>
          {value.label || "Not set"}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 20 },
  label: { fontSize: 13, fontWeight: "600", color: "#0D1F4E", marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  button: {
    backgroundColor: "#0D9488",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    minWidth: 140,
    alignItems: "center",
  },
  buttonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  value: { flex: 1, fontSize: 14, color: "#0D1F4E" },
  empty: { color: "#94A3B8" },
});
