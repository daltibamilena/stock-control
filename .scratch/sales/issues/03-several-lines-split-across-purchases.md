# 03: Several lines, split across Purchases

**What to build:** A Sale can hold several Products, one Sale Line each, and each line's quantity can come from several Purchases at one Sale Price per unit. The whole Sale is saved or nothing is.

**Blocked by:** 02

**Status:** done

- [x] A Sale can have several Sale Lines; the same Product can't appear twice in one Sale.
- [x] A Sale Line can take units from several Purchases, creating one Stock Exit per Purchase, all at the line's Sale Price.
- [x] If any part of any line doesn't fit its Purchase's On Hand, nothing is recorded.
- [x] Purchases are locked in a fixed order, so overlapping Sales and Stock Exits can't deadlock or overdraw.
- [x] A Sale's total is quantity × Sale Price over its lines, shown in the list and on the Sale's page.
- [x] The Sale form lets the Reseller add lines and enter a quantity per Purchase, with a running total.
