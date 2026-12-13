# Spec: Inventory v1

Status: ready-for-agent

## Problem Statement

Resellers buy physical products from Suppliers and sell them on. They have no reliable record of what they hold, how much they paid for each lot, or what the Supplier suggests they sell it for. The same Product is bought several times at different Unit Costs, so a single "quantity" number on a notebook or spreadsheet loses the information they need. Several Resellers will use the system, and each must see only their own stock. An Admin needs to oversee everyone and manage the shared lists.

## Solution

A web application where an Admin creates accounts and maintains the shared Supplier and Product Type lists. Each Reseller logs in and keeps a private inventory:

- They register their Products: name, optional Product Code, Product Type and Supplier.
- Every time they buy, they record a Purchase: quantity, date, Unit Cost and the Suggested Price at that time.
- Whenever goods leave, they record a Stock Exit with an Exit Reason, taken from a Purchase they choose.

At any moment they can see what is On Hand, per Product and per Purchase, with the prices paid and the current Suggested Price. Nothing that other records refer to is ever deleted; it is Disabled instead.

## User Stories

### Accounts and access

1. As an Admin, I want to log in with my credentials, so that I can manage the system.
2. As a Reseller, I want to log in with my credentials, so that I can see and manage my inventory.
3. As a Reseller, I want to log out, so that nobody else using my device sees my data.
4. As an Admin, I want to create a Reseller account, so that a new Reseller can start using the system.
5. As an Admin, I want to create another Admin account, so that administration can be shared.
6. As an Admin, I want to list all Resellers and Admins, so that I know who has access.
7. As an Admin, I want to edit a Reseller's name and login details, so that accounts stay correct.
8. As an Admin, I want to Disable a Reseller, so that someone who stopped reselling can no longer log in while their data is kept.
9. As an Admin, I want to re-enable a Disabled Reseller, so that a returning Reseller gets their history back.
10. As a Disabled Reseller, I want to be refused at login, so that access really ends when an Admin disables me.
11. As a person, I want there to be no public sign-up, so that only people an Admin chose can get in.
12. As the person installing the system, I want the first Admin to be created during setup, so that someone can create the remaining accounts.

### Isolation

13. As a Reseller, I want to see only my own Products, Purchases and Stock Exits, so that my business stays private.
14. As a Reseller, I want any attempt to open another Reseller's record to fail as if it did not exist, so that nobody can find other people's data by guessing.
15. As an Admin, I want to view any Reseller's Products, Purchases, Stock Exits and On Hand, so that I can oversee everyone.
16. As an Admin, I want to edit any Reseller's Products, Purchases and Stock Exits, so that I can fix mistakes for them.
17. As an Admin, I want to filter what I see by Reseller, so that I can focus on one Reseller at a time.
18. As an Admin, I want to be unable to hold stock myself, because an Admin is never a Reseller.

### Suppliers

19. As an Admin, I want to register a Supplier, so that Resellers can attach Products to it.
20. As an Admin, I want to rename a Supplier, so that typos are fixed for everyone.
21. As an Admin, I want to Disable a Supplier, so that no new Products use it while existing Products keep their history.
22. As an Admin, I want to delete a Supplier that no Product uses, so that mistakes don't clutter the list.
23. As an Admin, I want deleting a Supplier that some Product uses to be refused, so that history is never broken.
24. As a Reseller, I want to pick a Supplier from the shared list when creating a Product, so that the same company isn't typed five different ways.
25. As a Reseller, I want Disabled Suppliers hidden when creating a Product, so that I only choose active ones.

### Product Types

26. As an Admin, I want to register a Product Type, so that Resellers can categorise their Products.
27. As an Admin, I want to rename a Product Type, so that the list stays tidy.
28. As an Admin, I want to Disable or delete an unused Product Type, with deletion refused when it is in use, so that the list stays clean without breaking history.
29. As a Reseller, I want to pick a Product Type from the shared list, so that categories stay consistent.

### Products

