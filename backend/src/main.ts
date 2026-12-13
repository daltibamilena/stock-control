import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './configure-app.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app, process.env.WEB_ORIGIN ?? 'http://localhost:5173');
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
