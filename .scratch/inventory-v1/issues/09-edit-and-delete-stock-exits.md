# 09: Edit and delete Stock Exits

**What to build:** A Reseller can correct a Stock Exit or delete it. Deleting one puts its units back On Hand.

**Blocked by:** 07

**Status:** ready-for-agent

- [ ] Quantity, date and Exit Reason can be edited.
- [ ] A new quantity can't exceed what the Purchase has On Hand plus this exit's current quantity. The check is protected against concurrent changes.
- [ ] Deleting a Stock Exit puts its units back On Hand on its Purchase.
