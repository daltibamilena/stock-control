import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { seedAdmin, seedReseller, TEST_PASSWORD } from '../src/testing/fixtures.js';
import { createTestApp, resetDatabase, TEST_WEB_ORIGIN } from '../src/testing/test-app.js';

/** Smoke test of the Supplier routes. */
describe('Suppliers over HTTP', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(app);
    const admin = await seedAdmin(app, 'admin@example.com');
    await seedReseller(app, admin, 'bia@example.com');
  });
  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());
  async function cookieFor(email: string) {
    const res = await http().post('/api/auth/login').set('Origin', TEST_WEB_ORIGIN).send({ email, password: TEST_PASSWORD });
    return (res.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
  }

  it('lets an Admin register, Disable and delete a Supplier, which Resellers can read', async () => {
    const admin = await cookieFor('admin@example.com');
    const reseller = await cookieFor('bia@example.com');
    const send = (method: 'post' | 'delete', path: string, body?: object) =>
      http()[method](path).set('Origin', TEST_WEB_ORIGIN).set('Cookie', admin).send(body);

    const { body: natura } = await send('post', '/api/suppliers', { name: 'Natura' }).expect(201);
    await send('post', '/api/suppliers', { name: 'natura' }).expect(409);

    const listed = await http().get('/api/suppliers').set('Cookie', reseller).expect(200);
    expect(listed.body).toEqual([expect.objectContaining({ name: 'Natura' })]);

    await send('post', `/api/suppliers/${natura.id}/disable`).expect(201);
    expect((await http().get('/api/suppliers').set('Cookie', reseller).expect(200)).body).toEqual([]);

    await send('delete', `/api/suppliers/${natura.id}`).expect(204);
  });

  it('refuses a Reseller changing the list with 403', async () => {
    const reseller = await cookieFor('bia@example.com');
    await http()
      .post('/api/suppliers')
      .set('Origin', TEST_WEB_ORIGIN)
      .set('Cookie', reseller)
      .send({ name: 'Avon' })
      .expect(403);
  });
});

describe('Product Types over HTTP', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(app);
    await seedAdmin(app, 'admin@example.com');
  });
  afterAll(() => app.close());

  it('lets an Admin register and list Product Types on their own route', async () => {
    const http = () => request(app.getHttpServer());
    const res = await http()
      .post('/api/auth/login')
      .set('Origin', TEST_WEB_ORIGIN)
      .send({ email: 'admin@example.com', password: TEST_PASSWORD });
    const cookie = (res.headers['set-cookie'] as unknown as string[])[0].split(';')[0];

    await http().post('/api/product-types').set('Origin', TEST_WEB_ORIGIN).set('Cookie', cookie).send({ name: 'Perfume' }).expect(201);
    await http().post('/api/suppliers').set('Origin', TEST_WEB_ORIGIN).set('Cookie', cookie).send({ name: 'Natura' }).expect(201);

    const types = await http().get('/api/product-types').set('Cookie', cookie).expect(200);
    expect(types.body).toEqual([expect.objectContaining({ name: 'Perfume' })]);
  });
});
