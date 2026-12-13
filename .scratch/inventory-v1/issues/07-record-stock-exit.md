# 07: Record a Stock Exit from a chosen Purchase

**What to build:** A Reseller records a Stock Exit: a quantity, a date and an Exit Reason, taken from a Purchase they choose (see ADR 0001). On Hand goes down accordingly. They can list their Stock Exits and filter them.

**Blocked by:** 06

**Status:** done

- [x] The Exit Reason is one of: sold, personal use or gift, damaged or lost, returned to Supplier.
- [x] The Purchase picker offers only Purchases with units On Hand.
- [x] An exit larger than the chosen Purchase's On Hand is refused.
- [x] On Hand per Purchase is its quantity minus its Stock Exits; per Product it is the sum over its Purchases.
- [x] Two Stock Exits recorded at the same moment can't together overdraw a Purchase (the Purchase row is locked); there's a test for this.
- [x] Stock Exits can be listed and filtered by Product, Exit Reason and date.
- [x] Another Reseller's Purchases and Stock Exits behave as not found.
