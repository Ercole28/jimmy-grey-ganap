import type { ViewId } from "./types";

// Mirrors performance-dashboard/SOURCE.md's "File:" section — the filename
// each tab's reference HTML report was generated as, with the report year.
const REPORT_NAMES: Record<
  ViewId,
  (year: string, compareYear?: string) => string
> = {
  ARUS: (y) => `LAP${y}_Banten_ArusKapal`,
  KINERJA: (y) => `KPI${y}_Banten_KinerjaPelayanan`,
  UTILISASI: (y) => `LAP${y}_Banten_UtilisasiAset`,
  PRODUKSI: (y) => `LAP${y}_Banten_ProduksiThroughput`,
  YOY: (y, c) => `LAP${y}_Banten_PerbandinganBPR${c ? `_vs${c}` : ""}`,
};

export function reportFileName(
  tab: ViewId,
  year: string,
  compareYear?: string,
): string {
  return REPORT_NAMES[tab](year, compareYear);
}
