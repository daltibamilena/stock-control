# 05: Edit and delete a Sale

**What to build:** A Reseller can correct a Sale as a whole: its date, Customer and Sale Prices at any time, and its lines, quantities and Purchases with the stock re-checked. Deleting a Sale removes its Stock Exits and puts the units back On Hand.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] The date, Customer and Sale Prices of a Sale can always be changed.
- [ ] Lines can be added or removed, and quantities and Purchases changed; the stock is re-checked under the Purchase lock and the edit is saved all or nothing.
- [ ] Units freed by the edit count as On Hand when the new quantities are checked.
- [ ] Deleting a Sale deletes its Sale Lines and Stock Exits, and their units are back On Hand.
- [ ] A test runs a Sale edit and a Stock Exit on the same Purchase at once: exactly one wins, and On Hand never goes negative.
- [ ] Edit and Delete are on the Sale's page; Delete asks for confirmation.
