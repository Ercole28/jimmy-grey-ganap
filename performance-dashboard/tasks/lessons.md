# Lessons

## 2026-12-06: Ask what a unit label means before declaring a source wrong
- **What happened:** BPR's Curah Kering total equalled Produksi "Ton + M3". First I recommended following BPR without checking the units. Then I swung the other way and called BPR a unit bug. Both times I reasoned only from the sheets' structure.
- **Actual answer (from the user):** the Curah Kering "M3" row in the Produksi sheet is **already Ton**. It's Bojonegara's split stone, converted from M3, and the "M3" label only marks where it came from. BPR/ARUS are correct.
- **Rule:** a unit label in these sheets can be a bookkeeping marker. When two sources disagree on units, lay out the evidence and **ask the user / data owner** what the row means before calling either side wrong.
- **Rule:** never add Ton and M3 together unless the user confirms the row is really Ton. Converting needs a factor from the data owner. Don't invent one.
- **Rule:** when a summary report (BPR) disagrees with a detailed sheet, find which sheet feeds the summary (here: the ARUS tab) and compare against that.
