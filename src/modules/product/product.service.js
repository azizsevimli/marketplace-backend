import Pool from "../../db/pool.js";
import imageService from "./image.service.js";

async function createProduct({
  storeId,
  categoryId = null,
  subcategoryId = null,
  title,
  description,
  price,
  stockQuantity,
  sku = null,
  images,
}) {
  const client = await Pool.connect();
  try {
    await client.query(`BEGIN`);
    const query = `
      INSERT INTO products (store_id, category_id, subcategory_id, title, description, price, stock_quantity, sku) 
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *
    `;
    const values = [
      storeId,
      categoryId,
      subcategoryId,
      title,
      description,
      price,
      stockQuantity,
      sku,
    ];
    const result = await client.query(query, values);

    const product = result.rows[0];

    const createdImages = await imageService.createImages({
      client: client,
      productId: product.id,
      images: images,
    });

    await client.query(`COMMIT`);

    product.product_images = createdImages;

    return product;
  } catch (e) {
    await client.query(`ROLLBACK`);
    throw e;
  } finally {
    client.release();
  }
}

async function getProducts() {
  const query = `
    SELECT 
      p.*,
      COALESCE(
        json_agg(
          json_build_object('id', pi.id, 'image_url', pi.image_url, 'sort_order', pi.sort_order) ORDER BY pi.sort_order ASC
        ) FILTER (WHERE pi.id IS NOT NULL),
        '[]'
      ) AS product_images
    FROM products p
    LEFT JOIN product_images pi ON pi.product_id = p.id
    GROUP BY p.id
  `;
  const result = await Pool.query(query);

  if (result.rowCount == 0) {
    const error = new Error("Ürün bulunamadı.");
    error.code = "NOT_FOUND";
    throw error;
  }

  const products = result.rows;
  return products;
}

async function getProductsByStatus({ status }) {
  const query = `
    SELECT 
      p.*,
      COALESCE(
        json_agg(
          json_build_object('id', pi.id, 'image_url', pi.image_url, 'sort_order', pi.sort_order, 'supa_path', pi.supa_path) ORDER BY pi.sort_order ASC
        ) FILTER (WHERE pi.id IS NOT NULL),
        '[]'
      ) AS product_images
    FROM products p
    LEFT JOIN product_images pi ON pi.product_id = p.id
    WHERE p.status = $1
    GROUP BY p.id
  `;
  const values = [status];
  const result = await Pool.query(query, values);

  // if (result.rowCount == 0) {
  //   const error = new Error("Ürün bulunamadı.");
  //   error.code = "NOT_FOUND";
  //   throw error;
  // }

  const products = result.rows;
  return products;
}

async function getProductById({ id }) {
  const query = `
    SELECT 
      p.*,
      COALESCE(
        json_agg(
          json_build_object(
            'id', pi.id,
            'image_url', pi.image_url,
            'sort_order', pi.sort_order,
            'supa_path', pi.supa_path
          ) ORDER BY pi.sort_order ASC
        ) FILTER (WHERE pi.id IS NOT NULL),
        '[]'
      ) AS product_images
    FROM products p
    LEFT JOIN product_images pi ON pi.product_id = p.id
    WHERE p.id = $1
    GROUP BY p.id
  `;
  const values = [id];
  const result = await Pool.query(query, values);

  if (result.rowCount == 0) {
    const error = new Error("ID'ye sahip ürün bulunamadı.");
    error.code = "NOT_FOUND";
    throw error;
  }

  const product = result.rows[0];
  return product;
}

async function getProductsByStoreId({ storeId }) {
  const query = `
    SELECT 
      p.*,
      COALESCE(
        json_agg(
          json_build_object('id', pi.id, 'image_url', pi.image_url, 'sort_order', pi.sort_order, 'supa_path', pi.supa_path) ORDER BY pi.sort_order ASC
        ) FILTER (WHERE pi.id IS NOT NULL),
        '[]'
      ) AS product_images
    FROM products p
    LEFT JOIN product_images pi ON pi.product_id = p.id
    WHERE p.store_id = $1
    GROUP BY p.id
  `;
  const values = [storeId];
  const result = await Pool.query(query, values);

  if (result.rowCount == 0) {
    const error = new Error("Mağaza ID'ye ait ürün bulunamadı.");
    error.code = "NOT_FOUND";
    throw error;
  }

  const products = result.rows;
  return products;
}

