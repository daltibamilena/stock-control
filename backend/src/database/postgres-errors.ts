import { QueryFailedError } from 'typeorm';

export const UNIQUE_VIOLATION = '23505';
export const FOREIGN_KEY_VIOLATION = '23503';

/** Whether `err` is a Postgres error with the given SQLSTATE code. */
export function isPostgresError(err: unknown, code: string): boolean {
  return err instanceof QueryFailedError && (err.driverError as { code?: string }).code === code;
}
