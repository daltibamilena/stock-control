import { z } from 'zod';

/**
 * Money is R$, exact to the cent: `numeric(12,2)` in Postgres and a decimal
 * string such as "89.90" everywhere else. Never a JavaScript number.
 */
export type Money = string;

/** A positive amount with at most two decimal places, e.g. "89.9" or "89.90". */
export const PositiveMoney = z
  .string()
  .trim()
  .regex(/^\d{1,10}(\.\d{1,2})?$/, 'Must be an amount in R$ like 89.90')
  .refine((v) => /[1-9]/.test(v), 'Must be more than zero');

export const MONEY_COLUMN = { type: 'numeric', precision: 12, scale: 2 } as const;
