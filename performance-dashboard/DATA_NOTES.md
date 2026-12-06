# Data notes

Known quirks in the source data (Google Sheets per year, and the BPR report).
These are **data issues, not dashboard bugs**: each one was checked against the
raw sheet CSV / BPR cells directly, without going through the app's parser.
Check with the data owner before changing any logic because of them.

Last checked: 2026-12-07.

## Open: needs an answer from the data owner

| # | What | Where | Numbers | Notes |
|---|---|---|---|---|
| 1 | BPR ≠ sheet in November (ship calls) | ARUS 2026 "Jumlah kunjungan kapal di TUKS …" (Call), Nov · BPR `KPL` row 24 | sheet **235**, BPR **165** (+70) | Every other month matches. BPR probably took Nov before the sheet was last updated. The dashboard shows the sheet. |
| 2 | BPR ≠ sheet in November (GT) | ARUS 2025 "Jumlah kunjungan kapal di DERMAGA UMUM" (GT), Nov · BPR `KPL` row 15 (2025 columns) | sheet **725.034**, BPR **653.095** (+71.939) | Same pattern as #1. |
| 3 | Curah Kering 2025: ARUS ≠ PRODUKSI | ARUS 2025 `D0[1-2]0[1-2]04…` (Impor+Ekspor+Bongkar+Muat) vs PRODUKSI 2025 `403.02.01` Dermaga Ton, Jan–Des | ARUS **2.428.407,65**, PRODUKSI **2.450.772,65** (−22.365) | The dashboard and BPR both use ARUS. In 2026 (Jan–Nov) the two tabs agree once #5 is taken into account. |
| 4 | Data-entry error in T/G/H | KINERJA 2026 `D130200000000` (Terminal Curah Cair, Konsolidasi) T/G/H, Mei | **195.265** (other months ~140–270) | The dashboard leaves this month out of averages and flags it ("perlu validasi"). Fix in the sheet. |

## Settled: how the dashboard handles these

| # | What | Decision |
|---|---|---|
| 5 | PRODUKSI Curah Kering "M3" row (`403.02.01`, unit M3, 2026 Jun–Nov, 81.068) | **Already Ton.** It's Bojonegara split stone (batu split), converted M3 → Ton; the "M3" label only marks that origin. Counted as Ton (ARUS and BPR do the same) and noted in the Produksi "Rincian Lengkap" table. Confirmed by the user, 2026-12-06. Empty in 2025. |
| 6 | PRODUKSI code `403.06` means different things per year | 2025 = **HEWAN** (unit Ekor), 2026 = **BAG CARGO** (Ton). Cargo volumes therefore come from the ARUS tab, whose commodity codes are the same in both years. |
| 7 | ARUS 2025 has one extra row (`D010106000000` Kendaraan, Ton) | Positions shift by one row vs 2026. Harmless: the dashboard looks rows up by code + unit, never by position. |
| 8 | PRODUKSI sub-rows don't agree with the Dermaga row for Curah Kering M3 | e.g. 2026 Okt: Dermaga 12.073 vs Stevedoring 66.381; Kerjasama B/M only has Sep (11.207). The dashboard uses the Dermaga row (consistent month by month). |

## BPR workbook: errors inside it (don't affect its D–J columns)

From `BPR Non Keuangan Reg 2 Banten Tahun 2026.xlsx`, sheet `BRG`:
- `BB27` (508.810,83) ≠ `D27` (160.310,83), and `BB30` (2.441.892,7) ≠ `D30` (2.093.392,7): the BB helper column disagrees with column D.
- `AL41`, `AM41` and `BB41` add Ton and M3 together; `AZ63` sums a mixed range; `G64`/`X65` (3.979.820,58) is Ton + M3.
- `H38:J38` show `#DIV/0!`; `H14` = 1222% because the 2025 base is tiny.
- `B54` is labelled "TOTAL LUAR NEGERI" but is the Dalam Negeri total.
- `Summary Ops` headers say "AUG 2025/2026" but the values are November; `D11:J12` show `#REF!`.
