import Pool from "../../db/pool.js";

async function createOrderItem({
  orderId,
  storeId,
  productId,
  quantity,
  unitPrice,
}) {
  const query = `
    INSERT INTO
      order_items (order_id, store_id, product_id, quantity, unit_price)
    VALUES
      ($1, $2, $3, $4, $5)
    RETURNING *
  `;
  const values = [orderId, storeId, productId, quantity, unitPrice];
  const result = await Pool.query(query, values);

  const orderItem = result.rows[0];
  return orderItem;
}

async function getOrderItemsByOrderId({ orderId }) {
  const query = `
    SELECT oi.*, p.title AS product_title
    FROM order_items oi 
    LEFT JOIN products p 
      ON p.id = oi.product_id
    WHERE order_id = $1
  `;
  const values = [orderId];
  const result = await Pool.query(query, values);

  const orderItems = result.rows;
  return orderItems;
}

async function getOrderItemsByStoreId({ storeId }) {
  const query = `
    SELECT
      order_id,
      MIN(created_at)    AS created_at,
      MIN(status::text)  AS status,
      COUNT(DISTINCT product_id)   AS product_count,
      SUM(total_price)   AS total_price
    FROM order_items
    WHERE store_id = $1
    GROUP BY order_id
    ORDER BY MIN(created_at) DESC
  `;
  const values = [storeId];
  const result = await Pool.query(query, values);

  const orderItems = result.rows;
  return orderItems;
}

async function getOrderItemsByOrderStoreId({ orderId, storeId }) {
  const query = `
    SELECT oi.*, p.title AS product_title
    FROM order_items oi 
    LEFT JOIN products p 
      ON p.id = oi.product_id
    WHERE oi.order_id = $1
      AND oi.store_id = $2
  `;
  const values = [orderId, storeId];
  const result = await Pool.query(query, values);

  const orderItems = result.rows;
  return orderItems;
}

async function getOrderStatsByStoreId({ storeId }) {
  const query = `
    SELECT
      COUNT(DISTINCT oi.order_id) AS total,
      COUNT(DISTINCT oi.order_id) FILTER (WHERE oi.status = 'PENDING') AS pending,
      COUNT(DISTINCT oi.order_id) FILTER (WHERE oi.status = 'PREPARING') AS preparing,
      COUNT(DISTINCT oi.order_id) FILTER (WHERE oi.status = 'DELIVERED') AS delivered,
      COUNT(DISTINCT oi.order_id) FILTER (WHERE oi.status = 'CANCELLED') AS cancelled
    FROM order_items oi
    WHERE oi.store_id = $1;
   `;
  const values = [storeId];

  const result = await Pool.query(query, values);

  const orderStats = result.rows[0];
  return orderStats;
}

async function getSalesStatsByStoreId({ storeId }) {
  const query = `
    SELECT
      COALESCE(SUM(total_price), 0) AS total_sales,
      COALESCE(
        SUM(total_price) FILTER (
            WHERE created_at >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '2 months'
              AND created_at < DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '1 month'
        ), 0
      ) AS month_2,
      COALESCE(
        SUM(total_price) FILTER (
            WHERE created_at >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '1 month'
              AND created_at < DATE_TRUNC('month', CURRENT_DATE)
        ), 0
      ) AS month_1,
      COALESCE(
        SUM(total_price) FILTER (
            WHERE created_at >= DATE_TRUNC('month', CURRENT_DATE)
        ), 0
      ) AS current_month

    FROM order_items
    WHERE store_id = $1
      AND status != 'CANCELLED'
  `;
  const values = [storeId];
  const result = await Pool.query(query, values);

  const salesStats = result.rows[0];
  return salesStats;
}

async function updateOrderItems({ ids, status }) {
  const client = await Pool.connect();
  try {
    client.query(`BEGIN`);

    const query = `
      UPDATE order_items 
      SET 
        status = $1,
        updated_at = now()
      WHERE id = $2
      RETURNING *
    `;
    const orderItems = [];
    for (const id of ids) {
      const values = [status, id];
      const result = await client.query(query, values);

      const orderItem = result.rows[0];

      orderItems.push(orderItem);
    }

    client.query(`COMMIT`);

    return orderItems;
  } catch (e) {
    await client.query(`ROLLBACK`);
    throw e;
  } finally {
    client.release();
  }
}

export default {
  createOrderItem,
  getOrderItemsByOrderId,
  getOrderItemsByStoreId,
  getOrderItemsByOrderStoreId,
  getOrderStatsByStoreId,
  getSalesStatsByStoreId,
  updateOrderItems,
};
