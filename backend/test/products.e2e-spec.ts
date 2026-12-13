import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { seedAdmin, seedCatalog, seedReseller, TEST_PASSWORD } from '../src/testing/fixtures.js';
import { createTestApp, resetDatabase, TEST_WEB_ORIGIN } from '../src/testing/test-app.js';

/** Smoke test of the Product routes. */
describe('Products over HTTP', () => {
  let app: INestApplication;
  let ids: { supplierId: string; productTypeId: string };

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(app);
    const admin = await seedAdmin(app, 'admin@example.com');
    await seedReseller(app, admin, 'bia@example.com');
    const { supplier, productType } = await seedCatalog(app, admin);
    ids = { supplierId: supplier.id, productTypeId: productType.id };
  });
  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());

  it('lets a Reseller create, list and edit a Product, but not change its Supplier', async () => {
    const login = await http()
      .post('/api/auth/login')
      .set('Origin', TEST_WEB_ORIGIN)
      .send({ email: 'bia@example.com', password: TEST_PASSWORD });
    const cookie = (login.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
    const write = (method: 'post' | 'patch', path: string, body: object) =>
      http()[method](path).set('Origin', TEST_WEB_ORIGIN).set('Cookie', cookie).send(body);

    const { body: product } = await write('post', '/api/products', { name: 'Essencial', ...ids }).expect(201);
    expect(product).toMatchObject({ name: 'Essencial', productCode: null, supplier: { name: 'Natura' } });

    const list = await http().get('/api/products').set('Cookie', cookie).expect(200);
    expect(list.body).toEqual([product]);

    await write('patch', `/api/products/${product.id}`, { productCode: 'A-1' }).expect(200);
    await write('patch', `/api/products/${product.id}`, { supplierId: ids.supplierId }).expect(400);
  });
});

describe('Purchases over HTTP', () => {
  let app: INestApplication;
  let productId: string;
  let cookie: string;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(app);
    const admin = await seedAdmin(app, 'admin@example.com');
    await seedReseller(app, admin, 'bia@example.com');
    const { supplier, productType } = await seedCatalog(app, admin);
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Origin', TEST_WEB_ORIGIN)
      .send({ email: 'bia@example.com', password: TEST_PASSWORD });
    cookie = (login.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
    const created = await request(app.getHttpServer())
      .post('/api/products')
      .set('Origin', TEST_WEB_ORIGIN)
      .set('Cookie', cookie)
      .send({ name: 'Essencial', supplierId: supplier.id, productTypeId: productType.id });
    productId = created.body.id;
  });
  afterAll(() => app.close());

  const record = (body: object) =>
    request(app.getHttpServer())
      .post(`/api/products/${productId}/purchases`)
      .set('Origin', TEST_WEB_ORIGIN)
      .set('Cookie', cookie)
      .send(body);
  const valid = { quantity: 10, purchasedOn: '2026-11-01', unitCost: '20.00', suggestedPrice: '39.90' };

  it('records a Purchase and shows it in On Hand', async () => {
    await record(valid).expect(201);
    const product = await request(app.getHttpServer()).get(`/api/products/${productId}`).set('Cookie', cookie).expect(200);
    expect(product.body).toMatchObject({ onHand: 10, suggestedPrice: '39.90' });
  });

  it.each([
    ['a zero quantity', { quantity: 0 }],
    ['a fractional quantity', { quantity: 1.5 }],
    ['a zero Unit Cost', { unitCost: '0.00' }],
    ['a negative Unit Cost', { unitCost: '-5.00' }],
    ['more than two decimals', { unitCost: '1.999' }],
    ['money as a number', { suggestedPrice: 39.9 }],
    ['an invalid date', { purchasedOn: '2026-02-30' }],
  ])('rejects %s with 400', async (_label, override) => {
    await record({ ...valid, ...override }).expect(400);
  });
});
