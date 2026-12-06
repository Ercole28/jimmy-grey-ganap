import type { TabId } from "./types";

export const TAB_IDS: TabId[] = ["ARUS", "KINERJA", "UTILISASI", "PRODUKSI"];

/**
 * One Google Sheets file per reporting year. Each year's file has its own
 * tab gids, so they are listed per year (copying a file gives new gids).
 * Sheet IDs live in .env (VITE_GOOGLE_SHEET_ID_<year>), not in the repo.
 */
export interface YearSource {
  year: string;
  sheetId: string;
  gids: Record<TabId, string>;
}

// Read each variable as `import.meta.env.VITE_…` directly. Referencing the
// whole `import.meta.env` object makes Vite inline EVERY VITE_ variable into
// the public bundle (it leaked an unused API key that way).
const YEAR_CONFIG: {
  year: string;
  sheetId: string | undefined;
  gids: Record<TabId, string> | null;
}[] = [
  {
    year: "2026",
    // VITE_GOOGLE_SHEET_ID is the pre-multi-year name, still accepted.
    sheetId:
      import.meta.env.VITE_GOOGLE_SHEET_ID_2026 ||
      import.meta.env.VITE_GOOGLE_SHEET_ID,
    // gid per tab, from SOURCE.md
    gids: {
      ARUS: "1702648279",
      KINERJA: "391255269",
      UTILISASI: "418575099",
      PRODUKSI: "1367502137",
    },
  },
  {
    year: "2025",
    sheetId: import.meta.env.VITE_GOOGLE_SHEET_ID_2025,
    // The 2025 file is a copy of the same template, so the tab gids match
    // 2026 (confirmed by the user, 2026-12-06).
    gids: {
      ARUS: "1702648279",
      KINERJA: "391255269",
      UTILISASI: "418575099",
      PRODUKSI: "1367502137",
    },
  },
];

/** Years whose sheet ID and tab gids are both configured, newest first. */
export const YEAR_SOURCES: YearSource[] = YEAR_CONFIG.filter(
  (c): c is YearSource => Boolean(c.sheetId) && c.gids !== null,
).sort((a, b) => b.year.localeCompare(a.year));

export const DEFAULT_YEAR: YearSource | undefined = YEAR_SOURCES[0];

export function csvUrl(source: YearSource, tab: TabId): string {
  return `https://docs.google.com/spreadsheets/d/${source.sheetId}/export?format=csv&gid=${source.gids[tab]}`;
}

export function editUrl(source: YearSource, tab: TabId): string {
  const gid = source.gids[tab];
  return `https://docs.google.com/spreadsheets/d/${source.sheetId}/edit?gid=${gid}#gid=${gid}`;
}