30. As a Reseller, I want to create a Product with a name, a Supplier, a Product Type and an optional Product Code, so that I can start recording stock for it.
31. As a Reseller, I want two of my Products to be allowed to share a Product Code, so that I am not blocked when Supplier codes repeat.
32. As a Reseller, I want to edit a Product's name, Product Code and Product Type, so that I can correct details.
33. As a Reseller, I want a Product's Supplier to be fixed after creation, so that its history always refers to the right company.
34. As a Reseller, I want to list my Products with their On Hand and current Suggested Price, so that I see my stock at a glance.
35. As a Reseller, I want to search and filter my Products by name, Product Code, Supplier and Product Type, so that I find things quickly.
36. As a Reseller, I want to see a Product's Purchases with their On Hand, Unit Cost and Suggested Price, so that I understand what I hold and at what cost.
37. As a Reseller, I want to Disable a Product, so that I stop buying it while I can still sell what is left.
38. As a Reseller, I want to re-enable a Disabled Product, so that I can stock it again.
39. As a Reseller, I want to delete a Product that has no Purchases, so that I can remove mistakes.
40. As a Reseller, I want deleting a Product that has Purchases to be refused, with a suggestion to Disable it, so that history is never lost.
41. As a Reseller, I want to choose whether my list shows or hides Disabled Products, so that the list stays focused.

### Purchases

42. As a Reseller, I want to record a Purchase of a Product with quantity, date, Unit Cost and Suggested Price, so that my stock and costs are captured.
43. As a Reseller, I want recording a Purchase on a Disabled Product to be refused, so that Disabled really means no new stock.
44. As a Reseller, I want the quantity to be a positive whole number and the prices to be positive amounts in R$, so that bad data is rejected.
45. As a Reseller, I want a Product's current Suggested Price to be the one from its latest Purchase, so that I see the newest guidance.
46. As a Reseller, I want to edit a Purchase's date, Unit Cost and Suggested Price at any time, so that I can fix typos.
47. As a Reseller, I want to edit a Purchase's quantity, but not below what has already left in Stock Exits, so that On Hand never goes negative.
48. As a Reseller, I want to delete a Purchase that has no Stock Exits, so that I can remove one recorded by mistake.
49. As a Reseller, I want deleting a Purchase that has Stock Exits to be refused, so that the exits keep their source.
50. As a Reseller, I want to list my Purchases across Products, ordered by date, so that I can review what I bought.

### Stock Exits

51. As a Reseller, I want to record a Stock Exit with a quantity, date and Exit Reason (sold; personal use or gift; damaged or lost; returned to Supplier), taken from a Purchase I choose, so that my stock reflects what left (see ADR 0001).
52. As a Reseller, I want to see only Purchases with units On Hand when choosing where a Stock Exit comes from, so that I can't choose stock I don't have.
53. As a Reseller, I want a Stock Exit larger than the chosen Purchase's On Hand to be refused, so that stock never goes negative.
54. As a Reseller, I want help splitting an exit across several Purchases when one isn't enough, which records one Stock Exit per Purchase, so that large exits are easy.
55. As a Reseller, I want to record Stock Exits on a Disabled Product, so that I can sell off what is left.
56. As a Reseller, I want to edit a Stock Exit's quantity, date and Exit Reason, without going over the Purchase's On Hand, so that I can fix mistakes.
57. As a Reseller, I want to delete a Stock Exit, which puts its units back On Hand, so that a mistaken exit is fully undone.
58. As a Reseller, I want to list my Stock Exits, filterable by Product, Exit Reason and date, so that I can review where stock went.

### Overview

59. As a Reseller, I want a stock overview showing, for each Product, On Hand, the total Unit Cost of what I hold, and the current Suggested Price, so that I know what my stock is worth to me.
60. As an Admin, I want the same overview for any Reseller, so that I can support them.

## Implementation Decisions

- **Stack**: NestJS backend, React frontend, PostgreSQL database. The backend exposes a JSON HTTP API that the React app calls.
- **Modules**:
  - *Auth*: login and logout. It issues a session or token that identifies the **actor**, a Reseller or an Admin. Passwords are stored hashed. Disabled Resellers are refused at login, and their existing sessions are rejected.
  - *Accounts*: the Admin-only operations for creating, listing, editing, Disabling and re-enabling Reseller and Admin accounts. A first-Admin bootstrap command runs at install time.
  - *Catalog*: the Admin-maintained shared lists, Suppliers and Product Types, with create, rename, Disable and delete-if-unused.
  - *Inventory*: Products, Purchases, Stock Exits, and the On Hand and overview queries. This module holds every stock rule.
