import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Basit veri çekme kancası: ilk yüklemede ve ekran tekrar odaklandığında yeniden çeker.
 * Yeniden çekerken eski veri ekranda kalır (titreme yok).
 */
export function useQuery<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  const seq = useRef(0);

  // Durum yalnız istek bittikten sonra güncellenir (effect içinde eşzamanlı setState yok).
  const run = useCallback(async () => {
    const id = ++seq.current;
    try {
      const value = await fnRef.current();
      if (id !== seq.current) return;
      setData(value);
      setError(null);
    } catch (e) {
      if (id !== seq.current) return;
      setError(e instanceof Error ? e.message : "Bir şeyler ters gitti.");
    } finally {
      if (id === seq.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      void run();
    }, [run]),
  );

  return {
    data,
    error,
    loading: loading && data === undefined,
    refreshing,
    reload: run,
    refresh: useCallback(() => {
      setRefreshing(true);
      return run();
    }, [run]),
  };
}
