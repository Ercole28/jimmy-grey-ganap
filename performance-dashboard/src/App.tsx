import { useEffect, useRef, useState } from "react";
import { Header } from "./components/Header";
import { TabNav } from "./components/TabNav";
import { Toolbar } from "./components/Toolbar";
import { useExportImage } from "./hooks/useExportImage";
import { useSheetData } from "./hooks/useSheetData";
import { analyzeArus } from "./lib/analysis/arus";
import { analyzeKinerja } from "./lib/analysis/kinerja";
import { analyzeProduksi } from "./lib/analysis/produksi";
import { analyzeUtilisasi } from "./lib/analysis/utilisasi";
import { analyzeYoy } from "./lib/analysis/yoy";
import { latestReportedMonth } from "./lib/months";
import { reportFileName } from "./lib/reportNames";
import { DEFAULT_YEAR, YEAR_SOURCES } from "./lib/sheetUrls";
import type { ViewId } from "./lib/types";
import { ArusTab } from "./tabs/ArusTab";
import { KinerjaTab } from "./tabs/KinerjaTab";
import { ProduksiTab } from "./tabs/ProduksiTab";
import { UtilisasiTab } from "./tabs/UtilisasiTab";
import { YoyTab } from "./tabs/YoyTab";

function App() {
  // ---- Report year (year switcher) ----
  const years = YEAR_SOURCES.map((s) => s.year);
  const [year, setYear] = useState(DEFAULT_YEAR?.year ?? "");
  const yearSource = YEAR_SOURCES.find((s) => s.year === year);
  const { sheets, loadedYear, loading, error, lastSynced, refresh } =
    useSheetData(yearSource);
  const [activeTab, setActiveTab] = useState<ViewId>("ARUS");

  // ---- Comparison year ("Perbandingan BPR") ----
  // Any other configured year; defaults to the latest year before the report
  // year. Its sheets load the first time the comparison view is opened.
  const compareYears = years.filter((y) => y !== year);
  const [comparePick, setComparePick] = useState<string | null>(null);
  const compareYear =
    comparePick && compareYears.includes(comparePick)
      ? comparePick
      : (compareYears.find((y) => y < year) ?? compareYears[0]);
  const compareSource = YEAR_SOURCES.find((s) => s.year === compareYear);
  const [wantCompare, setWantCompare] = useState(false);
  useEffect(() => {
    if (activeTab === "YOY") setWantCompare(true);
  }, [activeTab]);
  const compare = useSheetData(wantCompare ? compareSource : undefined, true);

  // ---- "Realisasi s.d." month: jumps to each year's latest reported month ----
  const [throughMonth, setThroughMonth] = useState(0);
  const monthSetForYear = useRef<string | null>(null);
  const {
    targetRef,
    exporting,
    progress,
    error: exportError,
    exportPng,
  } = useExportImage();

  useEffect(() => {
    if (loadedYear !== year || monthSetForYear.current === year) return;
    const loaded = Object.values(sheets).filter((s) => s !== null);
    if (loaded.length === 0) return;
    setThroughMonth(
      Math.max(...loaded.map((s) => latestReportedMonth(s!.roots))),
    );
    monthSetForYear.current = year;
  }, [sheets, loadedYear, year]);

  // Sheets of a different year than the one selected are still on screen
  // while the new year loads: don't analyse them with the new year's month.
  const ready = loadedYear === year;

  let header = null;
  let body = null;

  if (activeTab === "ARUS" && ready && sheets.ARUS) {
    const analysis = analyzeArus(
      sheets.ARUS.roots,
      sheets.ARUS.meta,
      throughMonth,
    );
    header = analysis;
    body = <ArusTab analysis={analysis} roots={sheets.ARUS.roots} />;
  } else if (activeTab === "KINERJA" && ready && sheets.KINERJA) {
    const analysis = analyzeKinerja(
      sheets.KINERJA.roots,
      sheets.KINERJA.meta,
      throughMonth,
    );
    header = analysis;
    body = <KinerjaTab analysis={analysis} roots={sheets.KINERJA.roots} />;
  } else if (activeTab === "UTILISASI" && ready && sheets.UTILISASI) {
    const analysis = analyzeUtilisasi(
      sheets.UTILISASI.roots,
      sheets.UTILISASI.meta,
      throughMonth,
    );
    header = analysis;
    body = <UtilisasiTab analysis={analysis} roots={sheets.UTILISASI.roots} />;
  } else if (activeTab === "PRODUKSI" && ready && sheets.PRODUKSI) {
    const analysis = analyzeProduksi(
      sheets.PRODUKSI.roots,
      sheets.PRODUKSI.meta,
      throughMonth,
      // Commodity volumes + Luar/Dalam Negeri split come from the ARUS tab.
      sheets.ARUS?.roots,
    );
    header = analysis;
    body = <ProduksiTab analysis={analysis} roots={sheets.PRODUKSI.roots} />;
  } else if (
    activeTab === "YOY" &&
    ready &&
    compare.loadedYear === compareYear &&
    sheets.ARUS &&
    sheets.KINERJA &&
    sheets.PRODUKSI &&
    compare.sheets.ARUS &&
    compare.sheets.KINERJA &&
    compare.sheets.PRODUKSI
  ) {
    // Same months in both years: stop at the last month both have data for.
    const comparePeriod = Math.min(
      throughMonth,
      Math.max(
        ...[
          compare.sheets.ARUS,
          compare.sheets.KINERJA,
          compare.sheets.PRODUKSI,
        ].map((s) => latestReportedMonth(s.roots)),
      ),
    );
    const analysis = analyzeYoy(
      { ARUS: sheets.ARUS, KINERJA: sheets.KINERJA, PRODUKSI: sheets.PRODUKSI },
      {
        ARUS: compare.sheets.ARUS,
        KINERJA: compare.sheets.KINERJA,
        PRODUKSI: compare.sheets.PRODUKSI,
      },
      comparePeriod,
    );
    header = analysis;
    body = (
      <YoyTab
        analysis={analysis}
        compareYears={compareYears}
        compareYear={compareYear}
        onCompareYearChange={setComparePick}
      />
    );
  }
  const isYoy = activeTab === "YOY";

  return (
    <>
      <div
        className="export-progress"
        style={{ width: `${progress}%`, opacity: exporting ? 1 : 0 }}
      />
      <div className="app-shell" ref={targetRef}>
        {header ? (
          <Header
            eyebrow={header.eyebrow}
            title={header.title}
            titleAccent={header.titleAccent}
            titleSuffix={header.titleSuffix}
            subtitle={header.subtitle}
            badges={header.badges}
          />
        ) : (
          <Header
            eyebrow="Performance Dashboard"
            title="Memuat"
            titleAccent=" data…"
            subtitle="Menghubungkan ke Google Sheets"
            badges={[]}
          />
        )}

        <TabNav
          active={activeTab}
          onChange={setActiveTab}
          yoyLabel={years.length > 1 ? "Perbandingan BPR" : undefined}
        />
        <Toolbar
          activeTab={isYoy ? "ARUS" : activeTab}
          source={yearSource}
          sourceLabel={
            isYoy && compareYear
              ? `ARUS · KINERJA · PRODUKSI (Google Sheets ${compareYear} & ${year})`
              : undefined
          }
          years={years}
          year={year}
          onYearChange={setYear}
          throughMonth={throughMonth}
          onThroughMonthChange={setThroughMonth}
          onRefresh={() => {
            refresh();
            if (isYoy) compare.refresh();
          }}
          loading={loading || (isYoy && compare.loading)}
          lastSynced={lastSynced}
          exporting={exporting}
          exportError={exportError}
          onExport={() =>
            exportPng(reportFileName(activeTab, year, compareYear))
          }
        />

        {error && <div className="app-banner">Gagal memuat data: {error}</div>}
        {isYoy && compare.error && (
          <div className="app-banner">
            Gagal memuat data {compareYear}: {compare.error}
          </div>
        )}

        <main className="app-body">
          {body ?? <p className="k-lbl">Memuat data…</p>}
        </main>

        <footer className="ftr">
          <span>
            {header?.footerLeft ?? "Performance Dashboard · Cabang Banten"}
          </span>
          <span>
            {header?.footerRight ?? "Sumber data: Google Sheets (live)"}
          </span>
        </footer>
      </div>
    </>
  );
}

export default App;
