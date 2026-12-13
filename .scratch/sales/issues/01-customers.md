# 01: Customers

**What to build:** A Customers tab where a Reseller keeps a private list of people they sell to: a name (not unique), an optional phone and optional notes. Customers can be created, edited, Disabled and Enabled, and deleted while they have no Sales.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] A Reseller can create a Customer with a name, and optionally a phone and notes; two Customers may share a name.
- [x] A Reseller can edit, Disable and Enable a Customer; Disabled Customers are hidden from the list unless asked for.
- [x] A Customer can be deleted; once Sales exist, deleting one with Sales is refused with a message suggesting Disable.
- [x] Another Reseller's Customers behave as not found.
- [x] An Admin acting for a Reseller can do all of this, and the Customers belong to that Reseller.
- [x] Service tests at the existing seam, plus an HTTP smoke test.
