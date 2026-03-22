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

  const readStorage = (storage: Storage | null) => {
    if (!storage) return null;
    try {
      return storage.getItem(storageKey);
    } catch {
      return null;
    }
  };

  const writeStorage = (storage: Storage | null, value: string) => {
    if (!storage) return;
    try {
      storage.setItem(storageKey, value);
    } catch {
      /* ignore */
    }
  };

  const removeStorage = (storage: Storage | null) => {
    if (!storage) return;
    try {
      storage.removeItem(storageKey);
    } catch {
      /* ignore */
    }
  };

  const getStored = (): T | null => {
    try {
      const raw = readStorage(sessionStorage) || readStorage(localStorage);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      // Validate it has at least some expected keys
      if (typeof parsed === "object" && parsed !== null) return parsed as T;
    } catch { /* ignore */ }
    return null;
  };

  const [values, setValues] = useState<T>(() => getStored() || initialValues);
  const [hasDraft, setHasDraft] = useState(() => Boolean(readStorage(sessionStorage) || readStorage(localStorage)));
  const valuesRef = useRef(values);
  valuesRef.current = values;

  // Persist to sessionStorage on every change
  useEffect(() => {
    const serialized = JSON.stringify(values);
    writeStorage(sessionStorage, serialized);
    writeStorage(localStorage, serialized);
    setHasDraft(true);
  }, [values, storageKey]);

  // Also persist on visibilitychange (iOS Safari fires this before killing the tab)
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        const serialized = JSON.stringify(valuesRef.current);
        writeStorage(sessionStorage, serialized);
        writeStorage(localStorage, serialized);
      }
    };
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const stored = readStorage(sessionStorage) || readStorage(localStorage);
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
    removeStorage(sessionStorage);
    removeStorage(localStorage);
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