- **Actor passed explicitly**: every Inventory operation takes the acting user. A Reseller's operations are always scoped to their own records. An out-of-scope record behaves as *not found*, never as *forbidden*, so its existence isn't revealed. An Admin can act on any Reseller's records but can never own any. Role checks live in the modules, not only in HTTP guards, so the rules hold at the test seam.
- **Roles**: two fixed roles for version 1, Admin and Reseller. A login has exactly one role. Configurable roles come later, so role checks go through one place.
- **Schema (conceptual)**:
  - an account with its role and Disabled flag
  - a Supplier and a Product Type, each with a Disabled flag
  - a Product: owner Reseller; Supplier, which can't be changed after creation; Product Type; name; optional, non-unique Product Code; Disabled flag
  - a Purchase: Product, quantity, date, Unit Cost, Suggested Price
  - a Stock Exit: Purchase, quantity, date, Exit Reason
- **References**: everything uses foreign keys with no cascading deletes. Delete is allowed only when nothing refers to the record; otherwise the operation fails with a clear error suggesting Disable.
- **On Hand is derived, not stored**: for a Purchase, its quantity minus the sum of its Stock Exits; for a Product, the sum over its Purchases. Recording or editing a Stock Exit, and editing a Purchase's quantity, run in a transaction that locks the Purchase row, so concurrent exits can't overdraw it.
- **Money**: all amounts are R$, stored as exact decimals, never floats. Quantities are positive integers.
- **Current Suggested Price**: taken from the Purchase with the latest date, with the most recent creation breaking ties.
- **Choosing the Purchase (ADR 0001)**: the API takes an explicit Purchase per Stock Exit. The "split across Purchases" help is a client-side convenience that submits several Stock Exits in one request, and they are recorded atomically: all or none.
- **Exit Reason**: a fixed set of values: sold, personal use or gift, damaged or lost, returned to Supplier.

## Testing Decisions

- **One seam**: the backend's module operations (Accounts, Catalog, Inventory), called with an explicit actor, against a real PostgreSQL test database. Each test sets up its own data. The HTTP layer and React app stay thin and get at most a few smoke tests.
- **Good tests check external behaviour only**: given an actor and some records, an operation succeeds with a given result or fails with a given error. They never assert on private helpers, SQL or internal structure.
- **Must be covered**:
  - On Hand arithmetic across several Purchases and Stock Exits.
  - Every refusal: an exit over a Purchase's On Hand; a Purchase quantity edited below what has left; a Purchase on a Disabled Product; deleting something that is referred to; changing a Product's Supplier; a Disabled Reseller logging in.
  - Reseller isolation: every Inventory operation, run as Reseller A against Reseller B's records, behaves as not found.
  - Admin reach: an Admin can view and edit every Reseller's records, but can't own Products.
  - The current Suggested Price comes from the latest Purchase.
  - A split exit is all-or-nothing.
  - Concurrent Stock Exits on one Purchase can't overdraw it.
- **Prior art**: none. The repo is new. These tests set the pattern.

## Out of Scope

- Sales, Customers, Sale Price, and profit reporting. "Sold" is only an Exit Reason for now.
- Configurable roles or permissions beyond Admin and Reseller.
- Shared inventories or helpers working on a Reseller's behalf.
- Public sign-up, password reset by email, and multi-factor login.
- Currencies other than R$.
- Product photos, Variants, batches with expiry dates, and stock alerts or reorder points.
- An online store or anything customer-facing.

## Further Notes

- Vocabulary follows `GLOSSARY.md`. Use its terms in code, API and UI, and avoid the listed synonyms.
- ADR 0001 records why the Reseller chooses the Purchase for each Stock Exit instead of FIFO. Profit on future Sales relies on it.
