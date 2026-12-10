import Pool from "../../db/pool.js";

function createError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

async function createImages({ client, productId, images }) {
  const query = `
    INSERT INTO product_images (product_id, image_url, sort_order, supa_path) 
    VALUES ($1, $2, $3, $4) RETURNING *
  `;

  const createdImages = [];

  for (let i = 0; i < images.length; i++) {
    const values = [
      productId,
      images[i].imageUrl,
      images[i].sortOrder,
      images[i].supaPath,
    ];
    const result = await client.query(query, values);
    createdImages.push(result.rows[0]);
  }

  return createdImages;
}

async function addProductImage({ id, image }) {
  const query = `
    INSERT INTO product_images (product_id, image_url, sort_order, supa_path) 
    VALUES ($1, $2, $3, $4) RETURNING *
  `;
  const values = [id, image.imageUrl, image.sortOrder, image.supaPath];

  const result = await Pool.query(query, values);

  const newImage = result.rows[0];
  return newImage;
}

async function getProductImages({ id, client = Pool }) {
  const query = `
    SELECT * FROM product_images
    WHERE product_id = $1
    ORDER BY sort_order ASC, id ASC
  `;

  const result = await client.query(query, [id]);
  return result.rows;
}

async function updateProductImages({ id, reordered, removedIds }) {
  const uniqueRemoved = [...new Set(removedIds)];

  if (reordered.length === 0 && uniqueRemoved.length === 0) {
    return await getProductImages({ id });
  }

  const client = await Pool.connect();

  try {
    await client.query("BEGIN");

    const currentResult = await client.query(
      "SELECT id FROM product_images WHERE product_id = $1 FOR UPDATE",
      [id],
    );
    const currentIds = new Set(currentResult.rows.map((row) => Number(row.id)));

    for (const imageId of [...uniqueRemoved, ...reordered.map((r) => r.id)]) {
      if (!currentIds.has(imageId)) {
        throw createError(
          "NOT_FOUND",
          `Bu ürüne ait resim bulunamadı: ${imageId}`,
        );
      }
    }

    const removedSet = new Set(uniqueRemoved);
    if (reordered.some((r) => removedSet.has(r.id))) {
      throw createError(
        "BAD_REQUEST",
        "Silinen resim için sıra güncellemesi gönderilemez.",
      );
    }

    if (uniqueRemoved.length > 0) {
      await client.query(
        "DELETE FROM product_images WHERE product_id = $1 AND id = ANY($2::int[])",
        [id, uniqueRemoved],
      );
    }

    for (const item of reordered) {
      await client.query(
        "UPDATE product_images SET sort_order = $1 WHERE id = $2 AND product_id = $3",
        [item.sortOrder, item.id, id],
      );
    }

    const images = await getProductImages({ id, client });
    const isConsistent = images.every(
      (image, index) => Number(image.sort_order) === index,
    );

    if (!isConsistent) {
      throw createError(
        "CONFLICT",
        "Resimler başka bir yerde değiştirilmiş. Sayfayı yenileyip tekrar deneyin.",
      );
    }

    await client.query("COMMIT");
    return images;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export default {
  createImages,
  addProductImage,
  getProductImages,
  updateProductImages,
};
