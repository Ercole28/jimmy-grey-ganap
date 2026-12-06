# Produksi: all commodities + M3 · Kinerja: productivity for all commodities

Decisions (confirmed with user 2026-12-06):
- Produksi: all 4 commodities; **Ton and M3 shown as two separate totals** (never summed across units).
- Basis row = **"1. Dermaga"** (`403.xx.01`) of each commodity.
- "Curah Basah" = **Curah Cair** (`403.03`).
- Kinerja: productivity (T/G/H & T/S/D, **Konsolidasi**) for **all commodities side by side**.

## Produksi — `src/lib/analysis/produksi.ts`, `src/tabs/ProduksiTab.tsx`

| Commodity | Code | Units |
|---|---|---|
| General Cargo | 403.01.01 | Ton + M3 |
| Curah Kering | 403.02.01 | Ton + M3 |
| Curah Cair | 403.03.01 | Ton |
| Bag Cargo | 403.06.01 | Ton |

Expected live check (Jan–Nov): **3.386.202,94 Ton** and **593.617 M3**.

- [x] Replace the GC/CK hard-coding with one `COMMODITIES` config list (label, code, color, units); everything below loops over it.
- [x] `totalTon` = sum of the Ton rows; `totalM3` = sum of the M3 rows (GC + CK).
- [x] KPI strip (4 → 5 cards): **Total Produksi Barang (Ton)** · **Total Produksi Barang (M3)** · dominant commodity share (Ton) · Gerakan Pemanduan · Volume GT Penundaan.
- [x] "Puncak <bulan>" = peak month of the **combined Ton total** (today it is the dominant commodity's peak; both land on Feb now, but the combined one matches the card's meaning).
- [x] Monthly stacked chart (Ton): 4 series. Donut composition (Ton): 4 slices, 4 colors.
- [x] Summary table: one row per commodity × unit (GC Ton, GC M3, CK Ton, CK M3, CC Ton, Bag Ton) + the vessel-service rows, as today.
- [x] Header badges, insight, status bar and recommendations: use the Ton total and add "+ x M3" where the total is mentioned; dominant commodity picked from all 4.

## Kinerja — `src/lib/analysis/kinerja.ts`, `src/tabs/KinerjaTab.tsx`

Konsolidasi productivity rows (each code has a T/G/H row then a T/S/D row → look up by code **and unit**):

| Row | Code |
|---|---|
| Multipurpose · General Cargo | D130101000000 |
| Multipurpose · Bag Cargo | D130102000000 |
| Multipurpose · Curah Cair | D130103000000 |
| Multipurpose · Curah Kering | D130104000000 |
| Terminal Curah Cair | D130200000000 |
| Terminal Curah Kering | D130300000000 (the only one used today) |

- [x] One `PRODUCTIVITY` config list; per row compute avg T/G/H, avg T/S/D, first-vs-latest trend and anomaly.
- [x] Productivity chart → grouped monthly T/G/H for every row that has data (replaces the Curah Kering-only bar chart).
- [x] New table card "Rincian Produktivitas per Komoditas": avg T/G/H, avg T/S/D, trend % per row.
- [x] KPI card "Produktivitas Curah Kering" → **"Produktivitas B/M (rata-rata komoditas)"**, with the best and weakest commodity in the subtitle. Header badge follows.
- [x] Insight, status bar and recommendations: report the decline or anomaly for **any** commodity, not only Curah Kering / Curah Cair.
- [x] **Anomaly handling:** Terminal Curah Cair, May T/G/H = **195.265,00** (other months ~170–250) pushes its average to 17.932,87. Proposal: leave anomalous months out of the averages and flag them ("perlu validasi"), as the dashboard already does for Curah Cair today.

## Verification
- [x] Unit tests (vitest) for both analyses with a small fixture tree: totals, separate M3, anomaly exclusion, T/G/H vs T/S/D lookup.
- [x] `npm test`, `npm run build`, `npm run lint` pass.
- [ ] (open) Visual check in the browser — run the dev server against the live sheet; confirm 3.386.202,94 Ton / 593.617 M3 on Produksi and all commodities on Kinerja; screenshot both tabs.

## Review
- Live (Jan–Nov) via the real analysis code: **3.386.202,94 Ton** + **593.617 M3**, Puncak Februari (407.555,75 Ton). Kinerja: 6 productivity rows, KPI 175,4 T/G/H (Curah Kering highest 256,9, Bag Cargo lowest 52,4); Terminal Curah Cair May (195.265) excluded and flagged.
- `npm test` 31/31, `tsc -b`, `oxlint`, `vite build` all pass.
- Not done yet: browser screenshot of both tabs.
- Found by the BPR research: BPR counts Curah Kering M3 as Ton (2.219.501,4 = 2.138.433,41 Ton + 81.068 M3). Waiting on the user's decision.

---

# Phase 2: Produksi cargo from the ARUS tab + Luar/Dalam Negeri split

Decisions (confirmed with user 2026-12-06):
- Commodity volumes come from the **ARUS tab, section "Arus Barang Nonpetikemas (Dermaga Umum)"**: same numbers as the BPR management report (BRG sheet).
- Curah Kering follows BPR/ARUS: everything in **Ton** (2.219.501,41). The Produksi sheet's Curah Kering "M3" row (81.068, Jun–Nov) is **already Ton**: split stone for client Bojonegara, converted from M3, labelled M3 only to mark where it came from (confirmed by the user). Add a note to the Produksi tables.
- Split: **LN (Impor / Ekspor)** and **DN (Bongkar / Muat)** per commodity, Ton and M3 kept separate.
- RKAP / last-year comparison: added to BACKLOG.md, not in this phase.

