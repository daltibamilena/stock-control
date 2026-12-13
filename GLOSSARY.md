# Stock Control

A private inventory book for people who resell physical products made by other companies. It is not an online store: it tracks what each reseller holds, what they paid, what they may sell it for, and (later) what they sold, to whom, and at what profit.

## Language

### People

**Reseller**:
A person who buys products from Suppliers and sells them on. A Reseller sees only their own Products, Purchases and Stock Exits. One login is one Reseller. All money is in reais (R$).
_Avoid_: User (when meaning the business owner), seller, vendor

**Admin**:
A person who can view and edit every Reseller's data, creates Reseller and Admin accounts, and maintains the Supplier and Product Type lists. An Admin is never a Reseller and holds no stock.
_Avoid_: Superuser, manager

### Inventory

**Supplier**:
A company whose products Resellers buy and resell. There is one shared list of Suppliers, maintained by Admins.
_Avoid_: Brand, manufacturer, vendor

**Product**:
A kind of physical good a Reseller holds and sells, described by a name, a Product Code and a Product Type, from exactly one Supplier that never changes. Each Reseller has their own Products; none are shared.
_Avoid_: Item, article

**Product Code**:
The code the Supplier uses to identify a Product. Optional, and not unique: two Products may share a code.
_Avoid_: SKU, reference, ID

**Product Type**:
A category of Product, such as perfume or makeup, from one shared list maintained by Admins.
_Avoid_: Category, kind, class

**Disabled**:
A Reseller, Product or Supplier withdrawn from use without being deleted; its history is kept. A Disabled Reseller cannot log in; a Disabled Product takes no new Purchases but still allows Stock Exits; a Disabled Supplier takes no new Products. Anything referred to elsewhere can only be Disabled, never deleted.
_Avoid_: Archived, inactive, deleted

**Purchase**:
One acquisition of a Product: a quantity bought on a date at a Unit Cost, with the Suggested Price given at that time.
_Avoid_: Lot, batch, entry, order

**Stock Exit**:
A record that a quantity left the Reseller's inventory on a date, with an Exit Reason. It always comes from one Purchase chosen by the Reseller, and cannot take more than that Purchase has On Hand.
_Avoid_: Withdrawal, removal, adjustment

**Exit Reason**:
Why stock left: sold, personal use or gift, damaged or lost, or returned to Supplier.
_Avoid_: Type, cause

**On Hand**:
The units still held. For a Purchase: its quantity minus its Stock Exits. For a Product: the sum over its Purchases.
_Avoid_: Balance, stock level, available

**Unit Cost**:
What the Reseller paid for one unit of a Product. The same Product can have different Unit Costs over time.
_Avoid_: Price, purchase price

**Suggested Price**:
The price per unit at which the Supplier tells the Reseller the Product can be sold, recorded on each Purchase. A Product's current Suggested Price is the one from its latest Purchase.
_Avoid_: List price, retail price

### Sales (later)

**Sale Price**:
The price per unit a Reseller actually charged in a sale. Can differ from the Suggested Price and from one sale to the next.
_Avoid_: Selling price, price
