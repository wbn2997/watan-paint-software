import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import {
  addFavoriteTinterRequest,
  clearHistoryRequest,
  customerDashboardRequest,
  customerProfileRequest,
  favoriteTintersRequest,
  historyRequest,
  listCustomerCustomMixesRequest,
  removeFavoriteTinterRequest,
} from '../api/catalogApi';
import { ApiError } from '../api/errors';
import type { AuthUser } from '../types';
import type { CustomerCustomMix, CustomerDashboard, CustomerTinter, HistoryItem } from '../types/catalog';
import { useAuth } from './AuthContext';

type ResourceState<T> = {
  data: T;
  loaded: boolean;
  loading: boolean;
  refreshing: boolean;
  error: string;
  stale: boolean;
  fetchedAt: number;
};

const STALE_MS = 120_000;

function makeInitialState<T>(initialData: T): ResourceState<T> {
  return {
    data: initialData,
    loaded: false,
    loading: false,
    refreshing: false,
    error: '',
    stale: false,
    fetchedAt: 0,
  };
}

type CustomerDataCacheContextValue = {
  dashboard: ResourceState<CustomerDashboard | null>;
  personalFormulas: ResourceState<CustomerCustomMix[]>;
  favoriteTinters: ResourceState<CustomerTinter[]>;
  favoriteTinterIds: Set<string>;
  history: ResourceState<HistoryItem[]>;
  historyCreatedFormulas: CustomerCustomMix[];
  profile: ResourceState<AuthUser | null>;
  ensureDashboard: (opts?: { force?: boolean; background?: boolean }) => Promise<void>;
  ensurePersonalFormulas: (opts?: { force?: boolean; background?: boolean }) => Promise<void>;
  ensureFavoriteTinters: (opts?: { force?: boolean; background?: boolean }) => Promise<void>;
  ensureHistory: (opts?: { force?: boolean; background?: boolean }) => Promise<void>;
  clearHistory: () => Promise<void>;
  ensureProfile: (opts?: { force?: boolean; background?: boolean }) => Promise<void>;
  toggleFavoriteTinter: (tinter: CustomerTinter) => Promise<boolean>;
  syncFavoriteTinterIdsFromCatalogue: (tinters: CustomerTinter[]) => void;
  invalidateDashboard: () => void;
  invalidatePersonalFormulas: () => void;
  invalidateHistory: () => void;
  upsertPersonalFormula: (mix: CustomerCustomMix) => void;
  removePersonalFormula: (mixId: string) => void;
  clearCache: () => void;
};

const CustomerDataCacheContext = createContext<CustomerDataCacheContextValue | null>(null);

