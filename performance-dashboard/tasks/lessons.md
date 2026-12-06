# Lessons

## 2026-12-06: Ask what a unit label means before declaring a source wrong
- **What happened:** BPR's Curah Kering total equalled Produksi "Ton + M3". First I recommended following BPR without checking the units. Then I swung the other way and called BPR a unit bug. Both times I reasoned only from the sheets' structure.
- **Actual answer (from the user):** the Curah Kering "M3" row in the Produksi sheet is **already Ton**. It's Bojonegara's split stone, converted from M3, and the "M3" label only marks where it came from. BPR/ARUS are correct.
- **Rule:** a unit label in these sheets can be a bookkeeping marker. When two sources disagree on units, lay out the evidence and **ask the user / data owner** what the row means before calling either side wrong.
- **Rule:** never add Ton and M3 together unless the user confirms the row is really Ton. Converting needs a factor from the data owner. Don't invent one.
- **Rule:** when a summary report (BPR) disagrees with a detailed sheet, find which sheet feeds the summary (here: the ARUS tab) and compare against that.

## 2026-12-07: Never read the whole `import.meta.env`
- **Mistake:** `const env = import.meta.env` in `sheetUrls.ts` made Vite inline every `VITE_` variable into the bundle, so an unused Google API key went out on the public production site.
- **Rule:** read each variable as `import.meta.env.VITE_X` directly. `src/lib/envSafety.test.ts` enforces this.
- **Rule:** after changing anything env-related, build and grep `dist/` for secret values (compare in the shell, never print them).
- **Rule:** `VITE_` means public. Secrets go to server-side code only (e.g. a Vercel function using a variable without the `VITE_` prefix).
