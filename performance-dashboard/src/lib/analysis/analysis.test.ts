import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import { parseSheet } from "../parser";
import { findAllByCode } from "../tree";
import { analyzeKinerja } from "./kinerja";
import { analyzeProduksi } from "./produksi";
import { analyzeYoy } from "./yoy";
import type { SheetNode } from "../types";

const dir = path.dirname(fileURLToPath(import.meta.url));

function loadSheet(name: string) {
  const csv = readFileSync(
    path.join(dir, "..", "__fixtures__", `${name}.full.csv`),
    "utf-8",
  );
  return parseSheet(Papa.parse<string[]>(csv, { skipEmptyLines: false }).data);
}

// Fixtures hold Jan–May 2026 → throughMonth = 4.
const MAY = 4;

describe("analyzeProduksi — ARUS cargo + Luar/Dalam Negeri (Jan–May)", () => {
  const produksi = loadSheet("PRODUKSI");
  const arus = loadSheet("ARUS");
  const a = analyzeProduksi(produksi.roots, { tahun: "2026" }, MAY, arus.roots);
  const byLabel = (l: string) => a.commodities.find((c) => c.label === l)!;
  const tradeRow = (l: string, unit = "Ton") =>
    a.trade!.rows.find((r) => r.label === l && r.unit === unit)!;

  it("reads commodity volumes from the ARUS tab", () => {
    expect(a.commoditySource).toBe("ARUS");
    // ARUS "Jumlah Barang Berdasarkan Kemasan" Jan–May
    expect(a.totalTon).toBeCloseTo(1_659_068.51, 2);
    expect(a.totalM3).toBeCloseTo(191_494, 2);
    expect(byLabel("Curah Kering").m3).toBeNull(); // CK is Ton only
  });

  it("splits Luar Negeri (Impor/Ekspor) and Dalam Negeri (Bongkar/Muat)", () => {
    // ARUS "Jumlah Barang Luar Negeri" / "Dalam Negeri" Jan–May
    expect(a.trade!.ln).toBeCloseTo(1_072_267.1, 2);
    expect(a.trade!.dn).toBeCloseTo(586_801.41, 2);
    const ck = tradeRow("Curah Kering");
    expect(ck.impor).toBeCloseTo(612_358, 2);
    expect(ck.ekspor).toBeCloseTo(13_300, 2);
    expect(ck.muat).toBeCloseTo(102_110, 2);
    expect(ck.ln + ck.dn).toBeCloseTo(ck.total, 6);
    expect(ck.total).toBeCloseTo(byLabel("Curah Kering").ton, 6);
    // General Cargo M3 gets its own row, outside the Ton total
    expect(tradeRow("General Cargo", "M3").total).toBeCloseTo(191_494, 2);
    expect(tradeRow("Total").total).toBeCloseTo(a.totalTon, 6);
  });

  it("adds the Porsi Luar Negeri KPI", () => {
    const kpi = a.kpis.find((k) => k.label === "Porsi Luar Negeri")!;
    expect(kpi.value).toBe("64,6"); // 1.072.267,1 / 1.659.068,51
    expect(a.kpis).toHaveLength(6);
  });

  it("falls back to the PRODUKSI sheet when the ARUS tab is missing", () => {
    const fallback = analyzeProduksi(produksi.roots, { tahun: "2026" }, MAY);
    expect(fallback.commoditySource).toBe("PRODUKSI");
    expect(fallback.trade).toBeNull();
    expect(fallback.kpis).toHaveLength(5);
  });
});

