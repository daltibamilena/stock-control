import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { ConfigService } from '@nestjs/config';
import { AccountsModule } from '../accounts/accounts.module.js';
import { AuthController } from './auth.controller.js';
import { SessionAuth } from './session-auth.provider.js';
import { TypeOrmSessionStore } from './typeorm-session.store.js';

@Module({
  imports: [
    AccountsModule,
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        session: {
          absoluteTtl: '14d',
          idleTtl: '3d',
          trustedOrigins: [config.getOrThrow<string>('WEB_ORIGIN')],
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [TypeOrmSessionStore, SessionAuth],
})
export class AuthModule {}
