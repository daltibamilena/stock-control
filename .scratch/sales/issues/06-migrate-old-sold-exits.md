# 06: Migrate old "Sold" Stock Exits into Sales

**What to build:** Every Stock Exit recorded with the reason sold before Sales existed becomes a one-line Sale on its date, with no Customer and the Sale Price missing. The Reseller completes the price through the Sale's edit.

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] A migration turns each standalone Stock Exit with the reason sold into a Sale with one Sale Line owning that exit, with no Customer and no Sale Price.
- [ ] On Hand is unchanged by the migration.
- [ ] Sales with a missing price show "price missing", and their total shows as incomplete.
- [ ] Filling in the Sale Price through the Sale's edit completes it.
- [ ] A test seeds exits with the reason sold, runs the migration and reads them back as Sales.