export function CustomerDataCacheProvider({ children }: { children: ReactNode }) {
  const { user, token, logout } = useAuth();
  const activeUserIdRef = useRef<string | null>(null);
  const inFlightRef = useRef<Record<string, Promise<void> | undefined>>({});

  const [dashboard, setDashboard] = useState<ResourceState<CustomerDashboard | null>>(() =>
    makeInitialState<CustomerDashboard | null>(null),
  );
  const [personalFormulas, setPersonalFormulas] = useState<ResourceState<CustomerCustomMix[]>>(() =>
    makeInitialState<CustomerCustomMix[]>([]),
  );
  const [favoriteTinters, setFavoriteTinters] = useState<ResourceState<CustomerTinter[]>>(() =>
    makeInitialState<CustomerTinter[]>([]),
  );
  const [favoriteTinterIdList, setFavoriteTinterIdList] = useState<string[]>([]);
  const [history, setHistory] = useState<ResourceState<HistoryItem[]>>(() =>
    makeInitialState<HistoryItem[]>([]),
  );
  const [historyCreatedFormulas, setHistoryCreatedFormulas] = useState<CustomerCustomMix[]>([]);
  const [profile, setProfile] = useState<ResourceState<AuthUser | null>>(() =>
    makeInitialState<AuthUser | null>(user ?? null),
  );

  const dashboardRef = useRef(dashboard);
  dashboardRef.current = dashboard;
  const personalRef = useRef(personalFormulas);
  personalRef.current = personalFormulas;
  const favTintersRef = useRef(favoriteTinters);
  favTintersRef.current = favoriteTinters;
  const favTinterIdsRef = useRef(favoriteTinterIdList);
  favTinterIdsRef.current = favoriteTinterIdList;
  const historyRef = useRef(history);
  historyRef.current = history;
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const clearCache = useCallback(() => {
    inFlightRef.current = {};
    setDashboard(makeInitialState<CustomerDashboard | null>(null));
    setPersonalFormulas(makeInitialState<CustomerCustomMix[]>([]));
    setFavoriteTinters(makeInitialState<CustomerTinter[]>([]));
    setFavoriteTinterIdList([]);
    setHistory(makeInitialState<HistoryItem[]>([]));
    setHistoryCreatedFormulas([]);
    setProfile(makeInitialState<AuthUser | null>(null));
  }, []);

  useEffect(() => {
    const nextUserId = user?.id ?? null;
    if (activeUserIdRef.current !== nextUserId) {
      activeUserIdRef.current = nextUserId;
      clearCache();
      if (user) {
        setProfile({
          data: user,
          loaded: false,
          loading: false,
          refreshing: false,
          error: '',
          stale: false,
          fetchedAt: 0,
        });
      }
    }
  }, [clearCache, user]);

  const shouldFetch = <T,>(state: ResourceState<T>, force: boolean) => {
    if (force) return true;
    if (!state.loaded) return true;
    if (state.stale) return true;
    return Date.now() - state.fetchedAt > STALE_MS;
  };

  const ensureDashboard = useCallback(
    async ({ force = false, background = false } = {}) => {
      if (!token) return;
      const current = dashboardRef.current;
      if (!shouldFetch(current, force)) return;
      if (inFlightRef.current.dashboard) {
        return inFlightRef.current.dashboard;
      }
      const isBg = background || current.loaded;
      setDashboard((prev) => ({
        ...prev,
        loading: !isBg,
        refreshing: isBg,
        error: isBg ? prev.error : '',
      }));
      const promise = (async () => {
        try {
          const payload = await customerDashboardRequest(token);
          setDashboard({
            data: payload,
            loaded: true,
            loading: false,
            refreshing: false,
            error: '',
            stale: false,
            fetchedAt: Date.now(),
          });
        } catch (err) {
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            await logout();
            return;
          }
          setDashboard((prev) => ({
            ...prev,
            loading: false,
            refreshing: false,
            error: err instanceof Error ? err.message : 'Unable to load dashboard.',
          }));
        } finally {
          delete inFlightRef.current.dashboard;
        }
      })();
      inFlightRef.current.dashboard = promise;
      return promise;
    },
    [logout, token],
  );

  const ensurePersonalFormulas = useCallback(
    async ({ force = false, background = false } = {}) => {
      if (!token) return;
      const current = personalRef.current;
      if (!shouldFetch(current, force)) return;
      if (inFlightRef.current.personalFormulas) {
        return inFlightRef.current.personalFormulas;
      }
      const isBg = background || current.loaded;
      setPersonalFormulas((prev) => ({
        ...prev,
        loading: !isBg,
        refreshing: isBg,
        error: isBg ? prev.error : '',
      }));
      const promise = (async () => {
        try {
          const payload = await listCustomerCustomMixesRequest(token);
          setPersonalFormulas({
            data: payload.items,
            loaded: true,
            loading: false,
            refreshing: false,
            error: '',
            stale: false,
            fetchedAt: Date.now(),
          });
        } catch (err) {
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            await logout();
            return;
          }
          setPersonalFormulas((prev) => ({
            ...prev,
            loading: false,
            refreshing: false,
            error: err instanceof Error ? err.message : 'Unable to load personal formulas.',
          }));
        } finally {
          delete inFlightRef.current.personalFormulas;
        }
      })();
      inFlightRef.current.personalFormulas = promise;
      return promise;
    },
    [logout, token],
  );

  const ensureHistory = useCallback(
    async ({ force = false, background = false } = {}) => {
      if (!token) return;
      const current = historyRef.current;
      if (!shouldFetch(current, force)) return;
      if (inFlightRef.current.history) {
        return inFlightRef.current.history;
      }
      const isBg = background || current.loaded;
      setHistory((prev) => ({
        ...prev,
        loading: !isBg,
        refreshing: isBg,
        error: isBg ? prev.error : '',
      }));
      const promise = (async () => {
        try {
          const payload = await historyRequest(token);
          setHistory({
            data: payload.items,
            loaded: true,
            loading: false,
            refreshing: false,
            error: '',
            stale: false,
            fetchedAt: Date.now(),
          });
          setHistoryCreatedFormulas(payload.created_formulas ?? []);
        } catch (err) {
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            await logout();
            return;
          }
          setHistory((prev) => ({
            ...prev,
            loading: false,
            refreshing: false,
            error: err instanceof Error ? err.message : 'Unable to load formula history.',
          }));
        } finally {
          delete inFlightRef.current.history;
        }
      })();
      inFlightRef.current.history = promise;
      return promise;
    },
    [logout, token],
  );

  const ensureProfile = useCallback(
    async ({ force = false, background = false } = {}) => {
      if (!token) return;
      const current = profileRef.current;
      if (!shouldFetch(current, force)) return;
      if (inFlightRef.current.profile) {
        return inFlightRef.current.profile;
      }
      const isBg = background || current.loaded || Boolean(current.data);
      setProfile((prev) => ({
        ...prev,
        loading: !isBg,
        refreshing: isBg,
        error: isBg ? prev.error : '',
      }));
      const promise = (async () => {
        try {
          const payload = (await customerProfileRequest(token)) as AuthUser;
          setProfile({
            data: payload,
            loaded: true,
            loading: false,
            refreshing: false,
            error: '',
            stale: false,
            fetchedAt: Date.now(),
          });
        } catch (err) {
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            await logout();
            return;
          }
          setProfile((prev) => ({
            ...prev,
            loading: false,
            refreshing: false,
            error: err instanceof Error ? err.message : 'Unable to load profile.',
          }));
        } finally {
          delete inFlightRef.current.profile;
        }
      })();
      inFlightRef.current.profile = promise;
      return promise;
    },
    [logout, token],
  );

  const ensureFavoriteTinters = useCallback(
    async ({ force = false, background = false } = {}) => {
      if (!token) return;
      const current = favTintersRef.current;
      if (!shouldFetch(current, force)) return;
      if (inFlightRef.current.favoriteTinters) {
        return inFlightRef.current.favoriteTinters;
      }
      const isBg = background || current.loaded;
      setFavoriteTinters((prev) => ({
        ...prev,
        loading: !isBg,
        refreshing: isBg,
        error: isBg ? prev.error : '',
      }));
      const promise = (async () => {
        try {
          const payload = await favoriteTintersRequest(token);
          setFavoriteTinters({
            data: payload.items,
            loaded: true,
            loading: false,
            refreshing: false,
            error: '',
            stale: false,
            fetchedAt: Date.now(),
          });
          setFavoriteTinterIdList(payload.items.map((item) => item.id));
        } catch (err) {
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            await logout();
            return;
          }
          setFavoriteTinters((prev) => ({
            ...prev,
            loading: false,
            refreshing: false,
            error: err instanceof Error ? err.message : 'Unable to load saved tinters.',
          }));
        } finally {
          delete inFlightRef.current.favoriteTinters;
        }
      })();
      inFlightRef.current.favoriteTinters = promise;
      return promise;
    },
    [logout, token],
  );

  const syncFavoriteTinterIdsFromCatalogue = useCallback((tinters: CustomerTinter[]) => {
    if (!tinters.length) return;
    setFavoriteTinterIdList((current) => {
      const next = new Set(current);
      let changed = false;
      for (const item of tinters) {
        if (item.is_favorite === true && !next.has(item.id)) {
          next.add(item.id);
          changed = true;
        } else if (item.is_favorite === false && next.has(item.id)) {
          next.delete(item.id);
          changed = true;
        }
      }
      return changed ? Array.from(next) : current;
    });
  }, []);

  const toggleFavoriteTinter = useCallback(
    async (tinter: CustomerTinter): Promise<boolean> => {
      if (!token) return false;
      const wasFavorite = favTinterIdsRef.current.includes(tinter.id);
      const nextFavorite = !wasFavorite;

      // Optimistic update across saved list, IDs set, and dashboard count
      setFavoriteTinterIdList((current) =>
        nextFavorite
          ? Array.from(new Set([...current, tinter.id]))
          : current.filter((id) => id !== tinter.id),
      );
      setFavoriteTinters((prev) => {
        const nextItems = nextFavorite
          ? prev.data.some((item) => item.id === tinter.id)
            ? prev.data
            : [{ ...tinter, is_favorite: true }, ...prev.data]
          : prev.data.filter((item) => item.id !== tinter.id);
        return {
          ...prev,
          data: nextItems,
          fetchedAt: Date.now(),
        };
      });
      setDashboard((prev) =>
        prev.data
          ? {
              ...prev,
              data: {
                ...prev.data,
                favorite_tinter_count: Math.max(
                  0,
                  (prev.data.favorite_tinter_count ?? 0) + (nextFavorite ? 1 : -1),
                ),
              },
            }
          : prev,
      );

      try {
        const res = nextFavorite
          ? await addFavoriteTinterRequest(token, tinter.id)
          : await removeFavoriteTinterRequest(token, tinter.id);
        return res.is_favorite;
      } catch (err) {
        // Rollback optimistic update on failure
        setFavoriteTinterIdList((current) =>
          wasFavorite
            ? Array.from(new Set([...current, tinter.id]))
            : current.filter((id) => id !== tinter.id),
        );
        setFavoriteTinters((prev) => ({
          ...prev,
          stale: true,
        }));
        setDashboard((prev) => ({ ...prev, stale: true }));
        throw err;
      }
    },
    [token],
  );

  const favoriteTinterIds = useMemo(() => new Set(favoriteTinterIdList), [favoriteTinterIdList]);

  const clearHistory = useCallback(async () => {
    if (!token) return;
    await clearHistoryRequest(token);
    setHistory({
      data: [],
      loaded: true,
      loading: false,
      refreshing: false,
      error: '',
      stale: false,
      fetchedAt: Date.now(),
    });
    setHistoryCreatedFormulas([]);
    setDashboard((prev) =>
      prev.data
        ? {
            ...prev,
            data: {
              ...prev.data,
              history_count: 0,
              recent_formulas: [],
            },
            stale: true,
          }
        : { ...prev, stale: true },
    );
  }, [token]);

  const invalidateDashboard = useCallback(() => {
    setDashboard((prev) => ({ ...prev, stale: true }));
  }, []);

  const invalidatePersonalFormulas = useCallback(() => {
    setPersonalFormulas((prev) => ({ ...prev, stale: true }));
  }, []);

  const invalidateHistory = useCallback(() => {
    setHistory((prev) => ({ ...prev, stale: true }));
    setDashboard((prev) => ({ ...prev, stale: true }));
  }, []);

  const upsertPersonalFormula = useCallback((mix: CustomerCustomMix) => {
    setPersonalFormulas((prev) => {
      const exists = prev.data.some((item) => item.id === mix.id);
      const nextItems = exists
        ? prev.data.map((item) => (item.id === mix.id ? mix : item))
        : [mix, ...prev.data];
      return {
        ...prev,
        data: nextItems,
        loaded: true,
        fetchedAt: Date.now(),
        stale: false,
      };
    });
    setHistory((prev) => ({ ...prev, stale: true }));
  }, []);

  const removePersonalFormula = useCallback((mixId: string) => {
    setPersonalFormulas((prev) => ({
      ...prev,
      data: prev.data.filter((item) => item.id !== mixId),
      fetchedAt: Date.now(),
      stale: false,
    }));
    setHistoryCreatedFormulas((prev) => prev.filter((item) => item.id !== mixId));
  }, []);

  const value = useMemo(
    () => ({
      dashboard,
      personalFormulas,
      favoriteTinters,
      favoriteTinterIds,
      history,
      historyCreatedFormulas,
      profile,
      ensureDashboard,
      ensurePersonalFormulas,
      ensureFavoriteTinters,
      ensureHistory,
      clearHistory,
      ensureProfile,
      toggleFavoriteTinter,
      syncFavoriteTinterIdsFromCatalogue,
      invalidateDashboard,
      invalidatePersonalFormulas,
      invalidateHistory,
      upsertPersonalFormula,
      removePersonalFormula,
      clearCache,
    }),
    [
      dashboard,
      personalFormulas,
      favoriteTinters,
      favoriteTinterIds,
      history,
      historyCreatedFormulas,
      profile,
      ensureDashboard,
      ensurePersonalFormulas,
      ensureFavoriteTinters,
      ensureHistory,
      clearHistory,
      ensureProfile,
      toggleFavoriteTinter,
      syncFavoriteTinterIdsFromCatalogue,
      invalidateDashboard,
      invalidatePersonalFormulas,
      invalidateHistory,
      upsertPersonalFormula,
      removePersonalFormula,
      clearCache,
    ],
  );

  return (
    <CustomerDataCacheContext.Provider value={value}>
      {children}
    </CustomerDataCacheContext.Provider>
  );
}

export function useCustomerDataCache() {
  const ctx = useContext(CustomerDataCacheContext);
  if (!ctx) {
    throw new Error('useCustomerDataCache must be used within CustomerDataCacheProvider');
  }
  return ctx;
}
