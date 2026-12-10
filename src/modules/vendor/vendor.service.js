import Pool from "../../db/pool.js";
import orderItemService from "../order_item/orderItem.service.js";
import productService from "../product/product.service.js";
import catgeoryService from "../category/catgeory.service.js";

async function getStoreId({ id }) {
  const query = `SELECT id FROM stores WHERE vendor_id = $1 LIMIT 1`;
  const values = [id];
  const result = await Pool.query(query, values);

  const storeId = result.rows[0];
  return storeId;
}

async function getVendor({ id }) {
  const query = `
    SELECT 
      u.id, u.first_name, u.last_name, u.email, u.phone, u.role, u.created_at, u.updated_at, 
      v.status, v.rejected_message 
    FROM users u 
    LEFT JOIN vendors v 
      ON v.user_id = u.id 
    WHERE u.id = $1
  `;
  const values = [id];
  const result = await Pool.query(query, values);

  const vendor = result.rows[0];
  return vendor;
}

async function updateVendor({
  firstName = null,
  lastName = null,
  email = null,
  phone = null,
  id,
}) {
  const query = `
    UPDATE users
    SET
      first_name = COALESCE($1, first_name),
      last_name = COALESCE($2, last_name),
      email = COALESCE($3, email),
      phone = COALESCE($4, phone),
      updated_at = now()
    WHERE id = $5
    RETURNING id, first_name, last_name, email, phone, role, created_at, updated_at
  `;
  const values = [firstName, lastName, email, phone, id];
  const result = await Pool.query(query, values);

  const vendor = result.rows[0];
  return vendor;
}

async function getStore({ id }) {
  const query = `
    SELECT * 
    FROM stores
    WHERE vendor_id = $1
    LIMIT 1
  `;
  const values = [id];
  const result = await Pool.query(query, values);

  const store = result.rows[0];
  return store;
}

async function getStockStats({ storeId }) {
  const query = `SELECT id, title, stock_quantity FROM products WHERE store_id = $1 ORDER BY stock_quantity DESC LIMIT 3`;
  const values = [storeId];
  const result = await Pool.query(query, values);

  const stockStats = result.rows;
  return stockStats;
}

async function getDashbordStats({ storeId }) {
  const [orderStats, salesStats, productStats, stockStats] = await Promise.all([
    orderItemService.getOrderStatsByStoreId({ storeId }),
    orderItemService.getSalesStatsByStoreId({ storeId }),
    productService.getProductStatsByStoreId({ storeId }),
    getStockStats({ storeId }),
  ]);

  return { orderStats, salesStats, productStats, stockStats };
}

async function getProductsByStoreId({ storeId }) {
  const products = await productService.getProductsByStoreId({ storeId });

  return products;
}

async function getProductDetail({ id }) {
  const product = await productService.getProductById({ id });

  return product;
}

async function getCategoriesWithSub() {
  const categories = await catgeoryService.getCategoriesWithSub();

  return categories;
}

async function getOrders({ storeId }) {
  const orders = await orderItemService.getOrderItemsByStoreId({ storeId });

  return orders;
}

async function getOrderItems({ orderId, storeId }) {
  const orderItems = await orderItemService.getOrderItemsByOrderStoreId({
    orderId,
    storeId,
  });

  return orderItems;
}

export default {
  getStoreId,
  getVendor,
  updateVendor,
  getStore,
  getDashbordStats,
  getProductsByStoreId,
  getProductDetail,
  getCategoriesWithSub,
  getOrders,
  getOrderItems,
};
