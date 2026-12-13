/**
 * Install-time command: creates the first Admin. Run once after migrating:
 *
 *   ADMIN_EMAIL=... ADMIN_NAME=... ADMIN_PASSWORD=... npm run create-first-admin
 *
 * Does nothing when an Admin already exists.
 */
import { NestFactory } from '@nestjs/core';
import { z } from 'zod';
import { AppModule } from '../app.module.js';
import { AccountsService } from './accounts.service.js';

const Env = z.object({
  ADMIN_EMAIL: z.email(),
  ADMIN_NAME: z.string().min(1),
  ADMIN_PASSWORD: z.string().min(12, 'ADMIN_PASSWORD must be at least 12 characters'),
});

const env = Env.parse(process.env);
const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
try {
  const admin = await app.get(AccountsService).createFirstAdmin({
    email: env.ADMIN_EMAIL,
    name: env.ADMIN_NAME,
    password: env.ADMIN_PASSWORD,
  });
  console.log(admin ? `Created Admin ${admin.email}.` : 'An Admin already exists; nothing to do.');
} finally {
  await app.close();
}
