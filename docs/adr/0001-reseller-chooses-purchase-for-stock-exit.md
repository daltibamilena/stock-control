# The Reseller chooses which Purchase each Stock Exit comes from

The same Product can be bought several times at different Unit Costs, so every Stock Exit has to come from some Purchase. We decided that the Reseller picks that Purchase for each Stock Exit. The system does not choose automatically. Resellers know which physical units they are handing over, and the profit on a future Sale should use the real Unit Cost of those units. When the units needed are more than one Purchase has On Hand, the exit is split into one Stock Exit per Purchase.

## Considered Options

- **Oldest stock first (FIFO), chosen automatically**: rejected. It is less work for the Reseller, but it assumes stock leaves in the order it arrived, which Resellers say does not match how they sell.
- **Average cost across Purchases**: rejected. It blurs the Unit Cost of each Purchase, which Resellers want to see.

## Consequences

- Profit on a Sale (when Sales are added) is the Sale Price minus the Unit Cost of the chosen Purchase.
- On Hand is tracked per Purchase, not only per Product.
