import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import type { Account } from '../accounts/account.entity.js';
import { AccountsService } from '../accounts/accounts.service.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: Account;
  }
}

/** Loads the signed-in account on each request; a Disabled account ends its session. */
@Injectable()
export class SessionAuth extends SessionCookieProvider<Account> {
  constructor(
    private readonly accounts: AccountsService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  async validate(session: SessionRecord): Promise<Account | null> {
    const account = await this.accounts.findById(session.userId);
    return account && !account.disabled ? account : null;
  }
}
