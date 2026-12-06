import {
  cumulativeSum,
  findPeakMonth,
  firstVsLatest,
  shareOf,
} from "../aggregate";
import { MONTH_NAMES, MONTH_NAMES_SHORT, formatValue } from "../months";
import type { RecommendationCard } from "../recommendations";
import { findAllByCode } from "../tree";
import type {
  HeaderBadge,
  InsightSegment,
  ReportHeaderData,
  SheetNode,
  StatusBarItem,
} from "../types";
import type { TreeNote } from "../../components/HierarchyTree";
import type { KpiCardData } from "./arus";

const CODE = {
  PEMANDUAN: "401.02.00.00.00.00.00.00.00", // Kpl Grk / GT Kpl Grk
  PENUNDAAN: "401.03.00.00.00.00.00.00.00", // Kpl Jam / GT Kpl Jam
  PENAMBATAN: "401.04.00.00.00.00.00.00.00", // GT Etmal / Unit
};

/**
 * Non-petikemas commodities.
 *
 * Primary source: the ARUS tab, section "Arus Barang Nonpetikemas (Dermaga
 * Umum)". It gives each commodity split by Luar Negeri (Impor / Ekspor) and
 * Dalam Negeri (Bongkar / Muat), the same figures the BPR management report
 * uses. ARUS codes are D + [01 LN | 02 DN] + [01 Impor/Bongkar | 02
 * Ekspor/Muat] + `arus` + 000000.
 *
 * Fallback (ARUS tab missing): the PRODUKSI tab "1. Dermaga" row, no LN/DN.
 *
 * Only General Cargo has a real M3 volume; Ton and M3 are never summed.
 */
const COMMODITIES = [
  {
    label: "General Cargo",
    produksiCode: "403.01.01.00.00.00.00.00.00",
    arus: "01",
    color: "#6CA4E0",
    hasM3: true,
    m3IsTon: false,
  },
  {
    label: "Curah Kering",
    produksiCode: "403.02.01.00.00.00.00.00.00",
    arus: "04",
    color: "#1358A4",
    hasM3: false,
    // PRODUKSI's Curah Kering "M3" row is already Ton: split stone (batu split)
    // for client Bojonegara, converted from M3. The label only marks its
    // origin. ARUS and BPR already count it as Ton.
    m3IsTon: true,
  },
  {
    label: "Curah Cair",
    produksiCode: "403.03.01.00.00.00.00.00.00",
    arus: "03",
    color: "#0B8A60",
    hasM3: false,
    m3IsTon: false,
  },
  {
    label: "Bag Cargo",
    produksiCode: "403.06.01.00.00.00.00.00.00",
    arus: "02",
    color: "#C07808",
    hasM3: false,
    m3IsTon: false,
  },
];

const TRADE = [
  { key: "impor", label: "Impor", prefix: "D0101" },
  { key: "ekspor", label: "Ekspor", prefix: "D0102" },
  { key: "bongkar", label: "Bongkar", prefix: "D0201" },
  { key: "muat", label: "Muat", prefix: "D0202" },
] as const;
type TradeKey = (typeof TRADE)[number]["key"];
export type TradeSplit = Record<TradeKey, number>;

const arusCode = (prefix: string, commodity: string) =>
  `${prefix}${commodity}000000`;

function byCodeUnit(
  roots: SheetNode[],
  code: string,
  unit: string,
): SheetNode | undefined {
  return findAllByCode(roots, code).find((n) => n.unit === unit);
}

function months(
  node: SheetNode | undefined,
  throughMonth: number,
): (number | null)[] {
  return Array.from(
    { length: throughMonth + 1 },
    (_, i) => node?.months[i] ?? null,
  );
}

/** Month-by-month sum of several series; a month stays null if every series is null. */
function addMonthly(series: (number | null)[][]): (number | null)[] {
  const length = Math.max(0, ...series.map((s) => s.length));
  return Array.from({ length }, (_, i) => {
    const values = series
      .map((s) => s[i])
      .filter((v): v is number => v !== null && v !== undefined);
    return values.length > 0 ? values.reduce((a, b) => a + b, 0) : null;
  });
}

