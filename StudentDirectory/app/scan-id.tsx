// app/scan-id.tsx
//
// Lab Task Feature 2 (3 marks): Scan Student ID via QR code.
//
// Opens a live CameraView configured to read QR codes.
// Accepts a scan only when the value matches NN-NNNNN-N.
// Passes the value back to the form via the global ScanIdStore
// (a simple module-level variable), then calls router.back().

import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

// ── Shared store ─────────────────────────────────────────────────────────────
// A module-level variable is simpler than context for a single value that is
// only needed once (the caller reads it on focus and clears it straight away).
let _pendingStudentId: string | null = null;

export function setScanResult(value: string) {
  _pendingStudentId = value;
}

export function consumeScanResult(): string | null {
  const v = _pendingStudentId;
  _pendingStudentId = null;
  return v;
}

// ── Pattern ───────────────────────────────────────────────────────────────────
const STUDENT_ID_PATTERN = /^\d{2}-\d{5}-\d$/;

// ── Screen ────────────────────────────────────────────────────────────────────
export default function ScanIdScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false); // "accepted a code — waiting for navigation"
  const accepted = useRef(false); // prevents duplicate fires from the same code

  if (!permission) {
    // Still loading permissions
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#0D9488" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.message}>
          Camera permission is required to scan QR codes.
        </Text>
        {permission.canAskAgain ? (
          <Pressable style={styles.button} onPress={requestPermission}>
            <Text style={styles.buttonText}>Grant Permission</Text>
          </Pressable>
        ) : (
          <Text style={styles.hint}>
            Please enable camera access in your device Settings.
          </Text>
        )}
      </View>
    );
  }

  const handleBarCodeScanned = ({ data }: { data: string }) => {
    // Fire many times per second — ignore once we have accepted a code
    if (accepted.current) return;

    const trimmed = data.trim();
    if (!STUDENT_ID_PATTERN.test(trimmed)) {
      // Invalid format — keep scanning silently (no alert every frame)
      return;
    }

    // Valid match: lock further scans, store result, navigate back
    accepted.current = true;
    setScanning(true);
    setScanResult(trimmed);
    router.back();
  };

  return (
    <View style={styles.container}>
      <CameraView
        style={styles.camera}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={scanning ? undefined : handleBarCodeScanned}
      />

      {/* Overlay */}
      <View style={styles.overlay}>
        <View style={styles.instructionBox}>
          <Text style={styles.instruction}>
            Point the camera at a QR code containing a Student ID
          </Text>
          <Text style={styles.format}>Format: NN-NNNNN-N (e.g. 22-12345-1)</Text>
        </View>

        {scanning && (
          <View style={styles.successBox}>
            <ActivityIndicator color="#FFFFFF" />
            <Text style={styles.successText}>ID scanned — going back…</Text>
          </View>
        )}

        <Pressable
          style={styles.cancelButton}
          onPress={() => router.back()}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  camera: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: "#0D1F4E",
  },
  message: {
    color: "#FFFFFF",
    fontSize: 15,
    textAlign: "center",
    marginBottom: 20,
  },
  hint: {
    color: "#94A3B8",
    fontSize: 13,
    textAlign: "center",
    marginTop: 12,
  },
  button: {
    backgroundColor: "#0D9488",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  buttonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  instructionBox: {
    backgroundColor: "rgba(13, 31, 78, 0.85)",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    width: "100%",
  },
  instruction: {
    color: "#FFFFFF",
    fontSize: 14,
    textAlign: "center",
    marginBottom: 4,
  },
  format: {
    color: "#0D9488",
    fontSize: 12,
    fontWeight: "600",
  },
  successBox: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: "rgba(13, 148, 136, 0.9)",
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 12,
    alignItems: "center",
  },
  successText: { color: "#FFFFFF", fontWeight: "600", fontSize: 14 },
  cancelButton: {
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 10,
  },
  cancelText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
});
