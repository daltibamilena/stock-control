# A Sale is its own record, and its stock leaves through Stock Exits it owns

A Sale needs things a Stock Exit doesn't have: a Customer, a Sale Price, and several Products on one Sale, edited or deleted as a whole. We decided that a Sale is its own record with Sale Lines, and that each Sale Line takes its units out through Stock Exits with the Exit Reason sold, from Purchases the Reseller chooses (ADR 0001). The Sale owns those Stock Exits: they change only through the Sale, and deleting the Sale deletes them. Sold can no longer be picked for a Stock Exit recorded on its own, so a Sale is the one way to record selling.

## Considered Options

- **A Sale is a Stock Exit with a Sale Price and an optional Customer**: rejected. It adds the least, but one Sale couldn't hold several Products, and a Sale's date and Customer would be repeated on every exit instead of shared.
- **A Sale takes stock out by itself, without Stock Exits**: rejected. On Hand would have to subtract two kinds of record, and the rule that stock leaves from a chosen Purchase, with its locking against overdrawing, would be built and kept correct twice.

## Consequences

- On Hand, the Purchase lock and splitting across Purchases work for Sales unchanged, because a Sale's stock leaves as ordinary Stock Exits.
- A Sale's Stock Exits are read-only on their own; editing a Sale re-checks its stock and saves all of it or none.
- Stock Exits recorded as sold before Sales existed become one-line Sales without a Customer, with the Sale Price missing. They are left out of Profit until a price is filled in.