const sumOf = (series: (number | null)[]) =>
  series.reduce<number>((a, v) => a + (v ?? 0), 0);

function splitOf(parts: (number | null)[][]): TradeSplit {
  return Object.fromEntries(
    TRADE.map((t, i) => [t.key, sumOf(parts[i])]),
  ) as TradeSplit;
}

export interface CommodityVolume {
  label: string;
  color: string;
  ton: number;
  /** null when the commodity has no M3 volume. */
  m3: number | null;
  /** Ton by Impor / Ekspor / Bongkar / Muat; null without the ARUS tab. */
  split: TradeSplit | null;
  m3Split: TradeSplit | null;
}

export interface TradeRow {
  label: string;
  unit: string;
  impor: number;
  ekspor: number;
  ln: number;
  bongkar: number;
  muat: number;
  dn: number;
  total: number;
  isTotal?: boolean;
}

export interface ProduksiAnalysis extends ReportHeaderData {
  insight: InsightSegment[];
  kpis: KpiCardData[];
  monthLabels: string[][];
  commodities: CommodityVolume[];
  totalTon: number;
  totalM3: number;
  /** "ARUS" when commodity volumes (and the LN/DN split) come from the ARUS tab. */
  commoditySource: "ARUS" | "PRODUKSI";
  /** Bojonegara split stone (Ton) inside Curah Kering. */
  splitStoneTon: number;
  /** Notes pinned to specific rows of the "Rincian Lengkap" table. */
  treeNotes: TreeNote[];
  /** Luar/Dalam Negeri split; null when the ARUS tab is unavailable. */
  trade: {
    rows: TradeRow[];
    ln: number;
    dn: number;
    lnShare: number | null;
    subtitle: string;
  } | null;
  commodityDatasets: {
    label: string;
    data: (number | null)[];
    color: string;
  }[];
  commodityTrendSubtitle: string;
  commodityComposition: { labels: string[]; data: number[]; colors: string[] };
  commodityCompositionSubtitle: string;
  pemanduanTrend: (number | null)[];
  pemanduanSubtitle: string;
  serviceGTComposition: { labels: string[]; data: number[] };
  serviceGTSubtitle: string;
  serviceRows: { label: string; unit: string; total: number }[];
  serviceRowsSubtitle: string;
  status: StatusBarItem[];
  recommendations: RecommendationCard[];
}

