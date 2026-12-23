// components/student-detail.tsx
//
// Week 8:
//   - Feature 1: refetches the student from GET /students/:id on mount
//     so the detail card always shows the freshest server data.
//   - Feature 2: Edit Bio mode — a small "Edit Bio" button reveals a
//     TextInput pre-filled with the current bio. Saving sends PATCH
//     with { bio } and dispatches UPDATE_STUDENT on success.
//   - DELETE: calls DELETE /students/:id before dispatching REMOVE_STUDENT.

import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Student } from "../data/students";
import { useStudents } from "@/context/students-context";
import { api } from "../services/api";
import { showAlert } from "../services/alert";

interface StudentDetailProps {
  student: Student;
}

export default function StudentDetail({ student: initialStudent }: StudentDetailProps) {
  const { dispatch } = useStudents();

  // Feature 1: local copy of the student — updated by the GET /:id refetch
  const [student, setStudent] = useState<Student>(initialStudent);
  const [fetchError, setFetchError] = useState(false);

  // Feature 2: edit-bio state
  const [editingBio, setEditingBio] = useState(false);
  const [bioInput, setBioInput] = useState(initialStudent.bio);
  const [isSavingBio, setIsSavingBio] = useState(false);

  // ── Feature 1: refetch from server when the card opens ───────────────────
  useEffect(() => {
    let cancelled = false;

    api
      .get<Student>(`/students/${initialStudent.id}`)
      .then(({ data }) => {
        if (!cancelled) {
          setStudent(data);
          setBioInput(data.bio);
        }
      })
      .catch(() => {
        if (!cancelled) setFetchError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [initialStudent.id]);

  // ── Feature 2: save bio via PATCH ────────────────────────────────────────
  const handleSaveBio = async () => {
    setIsSavingBio(true);
    try {
      const { data } = await api.patch<Student>(`/students/${student.id}`, {
        bio: bioInput.trim(),
      });
      setStudent(data);
      dispatch({ type: "UPDATE_STUDENT", payload: data });
      setEditingBio(false);
    } catch {
      showAlert("Error", "Could not update bio. Is the server running?");
    } finally {
      setIsSavingBio(false);
    }
  };

  // ── DELETE: confirm, call server, then dispatch ───────────────────────────
  const removeStudent = async () => {
    try {
      await api.delete(`/students/${student.id}`);
      // Only remove from context after the server confirms
      dispatch({ type: "REMOVE_STUDENT", payload: student.id });
    } catch {
      showAlert("Error", "Could not remove student. Is the server running?");
    }
  };

  const handleRemove = () => {
    if (Platform.OS === "web") {
      const confirmed = window.confirm(
        `Remove ${student.name} from the directory?`
      );
      if (confirmed) removeStudent();
    } else {
      Alert.alert(
        "Remove Student",
        `Are you sure you want to remove ${student.name}?`,
        [
          { text: "Cancel", style: "cancel" },
          { text: "Remove", style: "destructive", onPress: removeStudent },
        ]
      );
    }
  };

  return (
    <ScrollView
      style={styles.cardWrapper}
      contentContainerStyle={styles.card}
    >
      <Text style={styles.name}>{student.name}</Text>
      <Text style={styles.department}>{student.department}</Text>
      {student.location ? (
        <View style={styles.locationRow}>
          <Text style={styles.location}>📍 {student.location}</Text>
          {student.latitude !== undefined && student.longitude !== undefined && (
            <TouchableOpacity
              style={styles.mapsButton}
              onPress={() =>
                Linking.openURL(
                  `https://www.google.com/maps/search/?api=1&query=${student.latitude},${student.longitude}`
                )
              }
            >
              <Text style={styles.mapsButtonText}>Open in Maps</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : null}
      <Text style={styles.idBadge}>ID: {student.studentId}</Text>

      {fetchError && (
        <Text style={styles.fetchError}>
          Could not refresh from server — showing cached data.
        </Text>
      )}

      <View style={styles.divider} />

      {/* About / Bio section */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionLabel}>About</Text>
        {/* Feature 2: toggle Edit Bio */}
        {!editingBio && (
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => {
              setBioInput(student.bio);
              setEditingBio(true);
            }}
          >
            <Text style={styles.editButtonText}>Edit Bio</Text>
          </TouchableOpacity>
        )}
      </View>

      {editingBio ? (
        <View style={styles.bioEditContainer}>
          <TextInput
            style={styles.bioInput}
            value={bioInput}
            onChangeText={setBioInput}
            multiline
            autoFocus
            placeholder="Write a short bio..."
          />
          <View style={styles.bioActions}>
            <TouchableOpacity
              style={[styles.saveBioButton, isSavingBio && styles.buttonDisabled]}
              onPress={handleSaveBio}
              disabled={isSavingBio}
            >
              {isSavingBio ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.saveBioButtonText}>Save</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelBioButton}
              onPress={() => setEditingBio(false)}
              disabled={isSavingBio}
            >
              <Text style={styles.cancelBioButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <Text style={styles.bio}>{student.bio}</Text>
      )}

      <Text style={styles.sectionLabel}>Skills</Text>
      <View style={styles.skillsRow}>
        {student.skills.map((skill, index) => (
          <View key={index} style={styles.skillBadge}>
            <Text style={styles.skillText}>{skill}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity style={styles.removeButton} onPress={handleRemove}>
        <Text style={styles.removeButtonText}>Remove Student</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 20,
  },
  cardWrapper: {
    margin: 12,
    maxHeight: 380,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  name: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#0D1F4E",
    marginBottom: 2,
  },
  department: {
    fontSize: 13,
    color: "#0D9488",
    marginBottom: 6,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 6,
  },
  location: {
    fontSize: 13,
    color: "#64748B",
  },
  mapsButton: {
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  mapsButtonText: {
    fontSize: 11,
    color: "#1D4ED8",
    fontWeight: "600",
  },
  idBadge: {
    fontSize: 11,
    color: "#0D9488",
    backgroundColor: "#E1F5EE",
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 14,
  },
  fetchError: {
    fontSize: 11,
    color: "#F59E0B",
    marginBottom: 8,
    fontStyle: "italic",
  },
  divider: {
    height: 1,
    backgroundColor: "#F1F5F9",
    marginBottom: 14,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  editButton: {
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  editButtonText: {
    fontSize: 11,
    color: "#1D4ED8",
    fontWeight: "600",
  },
  bio: {
    fontSize: 13,
    color: "#64748B",
    lineHeight: 20,
    marginBottom: 14,
  },
  bioEditContainer: {
    marginBottom: 14,
  },
  bioInput: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    color: "#0D1F4E",
    minHeight: 72,
    textAlignVertical: "top",
    backgroundColor: "#F8FAFC",
  },
  bioActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  saveBioButton: {
    backgroundColor: "#0D9488",
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 7,
    alignItems: "center",
    minWidth: 60,
  },
  buttonDisabled: {
    backgroundColor: "#CBD5E1",
  },
  saveBioButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  cancelBioButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  cancelBioButtonText: {
    color: "#64748B",
    fontSize: 13,
    fontWeight: "600",
  },
  skillsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  skillBadge: {
    backgroundColor: "#EFF6FF",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  skillText: {
    fontSize: 12,
    color: "#1D4ED8",
    fontWeight: "500",
  },
  removeButton: {
    backgroundColor: "#DC2626",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 4,
  },
  removeButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "bold",
  },
});
