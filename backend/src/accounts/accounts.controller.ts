import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import { ROLES, type Account } from './account.entity.js';
import { AccountsService } from './accounts.service.js';

const Password = z.string().min(12, 'Password must be at least 12 characters').max(1024);

const CreateBody = z.object({
  email: z.email(),
  name: z.string().trim().min(1),
  password: Password,
  role: z.enum(ROLES),
});

const UpdateBody = z.object({
  email: z.email().optional(),
  name: z.string().trim().min(1).optional(),
  password: Password.optional(),
});

@Controller('accounts')
export class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  @Get()
  list(@CurrentUser() actor: Account): Promise<Account[]> {
    return this.accounts.listAccounts(actor);
  }

  @Post()
  create(
    @CurrentUser() actor: Account,
    @Body({ schema: CreateBody }) body: z.infer<typeof CreateBody>,
  ): Promise<Account> {
    return this.accounts.createAccount(actor, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() actor: Account,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: UpdateBody }) body: z.infer<typeof UpdateBody>,
  ): Promise<Account> {
    return this.accounts.updateAccount(actor, id, body);
  }

  @Post(':id/disable')
  disable(@CurrentUser() actor: Account, @Param('id', ParseUUIDPipe) id: string): Promise<Account> {
    return this.accounts.disableReseller(actor, id);
  }

  @Post(':id/enable')
  enable(@CurrentUser() actor: Account, @Param('id', ParseUUIDPipe) id: string): Promise<Account> {
    return this.accounts.enableReseller(actor, id);
  }
}
