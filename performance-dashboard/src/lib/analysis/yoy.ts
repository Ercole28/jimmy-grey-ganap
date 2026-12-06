import { cumulativeAverage, cumulativeSum } from "../aggregate";
import { MONTH_NAMES, MONTH_NAMES_SHORT, formatValue } from "../months";
import { findAllByCode, findAllByLabel } from "../tree";
import type {
  InsightSegment,
  ParsedSheet,
  ReportHeaderData,
  SheetNode,
  StatusBarItem,
} from "../types";
import type { KpiCardData } from "./arus";
import { analyzeKinerja } from "./kinerja";
import { analyzeProduksi } from "./produksi";

/**
 * Year-over-year summary of the headline metrics management reads in the BPR
 * report: ship traffic, cargo per commodity, and service performance. Both
 * years are compared over the same months (Jan..throughMonth).
 *
 * Cargo comes from the ARUS tab (via analyzeProduksi): its commodity codes are
 * identical across years, whereas PRODUKSI's code 403.06 is HEWAN in 2025 and
 * BAG CARGO in 2026.
 */

export interface YearSheets {
  ARUS: ParsedSheet;
  KINERJA: ParsedSheet;
  PRODUKSI: ParsedSheet;
}

export interface YoyRow {
  label: string;
  unit: string;
  prev: number | null;
  cur: number | null;
  /** % change cur vs prev; null when either side is missing or prev is 0. */
  deltaPct: number | null;
  /** false for metrics where a decrease is an improvement (waiting time). */
  higherIsBetter: boolean;
  decimals: number;
  isTotal?: boolean;
}

export interface YoyGroup {
  title: string;
  subtitle: string;
  rows: YoyRow[];
}

export interface YoyAnalysis extends ReportHeaderData {
  prevYear: string;
  curYear: string;
  /** Months compared in both years, e.g. "Jan–November". */
  periodLabel: string;
  insight: InsightSegment[];
  kpis: KpiCardData[];
  groups: YoyGroup[];
  monthLabels: string[];
  callMonthly: { label: string; data: (number | null)[]; color: string }[];
  cargoMonthly: { label: string; data: (number | null)[]; color: string }[];
  status: StatusBarItem[];
}

const PREV_COLOR = "#A8BCD4";
const CUR_COLOR = "#1358A4";
/** Changes at least this large (in %) are called out in the status bar. */
const NOTABLE_PCT = 10;

const WT_KONSOLIDASI = "E130100000000";

const LOCATIONS = [
  { label: "Dermaga Umum", raw: "DERMAGA UMUM" },
  {
    label: "TUKS / Terminal Khusus",
    raw: "TUKS / TERMINAL KHUSUS / UPP / BUP LAIN / PELABUHAN KHUSUS",
  },
];

function exact(label: string): RegExp {
  return new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
}

function byLabelUnit(
  roots: SheetNode[],
  label: string,
  unit: string,
): SheetNode | undefined {
  return findAllByLabel(roots, exact(label)).find((n) => n.unit === unit);
}

function deltaPct(prev: number | null, cur: number | null): number | null {
  if (prev === null || cur === null || prev === 0) return null;
  return ((cur - prev) / Math.abs(prev)) * 100;
}

function row(
  label: string,
  unit: string,
  prev: number | null,
  cur: number | null,
  opts: { decimals?: number; higherIsBetter?: boolean; isTotal?: boolean } = {},
): YoyRow {
  return {
    label,
    unit,
    prev,
    cur,
    deltaPct: deltaPct(prev, cur),
    higherIsBetter: opts.higherIsBetter ?? true,
    decimals: opts.decimals ?? 0,
    isTotal: opts.isTotal,
  };
}

