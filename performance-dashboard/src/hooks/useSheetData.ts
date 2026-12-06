import { useCallback, useEffect, useRef, useState } from "react";
import Papa from "papaparse";
import { parseSheet } from "../lib/parser";
import { csvUrl, TAB_IDS, type YearSource } from "../lib/sheetUrls";
import type { ParsedSheet, TabId } from "../lib/types";

export type SheetsById = Record<TabId, ParsedSheet | null>;

const EMPTY_SHEETS: SheetsById = {
  ARUS: null,
  KINERJA: null,
  UTILISASI: null,
  PRODUKSI: null,
};

/**
 * Loaded years, shared by every hook instance (the main year and the
 * comparison year), so switching back to a year already seen is instant.
 * Refresh always re-downloads.
 */
const cache = new Map<string, { sheets: SheetsById; syncedAt: Date }>();

async function fetchAndParse(
  source: YearSource,
  tab: TabId,
): Promise<ParsedSheet> {
  const res = await fetch(csvUrl(source, tab));
  if (!res.ok) throw new Error(`Failed to fetch ${tab}: HTTP ${res.status}`);
  const text = await res.text();
  const rows = Papa.parse<string[]>(text, { skipEmptyLines: false }).data;
  return parseSheet(rows);
}

export interface UseSheetData {
  sheets: SheetsById;
  /** Year the current `sheets` belong to (null until a year has loaded). */
  loadedYear: string | null;
  loading: boolean;
  error: string | null;
  lastSynced: Date | null;
  refresh: () => void;
}

/** Loads the four tabs of one year's sheet file; switches when the year changes. */
export function useSheetData(
  source: YearSource | undefined,
  /** When true, a missing source just means "not wanted yet": stay idle, no error. */
  optional = false,
): UseSheetData {
  const [sheets, setSheets] = useState<SheetsById>(EMPTY_SHEETS);
  const [loadedYear, setLoadedYear] = useState<string | null>(null);
  const [loading, setLoading] = useState(!optional);
  const [error, setError] = useState<string | null>(null);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  // Only the latest request may write state (a slow fetch for a year the user
  // already switched away from must not overwrite the newer year).
  const requestId = useRef(0);

  const load = useCallback(
    (force: boolean) => {
      const id = ++requestId.current;
      if (!source) {
        setLoading(false);
        if (!optional)
          setError(
            "Belum ada sheet yang dikonfigurasi — isi VITE_GOOGLE_SHEET_ID_<tahun> di .env",
          );
        return;
      }
      const cached = cache.get(source.sheetId);
      if (cached && !force) {
        setSheets(cached.sheets);
        setLoadedYear(source.year);
        setLastSynced(cached.syncedAt);
        setError(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      if (!cached) {
        // Different year, nothing cached: don't keep showing the old year.
        setSheets(EMPTY_SHEETS);
        setLoadedYear(null);
      }

      Promise.all(TAB_IDS.map((tab) => fetchAndParse(source, tab)))
        .then((results) => {
          const next = { ...EMPTY_SHEETS };
          TAB_IDS.forEach((tab, i) => {
            next[tab] = results[i];
          });
          const syncedAt = new Date();
          cache.set(source.sheetId, { sheets: next, syncedAt });
          if (id !== requestId.current) return;
          setSheets(next);
          setLoadedYear(source.year);
          setLastSynced(syncedAt);
        })
        .catch((err: unknown) => {
          if (id !== requestId.current) return;
          setError(
            err instanceof Error ? err.message : "Failed to load sheet data",
          );
        })
        .finally(() => {
          if (id === requestId.current) setLoading(false);
        });
    },
    [source, optional],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);

  return { sheets, loadedYear, loading, error, lastSynced, refresh };
}
