# Spec: Sales

Status: ready-for-agent

## Problem Statement

Resellers can record what they buy and what leaves their stock, but selling is only an Exit Reason on a Stock Exit. They can't record who bought, what they charged, or several Products sold together, so they can't follow their sales or later work out their Profit. Stock Exits already recorded as sold carry no price at all.

## Solution

A Sale becomes its own record: a date, an optional Customer, and one or more Sale Lines, each a Product, a quantity and a Sale Price per unit. A Sale's stock leaves through Stock Exits it creates and owns (ADR 0002), from Purchases the Reseller chooses (ADR 0001), so On Hand and every stock rule keep working. Resellers keep a private list of Customers. Old Stock Exits recorded as sold become one-line Sales with the Sale Price missing.

## User Stories

1. As a Reseller, I want to record a Sale with a date, so that I have a record of each time I sold.
2. As a Reseller, I want a Sale to hold several Products, so that one Sale matches what one person bought.
3. As a Reseller, I want each Sale Line to have a quantity and a Sale Price per unit, so that I record what I actually charged.
4. As a Reseller, I want the Sale Price to start as the Product's current Suggested Price, so that the usual case needs no typing.
5. As a Reseller, I want to change the Sale Price before saving, so that I can record a different price than suggested.
6. As a Reseller, I want the Sale Price to be required on new Sales, so that no new Sale is missing a price.
7. As a Reseller, I want a warning when the Sale Price is below the Unit Cost of a chosen Purchase, so that I notice a loss before saving.
8. As a Reseller, I want to still save a Sale at a loss after the warning, so that I can clear old stock on purpose.
9. As a Reseller, I want a Sale Price of zero to be refused, so that gifts are recorded as gifts.
10. As a Reseller, I want to choose the Purchase each Sale Line's units come from, so that the real Unit Cost is kept.
11. As a Reseller, I want one Sale Line to take units from several Purchases, so that I can sell more than one Purchase holds.
12. As a Reseller, I want only Purchases with units On Hand offered for a Sale Line, so that I can't pick an empty one.
13. As a Reseller, I want a Sale refused entirely when any line doesn't fit its Purchases' On Hand, so that a Sale is never half recorded.
14. As a Reseller, I want the same Product to appear only once in a Sale, so that I raise the quantity instead of duplicating lines.
15. As a Reseller, I want On Hand to drop when I record a Sale, so that my stock stays right.
16. As a Reseller, I want a Sale's total (quantity × Sale Price over its lines), so that I know what the Sale brought in.
17. As a Reseller, I want a Sale's total shown as incomplete when a line's price is missing, so that it isn't silently understated.
18. As a Reseller, I want a Sales tab listing my Sales with date, Customer, number of items and total, so that I can follow my sales.
19. As a Reseller, I want to open a Sale and see its lines and the Purchases they came from, so that I can check what was sold.
20. As a Reseller, I want to filter Sales by Customer, so that I see what one person bought.
21. As a Reseller, I want to edit a Sale's date, Customer and Sale Prices at any time, so that I can fix mistakes.
22. As a Reseller, I want to add, remove or change Sale Lines and their quantities and Purchases, so that I can correct what was sold.
23. As a Reseller, I want a Sale edit re-checked against On Hand and saved all or nothing, so that a correction never overdraws a Purchase.
24. As a Reseller, I want to delete a Sale and have its units back On Hand, so that a Sale recorded by mistake disappears completely.
25. As a Reseller, I want a Sale's Stock Exits shown on the Stock Exits tab as part of their Sale, so that all stock leaving is in one place.
26. As a Reseller, I want a Sale's Stock Exits read-only on the Stock Exits tab, so that a Sale is changed in one place only.
27. As a Reseller, I want "sold" no longer offered when recording a Stock Exit on its own, so that a Sale is the one way to record selling.
28. As a Reseller, I want my old Stock Exits recorded as sold turned into Sales, so that my selling history is in one place.
29. As a Reseller, I want those old Sales marked "price missing", so that I know which ones to complete.
30. As a Reseller, I want to fill in a missing Sale Price by editing the Sale, so that my records become complete.
31. As a Reseller, I want a private list of Customers, so that I can record who bought.
32. As a Reseller, I want a Customer to have a name, an optional phone and optional notes, so that I can tell people apart and remember details.
33. As a Reseller, I want two Customers to be allowed the same name, so that two people called Ana can both be recorded.
34. As a Reseller, I want to edit a Customer, so that I can fix or complete their details.
35. As a Reseller, I want to Disable a Customer, so that they stop being offered for new Sales without losing their history.
36. As a Reseller, I want to Enable a Disabled Customer, so that I can sell to them again.
37. As a Reseller, I want to delete a Customer with no Sales, so that a mistake can be removed.
38. As a Reseller, I want deleting a Customer with Sales refused with a suggestion to Disable, so that no Sale loses its Customer.
39. As a Reseller, I want a Sale's Customer to be optional, so that quick sales need no name.
40. As a Reseller, I want to create a Customer by name while recording a Sale, so that a new buyer doesn't make me leave the Sale.
41. As a Reseller, I want only active Customers offered when recording a Sale, so that Disabled ones stay out of the way.
42. As a Reseller, I want my Sales and Customers invisible to other Resellers, so that my business stays private.
43. As an Admin, I want to act for a Reseller to record, edit and delete their Sales, so that I can help them.
44. As an Admin, I want to act for a Reseller to manage their Customers, so that I can keep their records tidy.
45. As an Admin, I want everything I record for a Reseller to belong to them, so that an Admin never owns Sales or Customers.

