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

describe('Stock Exits over HTTP', () => {
  let app: INestApplication;
  let purchaseId: string;
  let cookie: string;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(app);
    const admin = await seedAdmin(app, 'admin@example.com');
    await seedReseller(app, admin, 'bia@example.com');
    const { supplier, productType } = await seedCatalog(app, admin);
    const http = request(app.getHttpServer());
    const login = await http.post('/api/auth/login').set('Origin', TEST_WEB_ORIGIN).send({ email: 'bia@example.com', password: TEST_PASSWORD });
    cookie = (login.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
    const product = await request(app.getHttpServer())
      .post('/api/products')
      .set('Origin', TEST_WEB_ORIGIN)
      .set('Cookie', cookie)
      .send({ name: 'Essencial', supplierId: supplier.id, productTypeId: productType.id });
    const purchase = await request(app.getHttpServer())
      .post(`/api/products/${product.body.id}/purchases`)
      .set('Origin', TEST_WEB_ORIGIN)
      .set('Cookie', cookie)
      .send({ quantity: 3, purchasedOn: '2026-11-01', unitCost: '20.00', suggestedPrice: '39.90' });
    purchaseId = purchase.body.id;
  });
  afterAll(() => app.close());

  const record = (body: object) =>
    request(app.getHttpServer()).post('/api/stock-exits').set('Origin', TEST_WEB_ORIGIN).set('Cookie', cookie).send(body);

  it('records an exit, refuses overdrawing with 409, and filters the list', async () => {
    await record({ purchaseId, quantity: 2, exitedOn: '2026-12-01', reason: 'personal_use_or_gift' }).expect(201);
    await record({ purchaseId, quantity: 2, exitedOn: '2026-12-01', reason: 'personal_use_or_gift' }).expect(409);
    await record({ purchaseId, quantity: 1, exitedOn: '2026-12-01', reason: 'stolen' }).expect(400);

    const sold = await request(app.getHttpServer()).get('/api/stock-exits?reason=personal_use_or_gift').set('Cookie', cookie).expect(200);
    expect(sold.body).toHaveLength(1);
    await request(app.getHttpServer()).get('/api/stock-exits?from=yesterday').set('Cookie', cookie).expect(400);
  });
});

describe('An Admin acting for a Reseller over HTTP', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it('uses the x-act-for header; without it the Admin is refused', async () => {
    await resetDatabase(app);
    const admin = await seedAdmin(app, 'admin@example.com');
    const bia = await seedReseller(app, admin, 'bia@example.com');
    const { supplier, productType } = await seedCatalog(app, admin);
    const http = () => request(app.getHttpServer());
    const login = await http()
      .post('/api/auth/login')
      .set('Origin', TEST_WEB_ORIGIN)
      .send({ email: 'admin@example.com', password: TEST_PASSWORD });
    const cookie = (login.headers['set-cookie'] as unknown as string[])[0].split(';')[0];

    await http().get('/api/products').set('Cookie', cookie).expect(403);
    await http().get('/api/products').set('Cookie', cookie).set('x-act-for', 'not-an-id').expect(400);

    const created = await http()
      .post('/api/products')
      .set('Origin', TEST_WEB_ORIGIN)
      .set('Cookie', cookie)
      .set('x-act-for', bia.id)
      .send({ name: 'Essencial', supplierId: supplier.id, productTypeId: productType.id })
      .expect(201);
    const list = await http().get('/api/products').set('Cookie', cookie).set('x-act-for', bia.id).expect(200);
    expect(list.body).toEqual([created.body]);
  });
});
