import { useState, useEffect, useCallback, useRef } from "react";

/**
 * Hook that persists form state to sessionStorage automatically.
 * Restores on mount, clears on explicit reset.
 * Works on mobile (iOS Safari app-switch, Android tab-switch).
 */
export function usePersistedForm<T extends Record<string, any>>(
  key: string,
  initialValues: T
) {
  const storageKey = `form_draft_${key}`;

  const getStored = (): T | null => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      // Validate it has at least some expected keys
      if (typeof parsed === "object" && parsed !== null) return parsed as T;
    } catch { /* ignore */ }
    return null;
  };

  const [values, setValues] = useState<T>(() => getStored() || initialValues);
  const [hasDraft, setHasDraft] = useState(() => !!sessionStorage.getItem(storageKey));
  const valuesRef = useRef(values);
  valuesRef.current = values;

  // Persist to sessionStorage on every change
  useEffect(() => {
    sessionStorage.setItem(storageKey, JSON.stringify(values));
    setHasDraft(true);
  }, [values, storageKey]);

  // Also persist on visibilitychange (iOS Safari fires this before killing the tab)
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        sessionStorage.setItem(storageKey, JSON.stringify(valuesRef.current));
      }
    };
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const stored = sessionStorage.getItem(storageKey);
      if (stored) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [storageKey]);

  const setField = useCallback(<K extends keyof T>(field: K, value: T[K]) => {
    setValues((prev) => ({ ...prev, [field]: value }));
  }, []);

  const resetForm = useCallback((newValues?: T) => {
    sessionStorage.removeItem(storageKey);
    setValues(newValues || initialValues);
    setHasDraft(false);
  }, [storageKey, initialValues]);

  const restoreOrInit = useCallback((freshValues: T) => {
    const stored = getStored();
    if (stored) {
      setValues(stored);
      setHasDraft(true);
    } else {
      setValues(freshValues);
      setHasDraft(false);
    }
  }, [storageKey]);

  return { values, setValues, setField, resetForm, restoreOrInit, hasDraft };
}