## Implementation Decisions

- New backend modules under inventory, following the per-concept layout: a Sales module and a Customers module, each with entity, service, controller and module. Customers are owned per Reseller like Products, scoped through the existing owner check, so an Admin acting for a Reseller works with no new rules.
- A Sale owns its Stock Exits (ADR 0002). Stock Exits gain an optional reference to their Sale and to the Sale Line they belong to. A Stock Exit with a Sale can't be edited or deleted through the Stock Exit operations (refused with a message pointing to the Sale). Creating a standalone Stock Exit with the reason sold is refused.
- A Sale Line holds the Product, its Sale Price (money, nullable only for migrated Sales) and its Stock Exits; its quantity is the sum of its Stock Exits. One line per Product per Sale, enforced by the database.
- Recording and editing a Sale reuse the stock rules in the shared inventory core: lock every Purchase involved in one fixed order, check On Hand, then write the Sale, its lines and its Stock Exits in one transaction. Editing replaces the Sale's Stock Exits within the same transaction, so freed units count before new ones are checked.
- Deleting a Sale deletes its lines and Stock Exits in one transaction. Deleting a Customer still referenced by a Sale is a foreign-key refusal returned as 409 suggesting Disable, as with Suppliers.
- Sale Price is a positive money value (decimal string in the API, numeric(12,2) in the database). The below-cost warning is a UI confirmation; the API accepts it.
- Customers: name required (not unique), phone and notes optional, Disabled state like Products. Listing hides Disabled ones unless asked.
- Migration: each existing Stock Exit with reason sold becomes a Sale on its date with no Customer and one Sale Line for its Product with no Sale Price, owning that exit.
- API: routes for Customers (list, create, update, disable, enable, delete) and Sales (list with Customer filter, get, record, update, delete). Stock Exit responses include the Sale they belong to, if any.
- Frontend: Sales and Customers tabs in the inventory area, each feature in its own folder with its own api file. The Sale form takes lines (Product, quantity per Purchase, Sale Price prefilled) and an optional Customer with quick create by name.

## Testing Decisions

- Good tests check behaviour a Reseller can observe: On Hand, what a list returns, refusals and their messages. Not table layouts or internal calls.
- Main seam: module services called with an explicit actor against the real Postgres test database, as in every existing inventory spec (test app, database reset and seed fixtures).
- Sales: record, multi-line, split across Purchases, all-or-nothing refusal, duplicate Product refusal, edit re-check, delete restoring On Hand, read-only Sale exits, "sold" refused for standalone exits, privacy between Resellers, Admin acting for a Reseller, and a race between a Sale edit and a Stock Exit on the same Purchase.
- Customers: CRUD, Disable/Enable, delete refusal when in use, privacy, Admin acting for a Reseller.
- Migration: seed Stock Exits with reason sold, run the migration, read them back as Sales with the price missing and On Hand unchanged.
- A thin HTTP smoke test per route group for routing, validation and status codes, like the existing products e2e test.
- No frontend tests; screens are checked by hand in the browser.

## Out of Scope

- A Profit screen or report (Profit is defined in the glossary for later).
- Discounts, shipping, fees and taxes.
- Payments, instalments and amounts owed.
- Returns from Customers.

## Further Notes

- ADR 0001 (the Reseller chooses the Purchase) and ADR 0002 (a Sale is its own record owning its Stock Exits) apply throughout.
- Glossary terms: Sale, Sale Line, Sale Price, Customer, Profit.
