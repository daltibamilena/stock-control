# 08: Edit and delete Purchases

**What to build:** A Reseller can correct a Purchase, or delete one that was recorded by mistake. History stays consistent: On Hand never goes negative.

**Blocked by:** 07

**Status:** done

- [x] Date, Unit Cost and Suggested Price can always be edited.
- [x] The quantity can be edited, but not below what has already left in Stock Exits.
- [x] A Purchase with no Stock Exits can be deleted. Deleting one that has Stock Exits is refused.
- [x] After an edit or delete, the current Suggested Price is recalculated.