describe("analyzeProduksi — Bojonegara split stone (Curah Kering 'M3' row is Ton)", () => {
  // The fixture's CK "M3" row is empty, so put a value in it (as the live sheet
  // has from June onward).
  const produksi = loadSheet("PRODUKSI");
  const ckM3 = findAllByCode(
    produksi.roots,
    "403.02.01.00.00.00.00.00.00",
  ).find((n) => n.unit === "M3")!;
  ckM3.months[4] = 11_346;

  it("counts it as Ton in the PRODUKSI fallback", () => {
    const a = analyzeProduksi(produksi.roots, { tahun: "2026" }, MAY);
    const ck = a.commodities.find((c) => c.label === "Curah Kering")!;
    expect(ck.ton).toBeCloseTo(1_042_861.41 + 11_346, 2);
    expect(ck.m3).toBeNull();
    expect(a.totalM3).toBeCloseTo(191_494, 2); // General Cargo only
    expect(a.splitStoneTon).toBe(11_346);
  });

  it("pins the Bojonegara note to that exact row of the detail table", () => {
    const a = analyzeProduksi(
      produksi.roots,
      { tahun: "2026" },
      MAY,
      loadSheet("ARUS").roots,
    );
    expect(a.treeNotes).toHaveLength(1);
    expect(a.treeNotes[0]).toMatchObject({
      code: "403.02.01.00.00.00.00.00.00",
      unit: "M3",
    });
    expect(a.treeNotes[0].text).toContain("Bojonegara");
    expect(a.treeNotes[0].text).toContain("11.346 Ton");
  });

  it("shows no note while the row is empty", () => {
    const a = analyzeProduksi(
      loadSheet("PRODUKSI").roots,
      { tahun: "2026" },
      MAY,
    );
    expect(a.treeNotes).toEqual([]);
  });
});

describe("analyzeProduksi — PRODUKSI fallback (Jan–May)", () => {
  const sheet = loadSheet("PRODUKSI");
  const a = analyzeProduksi(sheet.roots, { tahun: "2026" }, MAY);
  const byLabel = (l: string) => a.commodities.find((c) => c.label === l)!;

  it("includes all four commodities from their Dermaga rows", () => {
    expect(a.commodities.map((c) => c.label)).toEqual([
      "General Cargo",
      "Curah Kering",
      "Curah Cair",
      "Bag Cargo",
    ]);
    expect(byLabel("General Cargo").ton).toBeCloseTo(389_282.27, 2);
    expect(byLabel("Curah Kering").ton).toBeCloseTo(1_042_861.41, 2);
    expect(byLabel("Curah Cair").ton).toBeCloseTo(211_818, 2);
    expect(byLabel("Bag Cargo").ton).toBeCloseTo(15_107, 2);
  });

  it("keeps Ton and M3 as separate totals", () => {
    expect(a.totalTon).toBeCloseTo(1_659_068.68, 2);
    expect(a.totalM3).toBeCloseTo(191_494, 2);
    expect(byLabel("General Cargo").m3).toBeCloseTo(191_494, 2);
    expect(byLabel("Curah Kering").m3).toBeNull(); // "M3" row is Ton (split stone)
    expect(byLabel("Curah Cair").m3).toBeNull(); // Ton only
    expect(byLabel("Bag Cargo").m3).toBeNull(); // Ton only
  });

  it("labels the peak month of the combined Ton total", () => {
    // Feb: 77.246,27 + 299.097,48 + 26.829 + 4.383 = 407.555,75 Ton
    expect(a.kpis[0].deltaText).toBe("Puncak Februari");
    expect(a.commodityTrendSubtitle).toContain("Feb 407.556 Ton");
  });

  it("charts and composes all four commodities in Ton", () => {
    expect(a.commodityDatasets).toHaveLength(4);
    expect(a.commodityComposition.data.reduce((x, y) => x + y, 0)).toBeCloseTo(
      a.totalTon,
      2,
    );
  });

  it("lists Ton and M3 rows separately in the summary table", () => {
    const gcRows = a.serviceRows.filter((r) => r.label === "General Cargo");
    expect(gcRows.map((r) => r.unit)).toEqual(["Ton", "M3"]);
    expect(a.serviceRows[0].label).toBe("Curah Kering"); // largest Ton first
  });
});

