/**
 * Permission codes sent by the API in the session (store.permissions). The UI only uses them to
 * show or hide buttons: the API checks the permission again on every request.
 */
export const Permissions = {
  ProductsRead: 'products.read',
  ProductsWrite: 'products.write',
  CategoriesWrite: 'categories.write',
  InventoryManage: 'inventory.manage',
  DeliveryManage: 'delivery.manage',
} as const

export type Permission = (typeof Permissions)[keyof typeof Permissions]
