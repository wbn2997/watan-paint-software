import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { CustomerTinter } from '../types/catalog';
import { useAuth } from './AuthContext';

type ToggleResult = { ok: true } | { ok: false; error: string };

type TinterSelectionContextValue = {
  selectedIds: string[];
  selectedTypeMap: Record<string, string | null | undefined>;
  selectedTintersById: Record<string, CustomerTinter>;
  activeSystemType: '1K' | '2K' | undefined;
  registerTinters: (tinters: CustomerTinter[]) => void;
  toggleTinter: (tinter: CustomerTinter) => ToggleResult;
  setSelection: (ids: string[]) => void;
  clearSelection: () => void;
};

const TinterSelectionContext = createContext<TinterSelectionContextValue | null>(null);

export function TinterSelectionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedTypeMap, setSelectedTypeMap] = useState<Record<string, string | null | undefined>>({});
  const [selectedTintersById, setSelectedTintersById] = useState<Record<string, CustomerTinter>>({});

  useEffect(() => {
    if (!user) {
      setSelectedIds([]);
      setSelectedTypeMap({});
      setSelectedTintersById({});
    }
  }, [user]);

  const activeSystemType = useMemo(() => {
    const found = selectedIds
      .map((id) => selectedTypeMap[id] ?? selectedTintersById[id]?.system_type)
      .find((type) => type === '1K' || type === '2K');
    return found as '1K' | '2K' | undefined;
  }, [selectedIds, selectedTintersById, selectedTypeMap]);

  const registerTinters = useCallback((tinters: CustomerTinter[]) => {
    if (!tinters.length) return;
    setSelectedTypeMap((current) => {
      const next = { ...current };
      let changed = false;
      for (const item of tinters) {
        if (next[item.id] !== item.system_type) {
          next[item.id] = item.system_type;
          changed = true;
        }
      }
      return changed ? next : current;
    });
    setSelectedTintersById((current) => {
      const next = { ...current };
      let changed = false;
      for (const item of tinters) {
        if (!next[item.id] || next[item.id].description !== item.description) {
          next[item.id] = item;
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }, []);

  const toggleTinter = useCallback(
    (tinter: CustomerTinter): ToggleResult => {
      if (selectedIds.includes(tinter.id)) {
        setSelectedIds((current) => current.filter((id) => id !== tinter.id));
        return { ok: true };
      }
      if (
        activeSystemType &&
        tinter.system_type &&
        tinter.system_type !== activeSystemType
      ) {
        return {
          ok: false,
          error: `Incompatible paint systems: 1K and 2K tinters cannot be mixed together. Clear your ${activeSystemType} selection to select ${tinter.system_type} tinters.`,
        };
      }
      setSelectedTypeMap((current) => ({ ...current, [tinter.id]: tinter.system_type }));
      setSelectedTintersById((current) => ({ ...current, [tinter.id]: tinter }));
      setSelectedIds((current) => [...current, tinter.id]);
      return { ok: true };
    },
    [activeSystemType, selectedIds],
  );

  const setSelection = useCallback((ids: string[]) => {
    setSelectedIds(Array.from(new Set(ids)));
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedIds([]);
  }, []);

  const value = useMemo(
    () => ({
      selectedIds,
      selectedTypeMap,
      selectedTintersById,
      activeSystemType,
      registerTinters,
      toggleTinter,
      setSelection,
      clearSelection,
    }),
    [
      selectedIds,
      selectedTypeMap,
      selectedTintersById,
      activeSystemType,
      registerTinters,
      toggleTinter,
      setSelection,
      clearSelection,
    ],
  );

  return (
    <TinterSelectionContext.Provider value={value}>
      {children}
    </TinterSelectionContext.Provider>
  );
}

export function useTinterSelection() {
  const ctx = useContext(TinterSelectionContext);
  if (!ctx) {
    throw new Error('useTinterSelection must be used within TinterSelectionProvider');
  }
  return ctx;
}
