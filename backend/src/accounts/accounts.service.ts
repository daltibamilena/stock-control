import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { PasswordHasher } from '@nestjs/authentication';
import { DataSource } from 'typeorm';
import { AccountEntity, toAccount, type Account } from './account.entity.js';

export interface NewAccount {
  email: string;
  name: string;
  password: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

@Injectable()
export class AccountsService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  /**
   * Creates the first Admin at install time. Does nothing, and resolves
   * `null`, when any Admin already exists.
   */
  async createFirstAdmin(input: NewAccount): Promise<Account | null> {
    const passwordHash = await this.passwordHasher.hash(input.password);
    return this.db.transaction(async (tx) => {
      // Serialise concurrent bootstraps so only one can create the Admin.
      await tx.query(`SELECT pg_advisory_xact_lock(hashtext('bootstrap-first-admin'))`);
      const repo = tx.getRepository(AccountEntity);
      if (await repo.existsBy({ role: 'admin' })) return null;
      const saved = await repo.save(
        repo.create({
          email: normalizeEmail(input.email),
          name: input.name.trim(),
          passwordHash,
          role: 'admin',
          disabledAt: null,
        }),
      );
      return toAccount(saved);
    });
  }

  async findById(id: string): Promise<Account | null> {
    const found = await this.db.getRepository(AccountEntity).findOneBy({ id });
    return found ? toAccount(found) : null;
  }

  /** The account for a sign-in, or `null` for a wrong email or password. */
  async verifyCredentials(email: string, password: string): Promise<Account | null> {
    const found = await this.db
      .getRepository(AccountEntity)
      .findOneBy({ email: normalizeEmail(email) });
    // Always verify, even with no account, so timing doesn't reveal which emails exist.
    const valid = await this.passwordHasher.verify(password, found?.passwordHash);
    return valid && found ? toAccount(found) : null;
  }
}
