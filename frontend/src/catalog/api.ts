import { request } from '../shared/http'

/** An entry of a shared list Admins keep: a Supplier or a Product Type. */
export interface CatalogItem {
  id: string
  name: string
  disabled: boolean
}

export type Supplier = CatalogItem
export type ProductType = CatalogItem

/** The same operations for every shared list, at its API path. */
export function catalogApi(path: '/suppliers' | '/product-types') {
  return {
    list: () => request<CatalogItem[]>('GET', path),
    create: (name: string) => request<CatalogItem>('POST', path, { name }),
    rename: (id: string, name: string) => request<CatalogItem>('PATCH', `${path}/${id}`, { name }),
    disable: (id: string) => request<CatalogItem>('POST', `${path}/${id}/disable`),
    enable: (id: string) => request<CatalogItem>('POST', `${path}/${id}/enable`),
    delete: (id: string) => request<void>('DELETE', `${path}/${id}`),
  }
}
export type CatalogApi = ReturnType<typeof catalogApi>

export const suppliersApi = catalogApi('/suppliers')
export const productTypesApi = catalogApi('/product-types')