ARUS codes: `D0[1|2]0[1|2]0[cc]000000`. First digit pair 01 = LN, 02 = DN. Second pair 01 = Impor/Bongkar, 02 = Ekspor/Muat. cc 01 = General Cargo (Ton + M3), 02 = Bag Cargo, 03 = Curah Cair, 04 = Curah Kering (Ton).

Expected live (Jan–Nov): **3.467.270,59 Ton + 512.550 M3** (ARUS) (BPR: 3.467.270,58 Ton + 512.550 M3, the difference is rounding in General Cargo).

- [x] `analyzeProduksi(roots, meta, throughMonth, arusRoots?)`: each commodity's Ton/M3 = sum of its 4 ARUS rows (Impor, Ekspor, Bongkar, Muat). Vessel services stay on the Produksi sheet.
- [x] Fallback: if the ARUS tab fails to load, use the Produksi "Dermaga" rows as now and hide the LN/DN section, so the tab still works.
- [x] Split-stone note: if the Produksi sheet's Curah Kering "M3" row > 0, mark the Curah Kering row with * in both tables and add the Bojonegara note. In the fallback, count that row as Ton.
- [x] New KPI (5 → 6 cards): **"Porsi Luar Negeri"**, % of Ton that is LN, with "Impor x% · Ekspor y%" underneath.
- [x] New card row "Arus Barang per Jenis Pelayaran":
  - Table: rows = commodities (+ General Cargo M3 row + Total), columns = Impor · Ekspor · **LN** · Bongkar · Muat · **DN** · Total (Ton).
  - Donut: LN vs DN share (Ton).
- [x] Insight + status: add one line on the LN/DN split (e.g. "Luar Negeri 58,5% — didominasi Impor Curah Kering").
- [x] `App.tsx`: pass `sheets.ARUS?.roots` into `analyzeProduksi`.
- [x] Tests on fixtures: commodity totals from ARUS = BPR-style totals; LN + DN = total per commodity; fallback when ARUS is missing; unit note shown.
- [ ] (open) Browser check still to do. Verify against live (read-only): totals match BPR; LN/DN per commodity matches BPR rows 30/53/57–61. `npm test`, build, lint. Browser check of both tabs (also still open from Phase 1).

## Review (Phase 2)
- Live Jan–Nov through the real code: **3.467.270,59 Ton + 512.550 M3**. BPR: 3.467.270,58 + 512.550 (BPR keeps unrounded decimals). LN 2.028.224,18 / DN 1.439.046,41 = BPR rows 30/53. Per commodity LN/DN matches BPR. Curah Cair DN = 318.030 (307.359 + 10.671), which also fits the 505.231 total. Porsi LN 58,5%.
- Split stone: 81.068 Ton, note shown on Curah Kering in both tables.
- Tests 38/38, tsc, oxlint, build pass.
- Still open: browser screenshot of the Produksi & Kinerja tabs.

---

# Phase 3: chart UI consistency (done)
- Legends are drawn by the chart components (`ChartLegend`); one bar radius (`BAR_RADIUS`); stacked bars use `borderSkipped: "middle"`; charts have a min height and stretch (`.cw` flex) so cards in a row end level; table-only cards stretch their table; index tooltips (stacked shows a Total); tooltip titles "Mar 2026".
- Bojonegara note moved to Rincian Lengkap (`HierarchyTree` `notes`).
- Checked in headless Chrome: 0 cards with blank space > padding (except Arus "Distribusi", +23px, a list with nothing to stretch), 0 charts without a legend.

# Phase 4: 2025 vs 2026 (option A, done; option B is in BACKLOG)
- `YEAR_SOURCES` (sheet ID per year from .env, gids per year), `useSheetData(source, optional)`, view "2025 vs 2026" (`analyzeYoy`, `YoyTab`), 2025 loaded only when the view is opened.
- Checked: the 2025 file has the same KINERJA/UTILISASI layout; ARUS has the same codes (+1 row); PRODUKSI 403.06 = HEWAN in 2025 → cargo comes from ARUS.
- Live vs BPR: cargo matches exactly for both years (all commodities, LN/DN). Ship traffic: 2 differences, both in November (see BACKLOG).
- Tests 41/41, tsc, oxlint, build pass (bundle 504 kB, just over Vite's warning threshold).

# Phase 5: year switcher + "Perbandingan BPR" (done)
- Toolbar "Tahun" next to "Realisasi s.d." (shown when 2+ years are configured); switching jumps to that year's latest reported month (2025 → Desember).
- `useSheetData` keeps a per-year cache (switching back is instant; Refresh re-downloads) and ignores late responses for a year already switched away from.
- "2025 vs 2026" tab → "Perbandingan BPR": the report year comes from the switcher, plus a "Dibandingkan dengan" dropdown (every other year). The compared period is capped at the last month both years have.
- Export names and footer codes follow the year (LAP2025_…, …_PerbandinganBPR_vs2025).
- Checked in headless Chrome: all 4 tabs in 2025 and 2026, BPR tab both ways, back to 2026 from cache in ~0,2 s, no console errors.
