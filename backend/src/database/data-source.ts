import type { DataSourceOptions } from 'typeorm';
import { AccountEntity } from '../accounts/account.entity.js';
import { SessionEntity } from '../auth/session.entity.js';
import { Initial1765650000000 } from './migrations/1765650000000-initial.js';

export const entities = [AccountEntity, SessionEntity];
export const migrations = [Initial1765650000000];

export function dataSourceOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities,
    migrations,
    migrationsRun: false,
    synchronize: false,
  };
}
