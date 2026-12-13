import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { PasswordHasher, SessionService } from '@nestjs/authentication';
import { DataSource, QueryFailedError } from 'typeorm';
import { requirePermission } from '../access/access.js';
import { AccountEntity, toAccount, type Account, type Role } from './account.entity.js';

export interface NewAccount {
  email: string;
  name: string;
  password: string;
}

export interface AccountChanges {
  email?: string;
  name?: string;
  password?: string;
}

const UNIQUE_VIOLATION = '23505';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

@Injectable()
export class AccountsService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly passwordHasher: PasswordHasher,
    private readonly sessions: SessionService,
  ) {}

  private get repo() {
    return this.db.getRepository(AccountEntity);
  }

  /** Creates a Reseller or Admin account. Admins only. */
  async createAccount(actor: Account, input: NewAccount & { role: Role }): Promise<Account> {
    requirePermission(actor, 'accounts.manage');
    const passwordHash = await this.passwordHasher.hash(input.password);
    const saved = await this.saveUnique(
      this.repo.create({
        email: normalizeEmail(input.email),
        name: input.name.trim(),
        passwordHash,
        role: input.role,
        disabledAt: null,
      }),
    );
    return toAccount(saved);
  }

  /** Every account, Admins first, then by name. Admins only. */
  async listAccounts(actor: Account): Promise<Account[]> {
    requirePermission(actor, 'accounts.manage');
    const rows = await this.repo.find({ order: { role: 'ASC', name: 'ASC' } });
    return rows.map(toAccount);
  }

  /** Changes an account's name and login details. Admins only. */
  async updateAccount(actor: Account, id: string, changes: AccountChanges): Promise<Account> {
    requirePermission(actor, 'accounts.manage');
    const row = await this.findEntity(id);
    if (changes.email !== undefined) row.email = normalizeEmail(changes.email);
    if (changes.name !== undefined) row.name = changes.name.trim();
    const passwordChanged = changes.password !== undefined;
    if (passwordChanged) row.passwordHash = await this.passwordHasher.hash(changes.password!);
    const saved = await this.saveUnique(row);
    // A new password signs the account out everywhere, except the Admin's own browser.
    if (passwordChanged && id !== actor.id) await this.sessions.revokeAll(id);
    return toAccount(saved);
  }

  /**
   * Disables a Reseller: they can no longer sign in, and their open sessions
   * end at once. Their data is kept. Admins only; Admins can't be Disabled.
   */
  async disableReseller(actor: Account, id: string): Promise<Account> {
    requirePermission(actor, 'accounts.manage');
    const row = await this.findEntity(id);
    if (row.role !== 'reseller') throw new BadRequestException('Only Resellers can be Disabled');
    row.disabledAt ??= new Date();
    const saved = await this.repo.save(row);
    await this.sessions.revokeAll(id);
    return toAccount(saved);
  }

  /** Re-enables a Disabled Reseller. Admins only. */
  async enableReseller(actor: Account, id: string): Promise<Account> {
    requirePermission(actor, 'accounts.manage');
    const row = await this.findEntity(id);
    if (row.role !== 'reseller') throw new BadRequestException('Only Resellers can be Disabled');
    row.disabledAt = null;
    return toAccount(await this.repo.save(row));
  }

  private async findEntity(id: string): Promise<AccountEntity> {
    const row = await this.repo.findOneBy({ id });
    if (!row) throw new NotFoundException('Account not found');
    return row;
  }

  private async saveUnique(row: AccountEntity): Promise<AccountEntity> {
    try {
      return await this.repo.save(row);
    } catch (err) {
      if (err instanceof QueryFailedError && (err.driverError as { code?: string }).code === UNIQUE_VIOLATION) {
        throw new ConflictException('An account with this email already exists');
      }
      throw err;
    }
  }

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
