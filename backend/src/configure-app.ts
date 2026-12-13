import { StandardSchemaValidationPipe, type INestApplication } from '@nestjs/common';

/** HTTP setup shared by `main.ts` and the HTTP tests. */
export function configureApp(app: INestApplication, webOrigin: string): void {
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableCsrfProtection({ trustedOrigins: [webOrigin] });
}
