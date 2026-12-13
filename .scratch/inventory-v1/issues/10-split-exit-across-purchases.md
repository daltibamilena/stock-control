# 10: Split an exit across Purchases

**What to build:** When one Purchase hasn't got enough units On Hand, the Reseller can spread a single outgoing quantity across several Purchases. The screen helps choose them, and the system records one Stock Exit per Purchase, all or none.

**Blocked by:** 07

**Status:** ready-for-agent

- [ ] The screen lets the Reseller give a quantity for each chosen Purchase and shows the running total.
- [ ] All the Stock Exits are saved in one request and one transaction. If any single exit fails, nothing is saved.
- [ ] Each part follows the rules from ticket 07.
