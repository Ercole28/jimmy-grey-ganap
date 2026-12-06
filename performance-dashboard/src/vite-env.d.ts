/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 2026 sheet (pre-multi-year name, still accepted). */
  readonly VITE_GOOGLE_SHEET_ID?: string;
  readonly VITE_GOOGLE_SHEET_ID_2026?: string;
  readonly VITE_GOOGLE_SHEET_ID_2025?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
