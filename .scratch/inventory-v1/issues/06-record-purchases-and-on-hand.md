# 06: Record Purchases; see On Hand

**What to build:** A Reseller records Purchases of a Product: a quantity, a date, a Unit Cost and a Suggested Price. The Product list shows each Product's On Hand and current Suggested Price. A Product's page lists its Purchases, each with its own On Hand.

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] The quantity must be a positive whole number. Unit Cost and Suggested Price must be positive amounts in R$, stored as exact decimals.
- [ ] On Hand is calculated, never stored: for a Product, the sum of its Purchases' quantities (Stock Exits arrive in ticket 07).
- [ ] The current Suggested Price is the one from the Purchase with the latest date; if two have the same date, the most recently created wins.
- [ ] A Purchase can't be recorded on another Reseller's Product; it behaves as not found.
- [ ] A Reseller can list all their Purchases, ordered by date.