describe("analyzeKinerja — productivity per commodity (Jan–May)", () => {
  const sheet = loadSheet("KINERJA");
  const a = analyzeKinerja(sheet.roots, { tahun: "2026" }, MAY);
  const row = (l: string) => a.productivity.find((p) => p.label === l)!;

  it("covers every commodity, not only Curah Kering", () => {
    expect(a.productivityDatasets.map((d) => d.label)).toEqual([
      "General Cargo",
      "Bag Cargo",
      "Curah Cair",
      "Curah Kering",
    ]);
    expect(a.productivity.map((p) => p.label)).toEqual([
      "General Cargo",
      "Bag Cargo",
      "Curah Cair",
      "Curah Kering",
      "Terminal Curah Cair",
      "Terminal Curah Kering",
    ]);
  });

  it("reads T/G/H and T/S/D from the right unit row of the same code", () => {
    expect(row("Bag Cargo").tgh).toBeCloseTo(46.774, 3);
    expect(row("Bag Cargo").tsd).toBeCloseTo(565.464, 3);
    expect(row("Curah Kering").tgh).toBeCloseTo(236.814, 3);
    expect(row("Terminal Curah Kering").tgh).toBeCloseTo(198.688, 3);
  });

  it("drops data-entry errors from averages and flags them", () => {
    // Terminal Curah Cair May = 195.265 T/G/H (others ~170–250)
    const tcc = row("Terminal Curah Cair");
    expect(tcc.anomaly?.monthIndex).toBe(4);
    expect(tcc.anomaly?.value).toBe(195_265);
    expect(tcc.tgh).toBeCloseTo((173.95 + 165.86 + 246.33 + 224.29) / 4, 3);
    // Normal swings are not treated as errors.
    expect(row("Bag Cargo").anomaly).toBeNull();
    expect(row("Curah Kering").anomaly).toBeNull();
    expect(
      a.recommendations.some((r) => r.headline.includes("Terminal Curah Cair")),
    ).toBe(true);
  });

  it("KPI is the average across commodities with best and weakest named", () => {
    const kpi = a.kpis.find((k) => k.label.startsWith("Produktivitas B/M"))!;
    const expected =
      (row("General Cargo").tgh! +
        row("Bag Cargo").tgh! +
        row("Curah Cair").tgh! +
        row("Curah Kering").tgh!) /
      4;
    expect(kpi.value).toBe(
      expected.toLocaleString("id-ID", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    );
    expect(kpi.deltaText).toContain("Tertinggi Curah Kering");
    expect(kpi.deltaText).toContain("terendah Bag Cargo");
  });
});

describe("analyzeYoy — year-over-year summary (fixtures, Jan–May)", () => {
  const year = () => ({
    ARUS: loadSheet("ARUS"),
    KINERJA: loadSheet("KINERJA"),
    PRODUKSI: loadSheet("PRODUKSI"),
  });
  const rowOf = (
    a: ReturnType<typeof analyzeYoy>,
    label: string,
    unit?: string,
  ) =>
    a.groups
      .flatMap((g) => g.rows)
      .find(
        (r) => r.label === label && (unit === undefined || r.unit === unit),
      )!;

  it("shows 0% change when both years hold the same data", () => {
    const a = analyzeYoy(year(), year(), MAY);
    for (const r of a.groups.flatMap((g) => g.rows))
      if (r.deltaPct !== null) expect(r.deltaPct).toBeCloseTo(0, 9);
    expect(rowOf(a, "Total Barang").cur).toBeCloseTo(1_659_068.51, 2);
    expect(a.status).toEqual([]); // nothing changed by >= 10%
  });

  it("measures change against the previous year over the same months", () => {
    const prev = year();
    // Double every reported month in the previous year's ARUS tab.
    const double = (nodes: SheetNode[]): void =>
      nodes.forEach((n) => {
        n.months = n.months.map((v) => (v === null ? null : v * 2));
        double(n.children);
      });
    double(prev.ARUS.roots);
    const a = analyzeYoy(year(), prev, MAY);
    expect(rowOf(a, "Total Kunjungan Kapal").deltaPct).toBeCloseTo(-50, 6);
    expect(rowOf(a, "Total Barang").deltaPct).toBeCloseTo(-50, 6);
    expect(a.kpis[0].deltaTone).toBe("down");
    expect(a.status.length).toBeGreaterThan(0);
  });

  it("treats a lower waiting time as an improvement", () => {
    const prev = year();
    const wt = findAllByCode(prev.KINERJA.roots, "E130100000000")[0];
    wt.months = wt.months.map((v) => (v === null ? null : v + 1));
    const a = analyzeYoy(year(), prev, MAY);
    const r = rowOf(a, "Waiting Time (WT)");
    expect(r.higherIsBetter).toBe(false);
    expect(r.deltaPct!).toBeLessThan(0);
    expect(a.status.find((s) => s.text.startsWith("Waiting Time"))?.tone).toBe(
      "ok",
    );
  });
});
