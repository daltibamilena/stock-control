import { Body, Controller, Get, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { CurrentUser, Public, SignInService } from '@nestjs/authentication';
import { z } from 'zod';
import type { Account } from '../accounts/account.entity.js';
import { AccountsService } from '../accounts/accounts.service.js';

const LoginBody = z.object({
  email: z.string().min(1),
  password: z.string().min(1),
});

@Controller('auth')
export class AuthController {
  constructor(
    private readonly accounts: AccountsService,
    private readonly signIn: SignInService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body({ schema: LoginBody }) body: z.infer<typeof LoginBody>): Promise<Account> {
    const account = await this.accounts.verifyCredentials(body.email, body.password);
    if (!account || account.disabled) {
      throw new UnauthorizedException('Wrong email or password');
    }
    await this.signIn.signIn(account.id, { method: 'password' });
    return account;
  }

  @Post('logout')
  @HttpCode(204)
  async logout(): Promise<void> {
    await this.signIn.signOut();
  }

  @Get('me')
  me(@CurrentUser() account: Account): Account {
    return account;
  }
}
