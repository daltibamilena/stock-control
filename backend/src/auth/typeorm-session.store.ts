import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  AuthenticationStorage,
  type MfaState,
  type SessionRecord,
  type SessionStore,
} from '@nestjs/authentication';
import { DataSource, LessThan } from 'typeorm';
import { SessionEntity } from './session.entity.js';

/** Keeps sign-in sessions in Postgres. Checked by the package's store contract tests. */
@Injectable()
export class TypeOrmSessionStore implements SessionStore {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  private get repo() {
    return this.db.getRepository(SessionEntity);
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const row = await this.repo.findOneBy({ id });
    return row ? toRecord(row) : undefined;
  }

  async createSession(record: SessionRecord): Promise<void> {
    // "Now" is the session service's clock (the new session's creation), never the database's.
    await this.repo.delete({ expiresAt: LessThan(record.createdAt) });
    await this.repo.insert({
      id: record.id,
      accountId: record.userId,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      lastActiveAt: record.lastActiveAt,
      // jsonb columns: TypeORM's insert typing can't express arbitrary JSON.
      mfa: (record.mfa ?? null) as never,
      metadata: (record.metadata ?? null) as never,
    });
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .update()
      .set({ lastActiveAt })
      .where('id = :id AND last_active_at < :lastActiveAt', { id, lastActiveAt })
      .execute();
  }

  async deleteSession(id: string): Promise<boolean> {
    const result = await this.repo.delete({ id });
    return (result.affected ?? 0) > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.repo.findBy({ accountId: userId });
    return rows.map(toRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.repo.delete({ accountId: userId });
  }
}

function toRecord(row: SessionEntity): SessionRecord {
  const record: SessionRecord = {
    id: row.id,
    userId: row.accountId,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    lastActiveAt: row.lastActiveAt,
  };
  if (row.mfa != null) record.mfa = row.mfa as MfaState;
  if (row.metadata != null) record.metadata = row.metadata;
  return record;
}
