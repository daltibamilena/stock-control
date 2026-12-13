import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AccountsService } from '../src/accounts/accounts.service.js';
import { createTestApp, resetDatabase, TEST_WEB_ORIGIN } from '../src/testing/test-app.js';

/** Smoke test of sign-in over HTTP, as the React app uses it. */
describe('Auth over HTTP', () => {
  let app: INestApplication;
  const admin = { email: 'ana@example.com', name: 'Ana', password: 'correct horse battery' };

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(app);
    await app.get(AccountsService).createFirstAdmin(admin);
  });
  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());
  const login = (email: string, password: string) =>
    http().post('/api/auth/login').set('Origin', TEST_WEB_ORIGIN).send({ email, password });

  /** The session cookie as a browser would send it back. */
  const sessionCookie = (res: request.Response) => {
    const setCookie = res.headers['set-cookie'] as unknown as string[] | undefined;
    const cookie = setCookie?.[0]?.split(';')[0];
    if (!cookie) throw new Error('no session cookie set');
    return cookie;
  };

  it('signs in the Admin, who can then load their account', async () => {
    const res = await login(admin.email, admin.password).expect(200);
    expect(res.body).toMatchObject({ email: admin.email, role: 'admin' });

    const me = await http().get('/api/auth/me').set('Cookie', sessionCookie(res)).expect(200);
    expect(me.body).toMatchObject({ email: admin.email, role: 'admin' });
    expect(me.body).not.toHaveProperty('passwordHash');
  });

  it('refuses a wrong password with 401 and no cookie', async () => {
    const res = await login(admin.email, 'wrong password').expect(401);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('refuses requests without a session', async () => {
    await http().get('/api/auth/me').expect(401);
  });

  it('ends the session on logout', async () => {
    const cookie = sessionCookie(await login(admin.email, admin.password).expect(200));

    await http().post('/api/auth/logout').set('Origin', TEST_WEB_ORIGIN).set('Cookie', cookie).expect(204);

    await http().get('/api/auth/me').set('Cookie', cookie).expect(401);
  });

  it('refuses a cookie-carrying logout from another origin', async () => {
    const cookie = sessionCookie(await login(admin.email, admin.password).expect(200));

    await http().post('/api/auth/logout').set('Origin', 'https://evil.example').set('Cookie', cookie).expect(403);
  });

  it('has no public sign-up', async () => {
    await http()
      .post('/api/auth/signup')
      .set('Origin', TEST_WEB_ORIGIN)
      .send({ email: 'x@example.com', password: 'whatever whatever' })
      .expect((res) => expect([401, 404]).toContain(res.status));
  });
});
