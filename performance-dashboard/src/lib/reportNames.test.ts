import { describe, expect, it } from "vitest";
import { reportFileName } from "./reportNames";

describe("reportFileName", () => {
  it("uses the selected report year", () => {
    expect(reportFileName("ARUS", "2025")).toBe("LAP2025_Banten_ArusKapal");
    expect(reportFileName("KINERJA", "2026")).toBe(
      "KPI2026_Banten_KinerjaPelayanan",
    );
  });

  it("names the comparison year for Perbandingan BPR", () => {
    expect(reportFileName("YOY", "2026", "2025")).toBe(
      "LAP2026_Banten_PerbandinganBPR_vs2025",
    );
  });
});