async function getProductsByFilter({
  categoryId = null,
  subcategoryId = null,
  minPrice = null,
  maxPrice = null,
}) {
  const values = [];
  const conditions = [];

  if (categoryId) {
    values.push(categoryId);
    conditions.push(`category_id = $${values.length}`);
  }

  if (subcategoryId) {
    values.push(subcategoryId);
    conditions.push(`subcategory_id = $${values.length}`);
  }

  if (minPrice) {
    values.push(minPrice);
    conditions.push(`price >= $${values.length}`);
  }

  if (maxPrice) {
    values.push(maxPrice);
    conditions.push(`price <= $${values.length}`);
  }

  const query = `
    SELECT * FROM products
    ${conditions.length ? `WHERE ${conditions.join(" AND ")}` : ""}
    ORDER BY created_at DESC
  `;

  const result = await Pool.query(query, values);

  if (result.rowCount == 0) {
    const error = new Error("Filtreye uygun ürün bulunamadı.");
    error.code = "NOT_FOUND";
    throw error;
  }

  const products = result.rows;
  return products;
}

async function getProductStats() {
  const query = `
    SELECT 
      COUNT(*) AS total,
      COUNT(*) FILTER (WHERE status = 'PENDING') AS pending,
      COUNT(*) FILTER (WHERE status = 'APPROVED') AS active,
      COUNT(*) FILTER (WHERE status = 'PASSIVE') AS passive,
      COUNT(*) FILTER (WHERE status = 'REJECTED') AS rejected
    FROM products
  `;
  const result = await Pool.query(query);

  const productStats = result.rows[0];
  return productStats;
}

async function getProductStatsByStoreId({ storeId }) {
  const query = `
    SELECT 
      COUNT(*) AS total,
      COUNT(*) FILTER (WHERE status = 'PENDING') AS pending,
      COUNT(*) FILTER (WHERE status = 'APPROVED') AS active,
      COUNT(*) FILTER (WHERE status = 'PASSIVE') AS passive,
      COUNT(*) FILTER (WHERE status = 'REJECTED') AS rejected
    FROM products
    WHERE store_id = $1
  `;
  const values = [storeId];
  const result = await Pool.query(query, values);

  const productStats = result.rows[0];
  return productStats;
}

/*------------------------*/
/*--Update-Fonksiyonları--*/
/*------------------------*/
async function updateProductDetail({
  id,
  title = null,
  description = null,
  sku = null,
  status = null,
}) {
  const query = `UPDATE products SET title = COALESCE($1, title), description = COALESCE($2, description), sku = COALESCE($3, sku), status = COALESCE($4, status), updated_at = now() WHERE id = $5 RETURNING *`;
  const values = [title, description, sku, status, id];
  const result = await Pool.query(query, values);

  const product = result.rows[0];
  return product;
}

async function updateCategory({ id, categoryId = null, subcategoryId = null }) {
  const query = `UPDATE products SET category_id = $1, subcategory_id = $2 WHERE id = $3 RETURNING *`;
  const values = [categoryId, subcategoryId, id];
  const result = await Pool.query(query, values);

  const product = result.rows[0];
  return product;
}

async function updateProductStock({ id, stockQuantity }) {
  const query = `UPDATE products SET stock_quantity = $1, updated_at = now() WHERE id = $2 RETURNING *`;
  const values = [stockQuantity, id];
  const result = await Pool.query(query, values);

  const product = result.rows[0];
  return product;
}

async function updateProductPrice({ id, price = null, discountPrice = null }) {
  const query = `UPDATE products SET price = COALESCE($1, price), discount_price = COALESCE($2, discount_price), updated_at = now() WHERE id = $3 RETURNING *`;
  const values = [price, discountPrice, id];
  const result = await Pool.query(query, values);

  const product = result.rows[0];
  return product;
}

export default {
  createProduct,
  getProducts,
  getProductsByStatus,
  getProductById,
  getProductsByStoreId,
  getProductsByFilter,
  getProductStats,
  getProductStatsByStoreId,
  updateProductDetail,
  updateCategory,
  updateProductStock,
  updateProductPrice,
};