/** Everything one year contributes to the comparison. */
function yearFigures(s: YearSheets, throughMonth: number) {
  const arus = s.ARUS.roots;
  const callNode = byLabelUnit(arus, "Jumlah kunjungan kapal", "Call");
  const gtNode = byLabelUnit(arus, "Jumlah kunjungan kapal", "GT");
  const locations = LOCATIONS.map((l) => ({
    label: l.label,
    call: cumulativeSum(
      byLabelUnit(arus, `Jumlah kunjungan kapal di ${l.raw}`, "Call"),
      throughMonth,
    ),
    gt: cumulativeSum(
      byLabelUnit(arus, `Jumlah kunjungan kapal di ${l.raw}`, "GT"),
      throughMonth,
    ),
  }));

  const produksi = analyzeProduksi(
    s.PRODUKSI.roots,
    s.PRODUKSI.meta,
    throughMonth,
    arus,
  );
  const kinerja = analyzeKinerja(s.KINERJA.roots, s.KINERJA.meta, throughMonth);

  const cargoMonthly = Array.from({ length: throughMonth + 1 }, (_, i) => {
    const values = produksi.commodityDatasets
      .map((d) => d.data[i])
      .filter((v): v is number => v !== null);
    return values.length > 0 ? values.reduce((a, b) => a + b, 0) : null;
  });

  const commodityTgh = kinerja.productivity.filter((p) =>
    ["General Cargo", "Bag Cargo", "Curah Cair", "Curah Kering"].includes(
      p.label,
    ),
  );

  return {
    calls: cumulativeSum(callNode, throughMonth),
    gt: cumulativeSum(gtNode, throughMonth),
    callMonthly: Array.from(
      { length: throughMonth + 1 },
      (_, i) => callNode?.months[i] ?? null,
    ),
    locations,
    produksi,
    cargoMonthly,
    wt: cumulativeAverage(
      findAllByCode(s.KINERJA.roots, WT_KONSOLIDASI)[0],
      throughMonth,
    ),
    terminals: kinerja.terminals.filter((t) => !t.isAverage),
    productivity: kinerja.productivity,
    avgTgh:
      commodityTgh.length > 0
        ? commodityTgh.reduce((a, p) => a + (p.tgh ?? 0), 0) /
          commodityTgh.length
        : null,
  };
}

const arrow = (d: number) => (d >= 0 ? "▲" : "▼");
const pctText = (d: number | null) =>
  d === null
    ? "—"
    : `${arrow(d)} ${formatValue(Math.abs(d), { decimals: 1 })}%`;
const improved = (r: YoyRow) =>
  r.deltaPct !== null && (r.higherIsBetter ? r.deltaPct > 0 : r.deltaPct < 0);