export function analyzeProduksi(
  roots: SheetNode[],
  meta: { tahun: string },
  throughMonth: number,
  arusRoots?: SheetNode[],
): ProduksiAnalysis {
  const year = meta.tahun || "2026";
  const periodLabel =
    throughMonth === 0 ? MONTH_NAMES[0] : `Jan–${MONTH_NAMES[throughMonth]}`;
  const isPartial = throughMonth < 11;

  // ---- Commodities (Ton & M3 kept apart) ----
  const arusCargo = arusRoots?.length ? arusRoots : undefined;
  const useArus =
    arusCargo !== undefined &&
    COMMODITIES.some((c) =>
      TRADE.some((t) =>
        byCodeUnit(arusCargo, arusCode(t.prefix, c.arus), "Ton"),
      ),
    );

  const commodityData = COMMODITIES.map((c) => {
    if (useArus) {
      const part = (unit: string) =>
        TRADE.map((t) =>
          months(
            byCodeUnit(arusCargo!, arusCode(t.prefix, c.arus), unit),
            throughMonth,
          ),
        );
      const tonParts = part("Ton");
      const m3Parts = c.hasM3 ? part("M3") : null;
      return {
        ...c,
        tonMonthly: addMonthly(tonParts),
        m3Monthly: m3Parts ? addMonthly(m3Parts) : null,
        split: splitOf(tonParts),
        m3Split: m3Parts ? splitOf(m3Parts) : null,
      };
    }
    const tonSeries = months(
      byCodeUnit(roots, c.produksiCode, "Ton"),
      throughMonth,
    );
    const m3Series = months(
      byCodeUnit(roots, c.produksiCode, "M3"),
      throughMonth,
    );
    return {
      ...c,
      tonMonthly: c.m3IsTon ? addMonthly([tonSeries, m3Series]) : tonSeries,
      m3Monthly: c.hasM3 ? m3Series : null,
      split: null,
      m3Split: null,
    };
  });
  const commodities: CommodityVolume[] = commodityData.map((c) => ({
    label: c.label,
    color: c.color,
    ton: sumOf(c.tonMonthly),
    m3: c.m3Monthly ? sumOf(c.m3Monthly) : null,
    split: c.split,
    m3Split: c.m3Split,
  }));
  const totalTon = commodities.reduce((a, c) => a + c.ton, 0);
  const totalM3 = commodities.reduce((a, c) => a + (c.m3 ?? 0), 0);
  const m3Labels = commodities
    .filter((c) => c.m3 !== null)
    .map((c) => c.label)
    .join(" & ");

  // Bojonegara split stone: PRODUKSI's Curah Kering "M3" row (already Ton).
  const splitStoneCommodity = COMMODITIES.find((c) => c.m3IsTon)!;
  const splitStoneTon =
    cumulativeSum(
      byCodeUnit(roots, splitStoneCommodity.produksiCode, "M3"),
      throughMonth,
    ) ?? 0;
  const treeNotes: TreeNote[] =
    splitStoneTon > 0
      ? [
          {
            code: splitStoneCommodity.produksiCode,
            unit: "M3",
            title: `${splitStoneCommodity.label} — Batu Split Bojonegara`,
            text: `Baris ${splitStoneCommodity.label} › Dermaga bersatuan "M3" berisi ${formatValue(splitStoneTon)} Ton batu split (Split Stone) klien Bojonegara. Nilainya sudah dikonversi dari M3 ke Ton; label "M3" hanya penanda asal konversi, sehingga dihitung sebagai Ton pada total produksi barang.`,
          },
        ]
      : [];

  const dominant = commodities.reduce((a, b) => (b.ton > a.ton ? b : a));
  const dominantShare = shareOf(dominant.ton, totalTon);

  // Combined Ton per month — drives the "Puncak" label and the trend subtitle.
  const combinedMonthly = addMonthly(commodityData.map((c) => c.tonMonthly));
  const combinedPeak = combinedMonthly.reduce<{
    monthIndex: number;
    value: number;
  } | null>(
    (best, v, i) =>
      v !== null && v > 0 && (best === null || v > best.value)
        ? { monthIndex: i, value: v }
        : best,
    null,
  );

  // ---- Luar / Dalam Negeri (ARUS only) ----
  let trade: ProduksiAnalysis["trade"] = null;
  let largestFlow: { commodity: string; trade: string; ton: number } | null =
    null;
  if (useArus) {
    const tradeRow = (
      label: string,
      unit: string,
      sp: TradeSplit,
      extra?: Partial<TradeRow>,
    ): TradeRow => ({
      label,
      unit,
      ...sp,
      ln: sp.impor + sp.ekspor,
      dn: sp.bongkar + sp.muat,
      total: sp.impor + sp.ekspor + sp.bongkar + sp.muat,
      ...extra,
    });
    const byTon = [...commodities].sort((a, b) => b.ton - a.ton);
    const totalSplit = Object.fromEntries(
      TRADE.map((t) => [
        t.key,
        commodities.reduce((a, c) => a + (c.split?.[t.key] ?? 0), 0),
      ]),
    ) as TradeSplit;
    const rows: TradeRow[] = [
      ...byTon.flatMap((c) => [
        tradeRow(c.label, "Ton", c.split!),
        ...(c.m3Split ? [tradeRow(c.label, "M3", c.m3Split)] : []),
      ]),
      tradeRow("Total", "Ton", totalSplit, { isTotal: true }),
    ];
    const total = rows[rows.length - 1];
    for (const c of commodities)
      for (const t of TRADE) {
        const ton = c.split?.[t.key] ?? 0;
        if (ton > (largestFlow?.ton ?? 0))
          largestFlow = { commodity: c.label, trade: t.label, ton };
      }
    const lnShare = shareOf(total.ln, total.total);
    trade = {
      rows,
      ln: total.ln,
      dn: total.dn,
      lnShare,
      subtitle:
        lnShare !== null
          ? `Luar Negeri ${formatValue(lnShare, { decimals: 1 })}% · Dalam Negeri ${formatValue(100 - lnShare, { decimals: 1 })}% dari ${formatValue(total.total / 1_000_000, { decimals: 2 })} jt Ton${largestFlow ? ` — arus terbesar ${largestFlow.trade} ${largestFlow.commodity}` : ""}`
          : "Arus barang per jenis pelayaran (Ton).",
    };
  }
  const imporShare = trade
    ? shareOf(trade.rows[trade.rows.length - 1].impor, totalTon)
    : null;
  const eksporShare = trade
    ? shareOf(trade.rows[trade.rows.length - 1].ekspor, totalTon)
    : null;

  // ---- Vessel services ----
  const pemanduanNode = byCodeUnit(roots, CODE.PEMANDUAN, "Kpl Grk");
  const pemanduanGTNode = byCodeUnit(roots, CODE.PEMANDUAN, "GT Kpl Grk");
  const penundaanNode = byCodeUnit(roots, CODE.PENUNDAAN, "Kpl Jam");
  const penundaanGTNode = byCodeUnit(roots, CODE.PENUNDAAN, "GT Kpl Jam");
  const penambatanNode = byCodeUnit(roots, CODE.PENAMBATAN, "GT Etmal");

  const cumPemanduan = cumulativeSum(pemanduanNode, throughMonth);
  const cumPemanduanGT = cumulativeSum(pemanduanGTNode, throughMonth) ?? 0;
  const cumPenundaan = cumulativeSum(penundaanNode, throughMonth);
  const cumPenundaanGT = cumulativeSum(penundaanGTNode, throughMonth) ?? 0;
  const cumPenambatanGT = cumulativeSum(penambatanNode, throughMonth) ?? 0;
  const totalServiceGT = cumPemanduanGT + cumPenundaanGT + cumPenambatanGT;
  const sharePenundaanGT = shareOf(cumPenundaanGT, totalServiceGT);

  const monthLabels = MONTH_NAMES_SHORT.slice(0, throughMonth + 1).map((m) => [
    m,
    year,
  ]);
  // Generic "how far through the year" fill for non-ratio KPI cards — see arus.ts for derivation.
  const yearElapsedPct = ((throughMonth + 1) / 12) * 100;

  const m3Text = totalM3 > 0 ? ` + ${formatValue(totalM3)} M3` : "";

  // ---- Chart card conclusion subtitles ----
  const dominantData = commodityData.find((c) => c.label === dominant.label);
  const dominantAlwaysLeads = Array.from(
    { length: throughMonth + 1 },
    (_, i) => {
      const d = dominantData?.tonMonthly[i] ?? 0;
      return commodityData.every((c) => (c.tonMonthly[i] ?? 0) <= d);
    },
  ).every(Boolean);
  const commodityTrendSubtitle = combinedPeak
    ? `Throughput puncak ${MONTH_NAMES_SHORT[combinedPeak.monthIndex]} ${formatValue(combinedPeak.value, { decimals: 0 })} Ton${dominantAlwaysLeads ? ` — ${dominant.label} penggerak utama tiap bulan` : ""}`
    : "Komposisi bulanan produksi barang per komoditas (Ton).";

  const commodityCompositionSubtitle =
    dominantShare !== null
      ? `${dominant.label} mendominasi ${formatValue(dominantShare, { decimals: 1 })}% dari total ${formatValue(totalTon / 1_000_000, { decimals: 2 })} jt Ton${totalM3 > 0 ? ` (M3 dihitung terpisah)` : ""}`
      : "Pangsa komoditas terhadap total produksi barang (Ton).";

  const pemanduanFvL = firstVsLatest(pemanduanNode, throughMonth);
  const pemanduanPeak = findPeakMonth(pemanduanNode, throughMonth);
  const pemanduanSubtitle =
    pemanduanFvL && pemanduanPeak
      ? `Tren ${pemanduanFvL.deltaPct >= 0 ? "meningkat" : "menurun"} — puncak ${MONTH_NAMES[pemanduanPeak.monthIndex]} ${formatValue(pemanduanPeak.value)} gerakan, ${pemanduanFvL.deltaPct >= 0 ? "naik" : "turun"} dari ${formatValue(pemanduanFvL.first)} (${MONTH_NAMES[pemanduanFvL.firstMonth]})`
      : "Tren gerakan pemanduan kapal per bulan.";

  const serviceGTEntries = [
    { label: "Pemanduan", gt: cumPemanduanGT },
    { label: "Penundaan", gt: cumPenundaanGT },
    { label: "Penambatan", gt: cumPenambatanGT },
  ];
  const dominantService = serviceGTEntries.reduce(
    (a, b) => (b.gt > a.gt ? b : a),
    serviceGTEntries[0],
  );
  const shareDominantService = shareOf(dominantService.gt, totalServiceGT);
  const serviceGTSubtitle =
    shareDominantService !== null
      ? `${dominantService.label} dominan ${formatValue(shareDominantService, { decimals: 1 })}% dari total ${formatValue(totalServiceGT / 1_000_000, { decimals: 2 })} jt GT`
      : "Pangsa GT antar layanan pemanduan, penundaan & penambatan.";

  const serviceRowsSubtitle = `${dominant.label} komoditas terbesar; ${dominantService.label} layanan kapal tertinggi`;

  // ---- Insight ----
  const insight: InsightSegment[] = [];
  const seg = (text: string, emphasis?: "b" | "i") =>
    insight.push({ text, emphasis });

  seg("Regional 2 Banten menangani total produksi barang ");
  seg(`${formatValue(totalTon)} Ton`, "b");
  if (totalM3 > 0) {
    seg(" dan ");
    seg(`${formatValue(totalM3)} M3`, "b");
  }
  seg(` (${periodLabel} ${year})`);
  if (dominantShare !== null) {
    seg(", didominasi ");
    seg(
      `${dominant.label} ${formatValue(dominantShare, { decimals: 1 })}%`,
      "b",
    );
  }
  if (combinedPeak) {
    seg(" dengan puncak bulanan ");
    seg(
      `${MONTH_NAMES[combinedPeak.monthIndex]} ${formatValue(combinedPeak.value)} Ton`,
      "b",
    );
  }
  seg(".");
  if (trade && trade.lnShare !== null) {
    seg(" Arus barang Luar Negeri ");
    seg(`${formatValue(trade.lnShare, { decimals: 1 })}%`, "b");
    seg(" dan Dalam Negeri ");
    seg(`${formatValue(100 - trade.lnShare, { decimals: 1 })}%`, "b");
    if (largestFlow) {
      seg(`, terbesar ${largestFlow.trade} ${largestFlow.commodity} `);
      seg(`${formatValue(largestFlow.ton)} Ton`, "b");
    }
    seg(".");
  }
  if (cumPemanduan !== null) {
    seg(` Gerakan pemanduan `);
    seg(`${formatValue(cumPemanduan)} gerakan`, "b");
    seg(" tren periode berjalan");
    if (cumPenundaan !== null) {
      seg(", didampingi penundaan ");
      seg(`${formatValue(cumPenundaan)} Kpl Jam`, "b");
    }
    seg(".");
  }
  if (isPartial) {
    seg(
      ` Data realisasi s.d. ${MONTH_NAMES[throughMonth]} ${year} — tahun berjalan (${throughMonth + 1} dari 12 bulan).`,
      "i",
    );
  }

  // ---- KPI strip ----
  const kpis: KpiCardData[] = [
    {
      label: "Total Produksi Barang",
      value: formatValue(totalTon),
      unit: "Ton",
      deltaText: combinedPeak
        ? `Puncak ${MONTH_NAMES[combinedPeak.monthIndex]}`
        : undefined,
      deltaTone: "up",
      color: "blue",
      trackPercent: yearElapsedPct,
    },
    {
      label: "Total Produksi Barang (M3)",
      value: formatValue(totalM3),
      unit: "M3",
      deltaText: m3Labels ? `${m3Labels} — terpisah dari Ton` : undefined,
      deltaTone: "neutral",
      color: "purple",
      trackPercent: yearElapsedPct,
    },
    {
      label: dominant.label,
      value: formatValue(dominant.ton),
      unit: "Ton",
      deltaText:
        dominantShare !== null
          ? `${formatValue(dominantShare, { decimals: 1 })}% total produksi barang (Ton)`
          : undefined,
      deltaTone: "up",
      color: "green",
      trackPercent: dominantShare ?? undefined,
    },
    ...(trade && trade.lnShare !== null
      ? [
          {
            label: "Porsi Luar Negeri",
            value: formatValue(trade.lnShare, { decimals: 1 }),
            unit: "%",
            deltaText:
              imporShare !== null && eksporShare !== null
                ? `Impor ${formatValue(imporShare, { decimals: 1 })}% · Ekspor ${formatValue(eksporShare, { decimals: 1 })}% (Ton)`
                : undefined,
            deltaTone: "neutral" as const,
            color: "amber" as const,
            trackPercent: trade.lnShare,
          },
        ]
      : []),
    {
      label: "Gerakan Pemanduan",
      value: cumPemanduan !== null ? formatValue(cumPemanduan) : "—",
      unit: "gerakan",
      deltaText: "Akumulasi periode berjalan",
      deltaTone: "up",
      color: "blue",
      trackPercent: yearElapsedPct,
    },
    {
      label: "Volume GT Penundaan",
      value: formatValue(cumPenundaanGT / 1_000_000, { decimals: 1 }),
      unit: "jt GT",
      deltaText:
        sharePenundaanGT !== null
          ? `${formatValue(sharePenundaanGT, { decimals: 1 })}% total GT layanan kapal`
          : undefined,
      deltaTone: "neutral",
      color: "purple",
      trackPercent: sharePenundaanGT ?? undefined,
    },
  ];

  // ---- Status bar ----
  const status: StatusBarItem[] = [];
  if (dominantShare !== null) {
    status.push({
      text: `Throughput ${formatValue(totalTon)} Ton${m3Text} — ${dominant.label} andil ${formatValue(dominantShare, { decimals: 1 })}% (Ton)`,
      tone: "ok",
    });
  }
  if (trade && trade.lnShare !== null)
    status.push({
      text: `Luar Negeri ${formatValue(trade.lnShare, { decimals: 1 })}% (${formatValue(trade.ln)} Ton) · Dalam Negeri ${formatValue(100 - trade.lnShare, { decimals: 1 })}% (${formatValue(trade.dn)} Ton)`,
      tone: "ok",
    });
  if (cumPemanduan !== null)
    status.push({
      text: `Gerakan pemanduan ${formatValue(cumPemanduan)} gerakan periode berjalan`,
      tone: "ok",
    });
  if (sharePenundaanGT !== null)
    status.push({
      text: `Penundaan dominan ${formatValue(sharePenundaanGT, { decimals: 1 })}% dari total GT layanan kapal`,
      tone: "ok",
    });
  if (combinedPeak) {
    status.push({
      text: `Produksi barang puncak di ${MONTH_NAMES[combinedPeak.monthIndex]} → ${formatValue(combinedPeak.value)} Ton`,
      tone: "ok",
    });
  }
  if (isPartial)
    status.push({
      text: `Data realisasi mencakup ${throughMonth + 1} dari 12 bulan (s.d. ${MONTH_NAMES[throughMonth]} ${year})`,
      tone: "warn",
    });

  // ---- Recommendations ----
  const recommendations: RecommendationCard[] = [];
  if (combinedPeak) {
    recommendations.push({
      type: "op",
      headline: `Pra-alokasikan kapasitas untuk pola puncak ${MONTH_NAMES[combinedPeak.monthIndex]}`,
      body: `Produksi barang mencapai ${formatValue(combinedPeak.value)} Ton pada ${MONTH_NAMES[combinedPeak.monthIndex]} ${year}, bulan tertinggi periode berjalan. Pastikan kapasitas alat & gudang memadai menjelang pola puncak serupa.`,
      when: "Jangka Pendek",
    });
  }
  if (dominantShare !== null && dominantShare > 60) {
    recommendations.push({
      type: "st",
      headline: `Kurangi konsentrasi produksi pada ${dominant.label}`,
      body: `${dominant.label} menyumbang ${formatValue(dominantShare, { decimals: 1 })}% dari total produksi barang ${formatValue(totalTon)} Ton. Diversifikasi komoditas dapat mengurangi risiko konsentrasi permintaan.`,
      when: "Jangka Menengah",
    });
  }
  if (isPartial) {
    recommendations.push({
      type: "rk",
      headline: "Validasi kelengkapan data sebelum proyeksi tahunan",
      body: `Data realisasi baru mencakup ${throughMonth + 1} dari 12 bulan (${periodLabel} ${year}). Gunakan sebagai indikasi tren, bukan basis proyeksi tahun penuh.`,
      when: "Validasi",
    });
  }

  const commodityRowsByTon = [...commodities].sort((a, b) => b.ton - a.ton);

  return {
    eyebrow: `Produksi & Throughput · Realisasi s.d. ${MONTH_NAMES[throughMonth]} ${year}`,
    title: "Kinerja Produksi ",
    titleAccent: `s.d. ${MONTH_NAMES[throughMonth]} ${year}`,
    subtitle:
      "Volume produksi jasa kapal & penanganan barang — Regional 2 Banten",
    badges: [
      {
        value: `${formatValue(totalTon / 1_000_000, { decimals: 2 })} jt`,
        label: "Total Produksi (Ton)",
      },
      totalM3 > 0
        ? { value: formatValue(totalM3), label: "Total Produksi (M3)" }
        : null,
      {
        value: `${throughMonth + 1} Bln`,
        label: `Periode (${periodLabel} ${year})`,
      },
      dominantShare !== null
        ? {
            value: `${formatValue(dominantShare, { decimals: 1 })}%`,
            label: `Share ${dominant.label}`,
          }
        : null,
    ].filter((b): b is HeaderBadge => b !== null),
    insight,
    kpis,
    monthLabels,
    commodities,
    totalTon,
    totalM3,
    commoditySource: useArus ? "ARUS" : "PRODUKSI",
    splitStoneTon,
    treeNotes,
    trade,
    commodityDatasets: commodityData.map((c) => ({
      label: c.label,
      data: c.tonMonthly,
      color: c.color,
    })),
    commodityTrendSubtitle,
    commodityComposition: {
      labels: commodities.map((c) => c.label),
      data: commodities.map((c) => c.ton),
      colors: commodities.map((c) => c.color),
    },
    commodityCompositionSubtitle,
    pemanduanTrend: months(pemanduanNode, throughMonth),
    pemanduanSubtitle,
    serviceGTComposition: {
      labels: ["Pemanduan", "Penundaan", "Penambatan"],
      data: [cumPemanduanGT, cumPenundaanGT, cumPenambatanGT],
    },
    serviceGTSubtitle,
    serviceRows: [
      ...commodityRowsByTon.flatMap((c) => [
        { label: c.label, unit: "Ton", total: c.ton },
        ...(c.m3 !== null ? [{ label: c.label, unit: "M3", total: c.m3 }] : []),
      ]),
      { label: "Pemanduan", unit: "Gerakan", total: cumPemanduan ?? 0 },
      { label: "Penundaan", unit: "Kpl Jam", total: cumPenundaan ?? 0 },
      { label: "Penambatan", unit: "GT Etmal", total: cumPenambatanGT },
    ],
    serviceRowsSubtitle,
    status,
    recommendations,
    statusBarTitle: "Status Kinerja & Penanda Penting",
    footerLeft: `LAP${year} Banten — Kinerja Produksi Pelayanan s.d. ${MONTH_NAMES[throughMonth]} ${year} — PT Pelabuhan Indonesia (Persero)`,
    footerRight: `Satuan volume produksi sesuai kolom · Periode Januari–${MONTH_NAMES[throughMonth]} ${year} · Disiapkan Juli 2026`,
  };
}
