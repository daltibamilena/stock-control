import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { seedAdmin, seedReseller, TEST_PASSWORD } from '../src/testing/fixtures.js';
import { createTestApp, resetDatabase, TEST_WEB_ORIGIN } from '../src/testing/test-app.js';

/** Smoke test of the Customer routes. */
describe('Customers over HTTP', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it('creates, lists, edits, Disables and deletes a Customer', async () => {
    await resetDatabase(app);
    const admin = await seedAdmin(app, 'admin@example.com');
    await seedReseller(app, admin, 'bia@example.com');
    const http = () => request(app.getHttpServer());
    const login = await http()
      .post('/api/auth/login')
      .set('Origin', TEST_WEB_ORIGIN)
      .send({ email: 'bia@example.com', password: TEST_PASSWORD });
    const cookie = (login.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
    const send = (method: 'post' | 'patch' | 'delete', path: string, body?: object) =>
      http()[method](path).set('Origin', TEST_WEB_ORIGIN).set('Cookie', cookie).send(body);

    await send('post', '/api/customers', { name: '' }).expect(400);
    await send('post', '/api/customers', { name: 'Ana', email: 'x' }).expect(400);
    const { body: ana } = await send('post', '/api/customers', { name: 'Ana', phone: '11 9' }).expect(201);

    await send('patch', `/api/customers/${ana.id}`, { notes: 'VIP' }).expect(200);
    await send('post', `/api/customers/${ana.id}/disable`).expect(201);
    expect((await http().get('/api/customers').set('Cookie', cookie).expect(200)).body).toEqual([]);
    const all = await http().get('/api/customers?includeDisabled=true').set('Cookie', cookie).expect(200);
    expect(all.body).toEqual([{ ...ana, notes: 'VIP', disabled: true }]);

    await send('delete', `/api/customers/${ana.id}`).expect(204);
    await send('delete', `/api/customers/${ana.id}`).expect(404);
  });
});
