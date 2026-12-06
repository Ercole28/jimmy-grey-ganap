import { GroupedBarChart } from "../components/charts/GroupedBarChart";
import { ExecutiveInsight } from "../components/ExecutiveInsight";
import { KpiCard } from "../components/KpiCard";
import { StatusBar } from "../components/StatusBar";
import type { YoyAnalysis, YoyRow } from "../lib/analysis/yoy";
import { formatValue } from "../lib/months";

function DeltaCell({ row }: { row: YoyRow }) {
  if (row.deltaPct === null) return <td className="r">—</td>;
  const good = row.higherIsBetter ? row.deltaPct > 0 : row.deltaPct < 0;
  return (
    <td
      className="r fw"
      style={{
        color:
          row.deltaPct === 0
            ? undefined
            : good
              ? "var(--status-green)"
              : "var(--status-red)",
      }}
    >
      {row.deltaPct >= 0 ? "▲" : "▼"}{" "}
      {formatValue(Math.abs(row.deltaPct), { decimals: 1 })}%
    </td>
  );
}

export function YoyTab({ analysis: a }: { analysis: YoyAnalysis }) {
  return (
    <>
      <ExecutiveInsight segments={a.insight} />

      <div className="sec-group">
        <p className="sec">
          Indikator Utama — {a.prevYear} vs {a.curYear}
        </p>
        <div className={`kpi-row n${a.kpis.length}`}>
          {a.kpis.map((k, i) => (
            <KpiCard key={i} {...k} />
          ))}
        </div>
      </div>

      <div className="sec-group">
        <p className="sec">Tren Bulanan — Periode Sama</p>
        <div className="row-eq2">
          <div className="card">
            <p className="card-t">Kunjungan Kapal per Bulan</p>
            <p className="card-s">
              Total seluruh lokasi sandar (Call), {a.prevYear} vs {a.curYear}
            </p>
            <GroupedBarChart
              labels={a.monthLabels}
              datasets={a.callMonthly}
              unit="Call"
              decimals={0}
              yAxisTitle="Call"
              height={230}
              showDatalabels={false}
            />
          </div>
          <div className="card">
            <p className="card-t">Arus Barang per Bulan (Ton)</p>
            <p className="card-s">
              General Cargo + Curah Kering + Curah Cair + Bag Cargo,{" "}
              {a.prevYear} vs {a.curYear}
            </p>
            <GroupedBarChart
              labels={a.monthLabels}
              datasets={a.cargoMonthly}
              unit="Ton"
              decimals={0}
              yAxisTitle="Ton"
              height={230}
              showDatalabels={false}
            />
          </div>
        </div>
      </div>

      <div className="sec-group">
        <p className="sec">Ringkasan Perbandingan (format BPR)</p>
        <div className="row-eq3">
          {a.groups.map((g) => (
            <div className="card" key={g.title}>
              <p className="card-t">{g.title}</p>
              <p className="card-s">{g.subtitle}</p>
              <table className="t">
                <thead>
                  <tr>
                    <th>Uraian</th>
                    <th className="r">{a.prevYear}</th>
                    <th className="r">{a.curYear}</th>
                    <th className="r">Δ%</th>
                  </tr>
                </thead>
                <tbody>
                  {g.rows.map((r) => (
                    <tr
                      key={`${r.label}-${r.unit}`}
                      className={r.isTotal ? "tt" : undefined}
                    >
                      <td>
                        {r.label} <span className="t-unit">{r.unit}</span>
                      </td>
                      <td className="r">
                        {formatValue(r.prev, { decimals: r.decimals })}
                      </td>
                      <td className="r fw">
                        {formatValue(r.cur, { decimals: r.decimals })}
                      </td>
                      <DeltaCell row={r} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </div>

      <StatusBar items={a.status} title={a.statusBarTitle} />
    </>
  );
}
