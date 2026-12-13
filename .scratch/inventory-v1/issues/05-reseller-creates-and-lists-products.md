# 05: Reseller creates and lists their Products

**What to build:** A Reseller creates Products with a name, an optional Product Code, a Product Type and a Supplier, picked from the active shared lists. They can edit a Product and list their own Products. Another Reseller's Products are invisible to them.

**Blocked by:** 02, 03, 04

**Status:** ready-for-agent

- [ ] Creating a Product requires a name, a Supplier and a Product Type; the Product Code is optional.
- [ ] Two Products of the same Reseller may share a Product Code.
- [ ] Disabled Suppliers and Product Types cannot be picked.
- [ ] Name, Product Code and Product Type can be edited; changing the Supplier is refused.
- [ ] A Reseller lists only their own Products.
- [ ] Reading or editing another Reseller's Product behaves as not found.
- [ ] An Admin cannot create a Product for themselves.
- [ ] Deleting a Supplier or Product Type that a Product uses is refused with a 409 suggesting Disable (ticket 03 relies on the foreign key for this).