export function analyzeYoy(
  cur: YearSheets,
  prev: YearSheets,
  throughMonth: number,
): YoyAnalysis {
  const curYear = cur.ARUS.meta.tahun || "2026";
  const prevYear = prev.ARUS.meta.tahun || String(Number(curYear) - 1);
  const months =
    throughMonth === 0 ? MONTH_NAMES[0] : `Jan–${MONTH_NAMES[throughMonth]}`;
  const vsText = `${months} ${prevYear}`;

  const p = yearFigures(prev, throughMonth);
  const c = yearFigures(cur, throughMonth);

  // ---- Groups (mirroring BPR: KPL, BRG, Kinerja) ----
  const traffic: YoyRow[] = [
    ...p.locations.map((pl, i) =>
      row(`Kunjungan ${pl.label}`, "Call", pl.call, c.locations[i].call),
    ),
    row("Total Kunjungan Kapal", "Call", p.calls, c.calls, { isTotal: true }),
    ...p.locations.map((pl, i) =>
      row(`GT ${pl.label}`, "GT", pl.gt, c.locations[i].gt),
    ),
    row("Total Gross Tonnage", "GT", p.gt, c.gt, { isTotal: true }),
  ];

  const commodityRow = (label: string) => {
    const pc = p.produksi.commodities.find((x) => x.label === label);
    const cc = c.produksi.commodities.find((x) => x.label === label);
    return row(label, "Ton", pc?.ton ?? null, cc?.ton ?? null);
  };
  const gcPrev = p.produksi.commodities.find(
    (x) => x.label === "General Cargo",
  );
  const gcCur = c.produksi.commodities.find((x) => x.label === "General Cargo");
  const cargo: YoyRow[] = [
    ...["Curah Kering", "General Cargo", "Curah Cair", "Bag Cargo"].map(
      commodityRow,
    ),
    row("Total Barang", "Ton", p.produksi.totalTon, c.produksi.totalTon, {
      isTotal: true,
    }),
    row("General Cargo", "M3", gcPrev?.m3 ?? null, gcCur?.m3 ?? null),
    row(
      "Luar Negeri (Impor + Ekspor)",
      "Ton",
      p.produksi.trade?.ln ?? null,
      c.produksi.trade?.ln ?? null,
    ),
    row(
      "Dalam Negeri (Bongkar + Muat)",
      "Ton",
      p.produksi.trade?.dn ?? null,
      c.produksi.trade?.dn ?? null,
    ),
  ];

  const service: YoyRow[] = [
    row("Waiting Time (WT)", "jam", p.wt, c.wt, {
      decimals: 2,
      higherIsBetter: false,
    }),
    ...p.terminals.map((pt) =>
      row(
        `ET/BT ${pt.label}`,
        "%",
        pt.etbt,
        c.terminals.find((ct) => ct.label === pt.label)?.etbt ?? null,
        { decimals: 1 },
      ),
    ),
    ...["General Cargo", "Bag Cargo", "Curah Cair", "Curah Kering"].map((l) =>
      row(
        `T/G/H ${l}`,
        "T/G/H",
        p.productivity.find((x) => x.label === l)?.tgh ?? null,
        c.productivity.find((x) => x.label === l)?.tgh ?? null,
        { decimals: 1 },
      ),
    ),
    row("T/G/H rata-rata komoditas", "T/G/H", p.avgTgh, c.avgTgh, {
      decimals: 1,
      isTotal: true,
    }),
  ];

  const groups: YoyGroup[] = [
    {
      title: "Trafik Kapal",
      subtitle: `Kunjungan & Gross Tonnage — ${months} ${prevYear} vs ${curYear}`,
      rows: traffic,
    },
    {
      title: "Arus Barang",
      subtitle: `Per komoditas (sumber: tab ARUS) — ${months} ${prevYear} vs ${curYear}`,
      rows: cargo,
    },
    {
      title: "Kinerja Pelayanan (Konsolidasi)",
      subtitle: "Rata-rata periode; WT makin rendah makin baik",
      rows: service,
    },
  ];

  // ---- KPI strip ----
  const totalCalls = traffic.find((r) => r.label === "Total Kunjungan Kapal")!;
  const totalGT = traffic.find((r) => r.label === "Total Gross Tonnage")!;
  const totalCargo = cargo.find((r) => r.label === "Total Barang")!;
  const avgTgh = service.find((r) => r.label === "T/G/H rata-rata komoditas")!;
  const kpi = (
    label: string,
    r: YoyRow,
    value: string,
    unit: string,
    prevText: string,
  ): KpiCardData => ({
    label,
    value,
    unit,
    deltaText:
      r.deltaPct !== null
        ? `${pctText(r.deltaPct)} vs ${vsText} (${prevText})`
        : `Data ${prevYear} belum tersedia`,
    deltaTone: r.deltaPct === null ? "neutral" : improved(r) ? "up" : "down",
    color: r.deltaPct === null ? "blue" : improved(r) ? "green" : "red",
    trackPercent:
      r.prev && r.cur ? Math.min(100, (r.cur / r.prev) * 100) : undefined,
  });
  const kpis: KpiCardData[] = [
    kpi(
      "Kunjungan Kapal",
      totalCalls,
      formatValue(totalCalls.cur),
      "Call",
      formatValue(totalCalls.prev),
    ),
    kpi(
      "Gross Tonnage",
      totalGT,
      formatValue((totalGT.cur ?? 0) / 1_000_000, { decimals: 2 }),
      "jt GT",
      `${formatValue((totalGT.prev ?? 0) / 1_000_000, { decimals: 2 })} jt`,
    ),
    kpi(
      "Total Arus Barang",
      totalCargo,
      formatValue((totalCargo.cur ?? 0) / 1_000_000, { decimals: 2 }),
      "jt Ton",
      `${formatValue((totalCargo.prev ?? 0) / 1_000_000, { decimals: 2 })} jt`,
    ),
    kpi(
      "Produktivitas B/M",
      avgTgh,
      formatValue(avgTgh.cur, { decimals: 1 }),
      "T/G/H",
      formatValue(avgTgh.prev, { decimals: 1 }),
    ),
  ];

  // ---- Insight ----
  const insight: InsightSegment[] = [];
  const seg = (text: string, emphasis?: "b" | "i") =>
    insight.push({ text, emphasis });
  const say = (label: string, r: YoyRow) => {
    seg(`${label} `);
    seg(r.deltaPct === null ? "—" : pctText(r.deltaPct), "b");
  };
  seg(`Dibanding ${vsText}, periode ${months} ${curYear} mencatat `);
  say("kunjungan kapal", totalCalls);
  seg(", ");
  say("gross tonnage", totalGT);
  seg(", ");
  say("arus barang", totalCargo);
  seg(" dan ");
  say("produktivitas B/M rata-rata", avgTgh);
  seg(".");
  const allRows = groups.flatMap((g) => g.rows).filter((r) => !r.isTotal);
  const biggestUp = allRows
    .filter((r) => r.deltaPct !== null && improved(r))
    .sort((a, b) => Math.abs(b.deltaPct!) - Math.abs(a.deltaPct!))[0];
  const biggestDown = allRows
    .filter((r) => r.deltaPct !== null && !improved(r))
    .sort((a, b) => Math.abs(b.deltaPct!) - Math.abs(a.deltaPct!))[0];
  if (biggestUp) {
    seg(" Perbaikan terbesar: ");
    seg(
      `${biggestUp.label} (${biggestUp.unit}) ${pctText(biggestUp.deltaPct)}`,
      "b",
    );
  }
  if (biggestDown) {
    seg(biggestUp ? "; penurunan terbesar: " : " Penurunan terbesar: ");
    seg(
      `${biggestDown.label} (${biggestDown.unit}) ${pctText(biggestDown.deltaPct)}`,
      "b",
    );
  }
  if (biggestUp || biggestDown) seg(".");

  // ---- Status: every notable change ----
  const status: StatusBarItem[] = allRows
    .filter((r) => r.deltaPct !== null && Math.abs(r.deltaPct) >= NOTABLE_PCT)
    .sort((a, b) => Math.abs(b.deltaPct!) - Math.abs(a.deltaPct!))
    .map((r) => ({
      text: `${r.label} (${r.unit}) ${pctText(r.deltaPct)}: ${formatValue(r.prev, { decimals: r.decimals })} → ${formatValue(r.cur, { decimals: r.decimals })}`,
      tone: improved(r) ? ("ok" as const) : ("warn" as const),
    }));

  return {
    prevYear,
    curYear,
    periodLabel: months,
    eyebrow: `Perbandingan BPR · ${months} ${prevYear} vs ${curYear}`,
    title: "Kinerja ",
    titleAccent: `${prevYear} vs ${curYear}`,
    subtitle:
      "Trafik kapal, arus barang & kinerja pelayanan — periode sama, Regional 2 Banten",
    badges: [
      { value: months, label: "Periode dibandingkan" },
      {
        value:
          totalCalls.deltaPct === null ? "—" : pctText(totalCalls.deltaPct),
        label: "Kunjungan kapal",
      },
      {
        value:
          totalCargo.deltaPct === null ? "—" : pctText(totalCargo.deltaPct),
        label: "Arus barang (Ton)",
      },
    ],
    insight,
    kpis,
    groups,
    monthLabels: MONTH_NAMES_SHORT.slice(0, throughMonth + 1),
    callMonthly: [
      { label: prevYear, data: p.callMonthly, color: PREV_COLOR },
      { label: curYear, data: c.callMonthly, color: CUR_COLOR },
    ],
    cargoMonthly: [
      { label: prevYear, data: p.cargoMonthly, color: PREV_COLOR },
      { label: curYear, data: c.cargoMonthly, color: CUR_COLOR },
    ],
    status,
    statusBarTitle: `Perubahan ≥ ${NOTABLE_PCT}% vs ${prevYear}`,
    footerLeft: `Perbandingan ${prevYear}–${curYear} Banten — PT Pelabuhan Indonesia (Persero)`,
    footerRight: `Periode sama: ${months} · Sumber: Google Sheets ${prevYear} & ${curYear}`,
  };
}
