import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
    createContext,
    useContext,
    useEffect,
    useReducer,
    useState,
    type ReactNode,
} from "react";

import { STUDENTS } from "@/data/students";

import {
    studentsReducer,
    type StudentsAction,
    type StudentsState,
} from "./students-reducer";

type StudentsContextType = {
    students: StudentsState;
    dispatch: React.Dispatch<StudentsAction>;
    isLoading: boolean; // true while loading from AsyncStorage
};

const StudentsContext = createContext<StudentsContextType | undefined>(
    undefined
);

const STORAGE_KEY = "@student_directory";

type StudentsProviderProps = {
    children: ReactNode;
};

export function StudentsProvider({ children }: StudentsProviderProps) {
    const [students, dispatch] = useReducer(studentsReducer, STUDENTS);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        AsyncStorage.getItem(STORAGE_KEY)
            .then((raw) => {
                if (raw) {
                    const saved = JSON.parse(raw) as StudentsState;
                    dispatch({ type: "LOAD", payload: saved });
                }
            })
            .catch((err) => console.error("AsyncStorage load error:", err))
            .finally(() => setIsLoading(false));
    }, []); // [] — run once on mount only

    // ── SAVE: write to disk whenever students changes ─────────────────────────
    useEffect(() => {
        // Skip saving during the initial load phase to avoid overwriting saved
        // data with the default STUDENTS array before the load effect completes.
        if (isLoading) return;
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(students)).catch(
            (err) => console.error("AsyncStorage save error:", err)
        );
    }, [students, isLoading]); // re-run when students or isLoading changes

    return (
        <StudentsContext.Provider value={{ students, dispatch, isLoading }}>
            {children}
        </StudentsContext.Provider>
    );
}

export function useStudents() {
    const context = useContext(StudentsContext);

    if (context === undefined) {
        throw new Error("useStudents must be used within a StudentsProvider");
    }

    return context;
}
