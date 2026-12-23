// components/add-student-form.tsx
//
// Week 4 Lab — Full implementation covering:
//   • Section 3: Combined useState for form fields
//   • Section 4: FormField JSX rendering
//   • Section 5: Live validation with useEffect
//   • Section 6: Touched state & submitAttempted for smart error visibility
//   • Section 7: Fake async submit with cleanup
//   • Section 8: Submit button + dispatch to context
//
// Week 9 Lab additions:
//   • PhotoCapture component (camera + gallery)
//   • LocationField component (GPS → city + coordinates)
//   • Feature 2: Scan ID button opens QR scanner, reads result on focus

import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import FormField from "./form-field";
import PhotoCapture from "./photo-capture";
import LocationField, { LocationValue } from "./location-field";
import { Student } from "../data/students";
import { useStudents } from "@/context/students-context";
import { api } from "../services/api";
import { showAlert } from "../services/alert";
import { consumeScanResult } from "../app/scan-id";

// ─── Types ────────────────────────────────────────────────────────────────────

// Shape of the form's own state.
// Note: skillsText is a single comma-separated string here;
// it gets split into an array only on submit.
interface FormData {
  name: string;
  studentId: string;
  department: string;
  bio: string;
  skillsText: string;
}

interface FormErrors {
  name?: string;
  studentId?: string;
  department?: string;
  bio?: string;
}

// ─── Validation (pure function — easy to test) ────────────────────────────────

