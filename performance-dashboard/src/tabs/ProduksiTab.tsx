import { BarChart } from "../components/charts/BarChart";
import { BLUE_PROGRESSION } from "../components/charts/chartTheme";
import { DonutChart } from "../components/charts/DonutChart";
import { StackedBarChart } from "../components/charts/StackedBarChart";
import { ExecutiveInsight } from "../components/ExecutiveInsight";
import { HierarchyTree } from "../components/HierarchyTree";
import { KpiCard } from "../components/KpiCard";
import { Recommendations } from "../components/Recommendations";
import { StatusBar } from "../components/StatusBar";
import { useTreeExpansion } from "../hooks/useTreeExpansion";
import type { ProduksiAnalysis } from "../lib/analysis/produksi";
import { formatValue } from "../lib/months";
import type { SheetNode } from "../lib/types";

const TRADE_COLORS = ["#1358A4", "#7BA8D8"];

interface ProduksiTabProps {
  analysis: ProduksiAnalysis;
  roots: SheetNode[];
}

export function ProduksiTab({ analysis: a, roots }: ProduksiTabProps) {
  const commodityTotal = a.totalTon;
  const serviceGTTotal = a.serviceGTComposition.data.reduce((x, y) => x + y, 0);
  const tree = useTreeExpansion(roots);

  return (
    <>
      <ExecutiveInsight segments={a.insight} />

      <div className="sec-group">
        <p className="sec">Indikator Kinerja Utama</p>
        <div className={`kpi-row n${a.kpis.length}`}>
          {a.kpis.map((k, i) => (
            <KpiCard key={i} {...k} />
          ))}
        </div>
      </div>

      <div className="sec-group">
        <p className="sec">Analisis Produksi &amp; Throughput</p>

        <div className="row2">
          <div className="card">
            <p className="card-t">
              Produksi Barang Bulanan per Komoditas (Ton)
            </p>
            <p className="card-s">{a.commodityTrendSubtitle}</p>
            <StackedBarChart
              labels={a.monthLabels}
              datasets={a.commodityDatasets}
              unit="Ton"
              decimals={0}
              yAxisTitle="Ton"
              height={264}
            />
          </div>
          <div className="card">
            <p className="card-t">Komposisi Produksi Barang (Ton)</p>
            <p className="card-s">{a.commodityCompositionSubtitle}</p>
            <DonutChart
              labels={a.commodityComposition.labels}
              data={a.commodityComposition.data}
              colors={a.commodityComposition.colors}
              unit="Ton"
              centerTop="Total"
              centerBottom={formatValue(commodityTotal)}
              height={230}
            />
          </div>
        </div>

        <div className="row-eq3">
          <div className="card">
            <p className="card-t">Gerakan Pemanduan Bulanan</p>
            <p className="card-s">{a.pemanduanSubtitle}</p>
            <BarChart
              labels={a.monthLabels}
              data={a.pemanduanTrend}
              legendLabel="Gerakan pemanduan (gerakan)"
              colors={BLUE_PROGRESSION.concat(BLUE_PROGRESSION)}
              unit="gerakan"
              height={214}
            />
          </div>
          <div className="card">
            <p className="card-t">Volume GT per Layanan Kapal</p>
            <p className="card-s">{a.serviceGTSubtitle}</p>
            <DonutChart
              labels={a.serviceGTComposition.labels}
              data={a.serviceGTComposition.data}
              colors={["#1358A4", "#0B8A60", "#5135AE"]}
              unit="GT"
              centerTop="Total GT"
              centerBottom={formatValue(serviceGTTotal / 1_000_000, {
                decimals: 1,
              })}
              height={214}
            />
          </div>
          <div className="card">
            <p className="card-t">Ringkasan Produksi per Layanan</p>
            <p className="card-s">{a.serviceRowsSubtitle}</p>
            <table className="t">
              <thead>
                <tr>
                  <th>Layanan</th>
                  <th>Satuan</th>
                  <th className="r">Total</th>
                </tr>
              </thead>
              <tbody>
                {a.serviceRows.map((row, i) => (
                  <tr
                    key={`${row.label}-${row.unit}`}
                    className={i === 0 ? "hl" : undefined}
                  >
                    <td>{row.label}</td>
                    <td>{row.unit}</td>
                    <td className="r">{formatValue(row.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="nb">
              <p className="nb-t">Catatan Skala</p>
              <p className="nb-b">
                Barang (Ton/M3) dan layanan kapal (Gerakan/Kpl Jam/GT Etmal)
                memakai satuan masing-masing — tidak dijumlahkan lintas satuan.
              </p>
            </div>
          </div>
        </div>

        {a.trade && (
          <div className="row2">
            <div className="card">
              <p className="card-t">Arus Barang per Jenis Pelayaran</p>
              <p className="card-s">{a.trade.subtitle}</p>
              <table className="t">
                <thead>
                  <tr>
                    <th>Komoditas</th>
                    <th>Satuan</th>
                    <th className="r">Impor</th>
                    <th className="r">Ekspor</th>
                    <th className="r">Luar Negeri</th>
                    <th className="r">Bongkar</th>
                    <th className="r">Muat</th>
                    <th className="r">Dalam Negeri</th>
                    <th className="r">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {a.trade.rows.map((row) => (
                    <tr
                      key={`${row.label}-${row.unit}`}
                      className={row.isTotal ? "tt" : undefined}
                    >
                      <td>{row.label}</td>
                      <td>{row.unit}</td>
                      <td className="r">
                        {formatValue(row.impor, { decimals: 0 })}
                      </td>
                      <td className="r">
                        {formatValue(row.ekspor, { decimals: 0 })}
                      </td>
                      <td className="r fw">
                        {formatValue(row.ln, { decimals: 0 })}
                      </td>
                      <td className="r">
                        {formatValue(row.bongkar, { decimals: 0 })}
                      </td>
                      <td className="r">
                        {formatValue(row.muat, { decimals: 0 })}
                      </td>
                      <td className="r fw">
                        {formatValue(row.dn, { decimals: 0 })}
                      </td>
                      <td className="r fw">
                        {formatValue(row.total, { decimals: 0 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="nb">
                <p className="nb-t">Catatan Skala</p>
                <p className="nb-b">
                  Total hanya menjumlahkan baris Ton; M3 General Cargo
                  ditampilkan terpisah. Sumber: tab ARUS — Arus Barang
                  Nonpetikemas (Dermaga Umum).
                </p>
              </div>
            </div>
            <div className="card">
              <p className="card-t">Porsi Luar vs Dalam Negeri (Ton)</p>
              <p className="card-s">
                Impor + Ekspor vs Bongkar + Muat, seluruh komoditas.
              </p>
              <DonutChart
                labels={["Luar Negeri", "Dalam Negeri"]}
                data={[a.trade.ln, a.trade.dn]}
                colors={TRADE_COLORS}
                unit="Ton"
                centerTop="Total"
                centerBottom={formatValue(a.trade.ln + a.trade.dn, {
                  decimals: 0,
                })}
                height={230}
              />
            </div>
          </div>
        )}
      </div>

      <StatusBar items={a.status} title={a.statusBarTitle} />
      <Recommendations cards={a.recommendations} />

      <div className="sec-group" data-export-exclude>
        <div className="sec-row">
          <p className="sec">Rincian Lengkap</p>
          <button
            type="button"
            className="sec-toggle-all"
            onClick={tree.toggleAll}
          >
            {tree.allExpanded ? "Tutup Semua" : "Buka Semua"}
          </button>
        </div>
        <div className="card tree-card">
          <HierarchyTree
            roots={roots}
            expanded={tree.expanded}
            onToggle={tree.toggle}
            notes={a.treeNotes}
          />
        </div>
      </div>
    </>
  );
}
