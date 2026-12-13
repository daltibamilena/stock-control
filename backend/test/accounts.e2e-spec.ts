import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetDatabase, TEST_WEB_ORIGIN } from '../src/testing/test-app.js';
import { seedAdmin, TEST_PASSWORD } from '../src/testing/fixtures.js';

/** Smoke test: an Admin manages a Reseller over HTTP, and Disabling cuts the Reseller off. */
describe('Accounts over HTTP', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(app);
    await seedAdmin(app, 'admin@example.com');
  });
  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());
  async function signIn(email: string, password = TEST_PASSWORD) {
    const res = await http().post('/api/auth/login').set('Origin', TEST_WEB_ORIGIN).send({ email, password });
    const cookie = (res.headers['set-cookie'] as unknown as string[] | undefined)?.[0]?.split(';')[0];
    return { status: res.status, cookie: cookie ?? '' };
  }

  it('creates a Reseller who signs in; Disabling ends their session and refuses login', async () => {
    const { cookie: adminCookie } = await signIn('admin@example.com');

    const created = await http()
      .post('/api/accounts')
      .set('Origin', TEST_WEB_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ email: 'bia@example.com', name: 'Bia', password: TEST_PASSWORD, role: 'reseller' })
      .expect(201);

    const reseller = await signIn('bia@example.com');
    expect(reseller.status).toBe(200);
    await http().get('/api/auth/me').set('Cookie', reseller.cookie).expect(200);

    await http()
      .post(`/api/accounts/${created.body.id}/disable`)
      .set('Origin', TEST_WEB_ORIGIN)
      .set('Cookie', adminCookie)
      .expect(201);

    await http().get('/api/auth/me').set('Cookie', reseller.cookie).expect(401);
    expect((await signIn('bia@example.com')).status).toBe(401);
  });

  it('refuses a Reseller with 403', async () => {
    const { cookie: adminCookie } = await signIn('admin@example.com');
    await http()
      .post('/api/accounts')
      .set('Origin', TEST_WEB_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ email: 'bia@example.com', name: 'Bia', password: TEST_PASSWORD, role: 'reseller' })
      .expect(201);
    const { cookie } = await signIn('bia@example.com');

    await http().get('/api/accounts').set('Cookie', cookie).expect(403);
  });

  it('rejects an invalid body with 400', async () => {
    const { cookie } = await signIn('admin@example.com');
    await http()
      .post('/api/accounts')
      .set('Origin', TEST_WEB_ORIGIN)
      .set('Cookie', cookie)
      .send({ email: 'not-an-email', name: '', password: 'short', role: 'owner' })
      .expect(400);
  });
});