function validateForm(data: FormData): FormErrors {
  const newErrors: FormErrors = {};

  // Required field + minimum length
  if (data.name.trim().length === 0) {
    newErrors.name = "Name is required.";
  } else if (data.name.trim().length < 3) {
    newErrors.name = "Name must be at least 3 characters.";
  }

  // Student ID format: NN-NNNNN-N  (e.g. 22-12345-1)
  // ^  — start of string
  // \d{2} — exactly 2 digits
  // -\d{5}- — hyphen, 5 digits, hyphen
  // \d  — exactly 1 digit
  // $  — end of string
  const idPattern = /^\d{2}-\d{5}-\d$/;
  if (data.studentId.trim().length === 0) {
    newErrors.studentId = "Student ID is required.";
  } else if (!idPattern.test(data.studentId.trim())) {
    newErrors.studentId = "Format must be NN-NNNNN-N (e.g. 22-12345-1).";
  }

  if (data.department.trim().length === 0) {
    newErrors.department = "Department is required.";
  }

  if (data.bio.trim().length === 0) {
    newErrors.bio = "Bio is required.";
  } else if (data.bio.trim().length < 10) {
    newErrors.bio = "Bio must be at least 10 characters.";
  }

  // Skills field is optional — no validation rule

  return newErrors;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AddStudentForm() {
  const { dispatch } = useStudents();

  // ── Section 3: Combined state for all 5 text fields ──────────────────────
  const [formData, setFormData] = useState<FormData>({
    name: "",
    studentId: "",
    department: "",
    bio: "",
    skillsText: "",
  });

  // Week 9 — photo and location state
  const [photo, setPhoto] = useState<string | null>(null);
  const [location, setLocation] = useState<LocationValue>({
    label: "",
    latitude: null,
    longitude: null,
  });

  // Separate state — unrelated to form field values
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ── Section 6: Touched & submitAttempted state ────────────────────────────
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // ── Section 7: Submit trigger state ──────────────────────────────────────
  const [submitTrigger, setSubmitTrigger] = useState(false);

  // ── Feature 2: pick up QR scan result when this screen regains focus ─────
  useFocusEffect(
    useCallback(() => {
      const scanned = consumeScanResult();
      if (scanned) {
        setFormData((prev) => ({ ...prev, studentId: scanned }));
        setTouched((prev) => ({ ...prev, studentId: true }));
      }
    }, [])
  );

  // ── Generic field updater ─────────────────────────────────────────────────
  const updateField = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // ── Section 6 helpers ─────────────────────────────────────────────────────
  const markTouched = (field: keyof FormData) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  // A field's error is visible only if the user has blurred it (touched)
  // OR has attempted to submit the form.
  const getFieldError = (field: keyof FormErrors) => {
    return touched[field] || submitAttempted ? errors[field] : undefined;
  };

  // ── Section 5: Live validation useEffect ─────────────────────────────────
  // Dependency array [formData]: re-run every time any field changes.
  // Using [] would run only once (errors never update while typing).
  // No array would run on every render, including unrelated state changes.
  useEffect(() => {
    const newErrors = validateForm(formData);
    setErrors(newErrors);
  }, [formData]);

  // Derived value — computed fresh every render, not stored in state.
  // Object.keys(errors).length === 0 means all validations passed.
  // The extra non-empty checks guard against the initial blank-form render.
  const isFormValid =
    Object.keys(errors).length === 0 &&
    formData.name.length > 0 &&
    formData.studentId.length > 0;

  // ── Submit effect ─────────────────────────────────────────────────────────
  // POSTs the new student to the server, then dispatches the
  // student the server sends back (it has the server-assigned id).
  useEffect(() => {
    if (!submitTrigger) return;

    let cancelled = false; // set by the cleanup if the screen unmounts

    api
      .post<Student>("/students", {
        name: formData.name.trim(),
        studentId: formData.studentId.trim(),
        department: formData.department.trim(),
        bio: formData.bio.trim(),
        skills: formData.skillsText
          .split(",")
          .map((s) => s.trim())
          .filter((s) => s.length > 0),
        avatarUrl: photo ?? undefined,
        location: location.label || undefined,
        ...(location.latitude !== null && { latitude: location.latitude }),
        ...(location.longitude !== null && { longitude: location.longitude }),
      })
      .then(({ data }) => {
        if (cancelled) return;
        // data is the student the server created, including its server-assigned id
        dispatch({ type: "ADD_STUDENT", payload: data });
        router.back();
      })
      .catch(() => {
        if (!cancelled)
          showAlert("Error", "Could not save student. Is the server running?");
      })
      .finally(() => {
        if (cancelled) return;
        setIsSubmitting(false);
        setSubmitTrigger(false);
      });

    // Cleanup: ignore the response if the user navigates away first
    return () => {
      cancelled = true;
    };
  }, [submitTrigger]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Section 6.4 / Section 8: Submit press handler ────────────────────────
  const handleSubmitPress = () => {
    // Mark every field as touched so all pending errors become visible at once.
    // This handles the case where the user skips a field and goes straight to Submit.
    setTouched({
      name: true,
      studentId: true,
      department: true,
      bio: true,
    });
    setSubmitAttempted(true);

    if (isFormValid) {
      setIsSubmitting(true);
      setSubmitTrigger(true);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>Join the Directory</Text>
      <Text style={styles.subheading}>
        Fill in your details below to add yourself to StudentDirectory.
      </Text>

      {/* Week 9 — profile photo (camera + library) */}
      <PhotoCapture value={photo} onChange={setPhoto} />

      {/* Section 4 + Section 6.3 — each field passes onBlur and getFieldError */}

      <FormField
        label="Full Name"
        value={formData.name}
        onChangeText={(text) => updateField("name", text)}
        onBlur={() => markTouched("name")}
        placeholder="e.g. Ashraful Haque"
        error={getFieldError("name")}
      />

      {/* Student ID field + Feature 2: Scan ID button */}
      <View style={styles.scanRow}>
        <View style={styles.scanFieldWrapper}>
          <FormField
            label="Student ID"
            value={formData.studentId}
            onChangeText={(text) => updateField("studentId", text)}
            onBlur={() => markTouched("studentId")}
            placeholder="e.g. 22-12345-1"
            autoCapitalize="none"
            error={getFieldError("studentId")}
          />
        </View>
        <Pressable
          style={styles.scanButton}
          onPress={() => router.push("/scan-id" as any)}
        >
          <Text style={styles.scanButtonText}>Scan ID</Text>
        </Pressable>
      </View>

      <FormField
        label="Department"
        value={formData.department}
        onChangeText={(text) => updateField("department", text)}
        onBlur={() => markTouched("department")}
        placeholder="e.g. Computer Science"
        error={getFieldError("department")}
      />

      {/* Week 9 — location (GPS → city + coordinates) */}
      <LocationField value={location} onChange={setLocation} />

      <FormField
        label="Bio"
        value={formData.bio}
        onChangeText={(text) => updateField("bio", text)}
        onBlur={() => markTouched("bio")}
        placeholder="A short sentence about yourself..."
        multiline
        error={getFieldError("bio")}
      />

      {/* Skills has no error prop — it is optional, nothing to validate */}
      <FormField
        label="Skills (comma-separated)"
        value={formData.skillsText}
        onChangeText={(text) => updateField("skillsText", text)}
        onBlur={() => markTouched("skillsText")}
        placeholder="e.g. React Native, TypeScript, Figma"
        autoCapitalize="none"
      />

      {/* Section 8: Submit button — disabled while form is invalid or submitting */}
      <Pressable
        style={[styles.button, !isFormValid && styles.buttonDisabled]}
        onPress={handleSubmitPress}
        disabled={!isFormValid || isSubmitting}
      >
        {isSubmitting ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>Join Directory</Text>
        )}
      </Pressable>

      <Pressable
        style={styles.cancelButton}
        onPress={() => router.back()}
        disabled={isSubmitting}
      >
        <Text style={styles.cancelButtonText}>Cancel</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    padding: 20,
  },
  heading: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0D1F4E",
    marginBottom: 4,
  },
  subheading: {
    fontSize: 13,
    color: "#64748B",
    marginBottom: 24,
    lineHeight: 19,
  },
  // Feature 2 — row that holds the Student ID field + Scan ID button
  scanRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  scanFieldWrapper: {
    flex: 1,
  },
  scanButton: {
    backgroundColor: "#1D4ED8",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    marginBottom: 16, // aligns with the bottom of a typical FormField
    alignItems: "center",
  },
  scanButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 13,
  },
  button: {
    backgroundColor: "#0D9488",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
    marginBottom: 12,
  },
  buttonDisabled: {
    backgroundColor: "#CBD5E1",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  cancelButton: {
    alignItems: "center",
    paddingVertical: 12,
    marginBottom: 32,
  },
  cancelButtonText: {
    color: "#64748B",
    fontSize: 14,
    fontWeight: "600",
  },
});
