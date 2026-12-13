# 02: Record a one-line Sale

**What to build:** The thinnest complete path for selling. A Reseller records a Sale with a date and one Sale Line: a Product, a quantity and a Sale Price, taken from one Purchase they choose. The stock leaves as a Stock Exit with the reason sold that belongs to the Sale (ADR 0002). A Sales tab lists Sales, and each Sale has its own page.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Recording a Sale creates the Sale, its Sale Line and one Stock Exit with the reason sold, and On Hand drops.
- [x] The Sale Price is required and greater than zero; the form prefills it with the Product's current Suggested Price.
- [x] The form warns when the Sale Price is below the chosen Purchase's Unit Cost, and saves after confirmation.
- [x] A Sale that doesn't fit the Purchase's On Hand is refused and nothing is recorded.
- [x] A Sale's Stock Exit shows on the Stock Exits tab as part of its Sale and can't be edited or deleted there.
- [x] Recording a standalone Stock Exit with the reason sold is refused, and the Stock Exit form no longer offers it.
- [x] The Sales tab lists Sales with date, number of items and total; a Sale's page shows its line and the Purchase it came from.
- [x] Another Reseller's Sales behave as not found; an Admin acting for a Reseller can record Sales for them.
- [x] Service tests at the existing seam, plus an HTTP smoke test.
