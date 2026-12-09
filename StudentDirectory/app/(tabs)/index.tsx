import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import SearchBar from "@/components/search-bar";
import StudentItem from "@/components/student-item";
import StudentDetail from "@/components/student-detail";
import { Student } from "@/data/students";
import { useStudents } from "@/context/students-context";
import { useDebounce } from "@/hooks/use-debounce";
import { api } from "@/services/api";

const DEBOUNCE_DELAY = 300;

export default function HomeScreen() {
  // Feature 3: also read error from context
  const { students, dispatch, isLoading, error } = useStudents();

  const [query, setQuery] = useState<string>("");
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  // Feature 3: filtered list comes from the server, not useMemo
  const [filtered, setFiltered] = useState<Student[]>(students);
  const [isSearching, setIsSearching] = useState(false);

  const searchRef = useRef<TextInput>(null);

  // Focus search bar after mount
  useEffect(() => {
    const timer = setTimeout(() => {
      searchRef.current?.focus();
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const debouncedQuery = useDebounce(query, DEBOUNCE_DELAY);

  // Feature 3: re-fetch from server whenever the debounced query changes,
  // sending it as a ?q= parameter.  When q is empty the server returns
  // the full list (same as the initial load).
  useEffect(() => {
    let cancelled = false;
    setIsSearching(true);

    api
      .get<Student[]>("/students", {
        params: { q: debouncedQuery },
      })
      .then(({ data }) => {
        if (!cancelled) setFiltered(data);
      })
      .catch(() => {
        // If the search request fails, fall back to the in-context list
        if (!cancelled) setFiltered(students);
      })
      .finally(() => {
        if (!cancelled) setIsSearching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep filtered in sync when the full student list changes (e.g. after add/remove)
  // by re-running the query effect — achieved by also tracking students changes
  // via a separate sync effect.
  useEffect(() => {
    if (!isLoading) {
      // Re-trigger the search with the current query
      setFiltered(students); // immediate optimistic update
    }
  }, [students, isLoading]);

  // Auto-deselect if the selected student is removed
  useEffect(() => {
    if (selectedStudent && !students.find((s) => s.id === selectedStudent.id)) {
      setSelectedStudent(null);
    }
  }, [students, selectedStudent]);

  const handleSelect = useCallback((student: Student) => {
    setSelectedStudent((prev) =>
      prev?.id === student.id ? null : student
    );
  }, []);

  const handleReset = () => {
    if (Platform.OS === "web") {
      const confirmed = window.confirm(
        "Reset Directory\n\nThis will remove all added students and restore the original list."
      );
      if (confirmed) dispatch({ type: "RESET" });
    } else {
      Alert.alert(
        "Reset Directory",
        "This will remove all added students and restore the original list.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Reset",
            style: "destructive",
            onPress: () => dispatch({ type: "RESET" }),
          },
        ]
      );
    }
  };

  // ── Loading state: waiting for the server ────────────────────────────────
  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#0D9488" />
        <Text style={{ marginTop: 12, color: "#64748B" }}>
          Loading students...
        </Text>
      </View>
    );
  }

  // ── Error state: the server is unreachable or crashed ────────────────────
  if (error) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          padding: 24,
        }}
      >
        <Text style={{ fontSize: 18, fontWeight: "bold", color: "#EF4444" }}>
          Connection Error
        </Text>
        <Text
          style={{ color: "#64748B", marginTop: 8, textAlign: "center" }}
        >
          {error}
        </Text>
      </View>
    );
  }

  // ── Normal state ─────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container}>
      {/* Title bar */}
      <View style={styles.titleBar}>
        <Text style={styles.title}>
          Student Directory ({students.length})
        </Text>
        <View style={styles.titleActions}>
          <Pressable style={styles.resetButton} onPress={handleReset}>
            <Text style={styles.resetButtonText}>Reset</Text>
          </Pressable>
          <Pressable
            style={styles.addButton}
            onPress={() => router.push("/(tabs)/add-student")}
          >
            <Text style={styles.addButtonText}>+ Add</Text>
          </Pressable>
        </View>
      </View>

      <SearchBar
        ref={searchRef}
        value={query}
        onChangeText={setQuery}
        debounceDelay={DEBOUNCE_DELAY}
      />

      {/* Subtle indicator while a search request is in-flight */}
      {isSearching && (
        <ActivityIndicator
          size="small"
          color="#0D9488"
          style={{ marginVertical: 4 }}
        />
      )}

      <View style={styles.listContainer}>
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <StudentItem
              student={item}
              onPress={handleSelect}
              isSelected={selectedStudent?.id === item.id}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>
                No students match &quot;{query}&quot;
              </Text>
            </View>
          }
        />
      </View>

      {selectedStudent && <StudentDetail student={selectedStudent} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F0F4F8",
  },
  titleBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#0D1F4E",
  },
  title: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
    flexShrink: 1,
  },
  titleActions: {
    flexDirection: "row",
    gap: 8,
  },
  resetButton: {
    backgroundColor: "#7F1D1D",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  resetButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 13,
  },
  addButton: {
    backgroundColor: "#0D9488",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 13,
  },
  listContainer: {
    flex: 1,
  },
  empty: {
    padding: 40,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 14,
    color: "#94A3B8",
  },
});
