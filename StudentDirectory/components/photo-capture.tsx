// components/photo-capture.tsx
//
// Lab Section 4: Camera preview + capture
// Lab Task Feature 1 (4 marks):
//   - "Choose from Library" button via expo-image-picker
//   - When camera permission is permanently denied (canAskAgain === false),
//     show an "Open Settings" button that opens the device Settings page.

import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { showAlert } from "../services/alert";

interface PhotoCaptureProps {
  value: string | null; // the current photo as a data URI, or null
  onChange: (photo: string | null) => void;
}

export default function PhotoCapture({ value, onChange }: PhotoCaptureProps) {
  // Standard permission hook: [status, requestFunction]
  const [permission, requestPermission] = useCameraPermissions();
  // Media-library permission hook from expo-image-picker
  const [mediaPermission, requestMediaPermission] =
    ImagePicker.useMediaLibraryPermissions();

  const cameraRef = useRef<CameraView>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [isTaking, setIsTaking] = useState(false);

  // ── Open camera ──────────────────────────────────────────────────────────
  const openCamera = async () => {
    // Already granted: open straight away
    if (permission?.granted) {
      setCameraOpen(true);
      return;
    }

    // Not granted yet: ask (shows OS dialog on first attempt)
    const result = await requestPermission();
    if (result.granted) {
      setCameraOpen(true);
      return;
    }

    // ── Feature 1 — permanent denial: offer Settings button ──────────────
    // canAskAgain is false when the OS will no longer show the dialog.
    // On web there is no Settings page, so fall back to a plain message.
    if (!result.canAskAgain && Platform.OS !== "web") {
      showAlert(
        "Camera permission needed",
        "Camera access is permanently denied. Open Settings to allow it, then come back to take a photo."
      );
      return;
    }

    // Denied but can ask again later (or on web)
    showAlert(
      "Camera permission needed",
      "Allow camera access for this app in your device settings to take a profile photo."
    );
  };

  // ── Take a photo with the camera ─────────────────────────────────────────
  const takePhoto = async () => {
    if (!cameraRef.current || isTaking) return;
    setIsTaking(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.2,
        base64: true,
      });
      if (photo?.base64) {
        onChange(`data:image/jpeg;base64,${photo.base64}`);
      }
      setCameraOpen(false);
    } catch {
      showAlert("Error", "Could not take the photo. Please try again.");
    } finally {
      setIsTaking(false);
    }
  };

  // ── Feature 1 — pick from the photo library ───────────────────────────────
  const pickFromLibrary = async () => {
    // Request media-library permission if not yet granted
    if (!mediaPermission?.granted) {
      const result = await requestMediaPermission();
      if (!result.granted) {
        showAlert(
          "Photo library permission needed",
          "Allow photo library access in your device settings to choose a profile photo."
        );
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.2,
      base64: true,
    });

    if (!result.canceled && result.assets[0]?.base64) {
      onChange(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  };

  // ── Live camera view ──────────────────────────────────────────────────────
  if (cameraOpen) {
    return (
      <View style={styles.container}>
        <Text style={styles.label}>Profile Photo</Text>
        <CameraView ref={cameraRef} style={styles.camera} facing="front" />
        <View style={styles.row}>
          <Pressable
            style={[styles.button, styles.primary]}
            onPress={takePhoto}
            disabled={isTaking}
          >
            {isTaking ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryText}>Capture</Text>
            )}
          </Pressable>
          <Pressable
            style={[styles.button, styles.secondary]}
            onPress={() => setCameraOpen(false)}
          >
            <Text style={styles.secondaryText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ── Preview + buttons ─────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <Text style={styles.label}>Profile Photo</Text>
      <View style={styles.row}>
        {/* Avatar circle: photo or placeholder */}
        {value ? (
          <Image source={{ uri: value }} style={styles.preview} />
        ) : (
          <View style={[styles.preview, styles.placeholder]}>
            <Text style={styles.placeholderText}>No photo</Text>
          </View>
        )}

        <View style={styles.column}>
          {/* Camera button — with Open Settings fallback when permanently denied */}
          {permission && !permission.granted && !permission.canAskAgain ? (
            <Pressable
              style={[styles.button, styles.settings]}
              onPress={() => Linking.openSettings()}
            >
              <Text style={styles.settingsText}>Open Settings</Text>
            </Pressable>
          ) : (
            <Pressable
              style={[styles.button, styles.primary]}
              onPress={openCamera}
            >
              <Text style={styles.primaryText}>
                {value ? "Retake Photo" : "Take Photo"}
              </Text>
            </Pressable>
          )}

          {/* Feature 1 — library picker button (always shown) */}
          <Pressable
            style={[styles.button, styles.secondary]}
            onPress={pickFromLibrary}
          >
            <Text style={styles.secondaryText}>Choose from Library</Text>
          </Pressable>

          {value && (
            <Pressable
              style={[styles.button, styles.danger]}
              onPress={() => onChange(null)}
            >
              <Text style={styles.dangerText}>Remove</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 20 },
  label: { fontSize: 13, fontWeight: "600", color: "#0D1F4E", marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  column: { gap: 8, flex: 1 },
  camera: { height: 300, borderRadius: 12, overflow: "hidden", marginBottom: 12 },
  preview: { width: 88, height: 88, borderRadius: 44 },
  placeholder: {
    backgroundColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderText: { fontSize: 11, color: "#64748B" },
  button: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  primary: { backgroundColor: "#0D9488" },
  primaryText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  secondary: { backgroundColor: "#F0F4F8" },
  secondaryText: { color: "#0D1F4E", fontWeight: "600", fontSize: 13 },
  settings: { backgroundColor: "#1D4ED8" },
  settingsText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  danger: { backgroundColor: "#FEE2E2" },
  dangerText: { color: "#DC2626", fontWeight: "600", fontSize: 13 },
});
