import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  type INestApplication,
} from '@nestjs/common';
import type { Account } from '../../accounts/account.entity.js';
import type { CatalogItem } from '../../catalog/catalog-list.js';
import { ProductTypesService, SuppliersService } from '../../catalog/catalog.services.js';
import { seedAdmin, seedCatalog, seedReseller } from '../../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../../testing/test-app.js';
import { ProductsService, type NewProduct } from './products.service.js';

describe('Products', () => {
  let app: INestApplication;
  let products: ProductsService;
  let admin: Account;
  let bia: Account;
  let carla: Account;
  let natura: CatalogItem;
  let perfume: CatalogItem;

  beforeAll(async () => {
    app = await createTestApp();
    products = app.get(ProductsService);
  });
  beforeEach(async () => {
    await resetDatabase(app);
    admin = await seedAdmin(app);
    bia = await seedReseller(app, admin, 'bia@example.com');
    carla = await seedReseller(app, admin, 'carla@example.com');
    ({ supplier: natura, productType: perfume } = await seedCatalog(app, admin));
  });
  afterAll(() => app.close());

  const essencial = (): NewProduct => ({
    name: 'Essencial Eau de Parfum 100ml',
    productCode: '12345',
    supplierId: natura.id,
    productTypeId: perfume.id,
  });

  describe('creating', () => {
    it('records the name, Product Code, Supplier and Product Type', async () => {
      const product = await products.createProduct(bia, essencial());

      expect(product).toEqual({
        id: expect.any(String),
        name: 'Essencial Eau de Parfum 100ml',
        productCode: '12345',
        supplier: { id: natura.id, name: 'Natura' },
        productType: { id: perfume.id, name: 'Perfume' },
        disabled: false,
        onHand: 0,
        heldCost: '0.00',
        suggestedPrice: null,
      });
    });

    it('allows no Product Code, and treats a blank one as none', async () => {
      expect((await products.createProduct(bia, { ...essencial(), productCode: undefined })).productCode).toBeNull();
      expect((await products.createProduct(bia, { ...essencial(), productCode: '  ' })).productCode).toBeNull();
    });

    it('allows two Products with the same Product Code', async () => {
      await products.createProduct(bia, essencial());
      await products.createProduct(bia, { ...essencial(), name: 'Essencial 50ml' });

      expect(await products.listProducts(bia)).toHaveLength(2);
    });

    it('refuses a Disabled Supplier', async () => {
      await app.get(SuppliersService).disable(admin, natura.id);
      await expect(products.createProduct(bia, essencial())).rejects.toBeInstanceOf(BadRequestException);
    });

    it('refuses a Disabled Product Type', async () => {
      await app.get(ProductTypesService).disable(admin, perfume.id);
      await expect(products.createProduct(bia, essencial())).rejects.toBeInstanceOf(BadRequestException);
    });

    it('refuses an unknown Supplier or Product Type', async () => {
      const unknown = '00000000-0000-0000-0000-000000000000';
      await expect(products.createProduct(bia, { ...essencial(), supplierId: unknown })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(products.createProduct(bia, { ...essencial(), productTypeId: unknown })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('is refused for an Admin, who holds no stock', async () => {
      await expect(products.createProduct(admin, essencial())).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('editing', () => {
    it('changes the name, Product Code and Product Type', async () => {
      const product = await products.createProduct(bia, essencial());
      const lipstick = await app.get(ProductTypesService).create(admin, 'Batom');

      const updated = await products.updateProduct(bia, product.id, {
        name: 'Essencial 100ml',
        productCode: '999',
        productTypeId: lipstick.id,
      });

      expect(updated).toMatchObject({ name: 'Essencial 100ml', productCode: '999', productType: { name: 'Batom' } });
      expect(await products.getProduct(bia, product.id)).toEqual(updated);
    });

    it('clears the Product Code', async () => {
      const product = await products.createProduct(bia, essencial());
      expect((await products.updateProduct(bia, product.id, { productCode: null })).productCode).toBeNull();
    });

    it('refuses a Disabled Product Type', async () => {
      const product = await products.createProduct(bia, essencial());
      const lipstick = await app.get(ProductTypesService).create(admin, 'Batom');
      await app.get(ProductTypesService).disable(admin, lipstick.id);

      await expect(products.updateProduct(bia, product.id, { productTypeId: lipstick.id })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('keeps a Product Type that was Disabled after it was picked', async () => {
      const product = await products.createProduct(bia, essencial());
      await app.get(ProductTypesService).disable(admin, perfume.id);

      const updated = await products.updateProduct(bia, product.id, { name: 'Renamed', productTypeId: perfume.id });
      expect(updated.productType.id).toBe(perfume.id);
    });
  });

  describe('isolation between Resellers', () => {
    it('lists only the Reseller’s own Products', async () => {
      await products.createProduct(bia, essencial());
      await products.createProduct(carla, { ...essencial(), name: 'Carla’s perfume' });

      expect((await products.listProducts(bia)).map((p) => p.name)).toEqual(['Essencial Eau de Parfum 100ml']);
      expect((await products.listProducts(carla)).map((p) => p.name)).toEqual(['Carla’s perfume']);
    });

    it('treats another Reseller’s Product as not found, for reading and editing', async () => {
      const biasProduct = await products.createProduct(bia, essencial());

      await expect(products.getProduct(carla, biasProduct.id)).rejects.toBeInstanceOf(NotFoundException);
      await expect(products.updateProduct(carla, biasProduct.id, { name: 'Mine now' })).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect((await products.getProduct(bia, biasProduct.id)).name).toBe('Essencial Eau de Parfum 100ml');
    });
  });

  describe('the shared lists, once a Product uses an entry', () => {
    it('refuse to delete the Supplier or Product Type, suggesting Disable', async () => {
      await products.createProduct(bia, essencial());

      await expect(app.get(SuppliersService).delete(admin, natura.id)).rejects.toThrow(
        new ConflictException('This Supplier is in use, so it can only be Disabled'),
      );
      await expect(app.get(ProductTypesService).delete(admin, perfume.id)).rejects.toThrow(
        new ConflictException('This Product Type is in use, so it can only be Disabled'),
      );
    });
  });
});
