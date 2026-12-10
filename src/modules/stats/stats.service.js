import Pool from "../../db/pool.js";

// Dönem sınırları ve grafik gruplaması bu saat dilimine göre hesaplanır.
const TIME_ZONE = "Europe/Istanbul";

// created_at kolonları TIMESTAMP (saat dilimsiz) ve bu saat diliminde saklanıyor varsayıldı.
// Veritabanın başka bir saat diliminde çalışıyorsa sadece bu değeri değiştir.
const DB_TIME_ZONE = "UTC";

// Dönem -> grafikte kullanılacak gruplama birimi.
const PERIOD_BUCKETS = {
  today: "hour",
  "7d": "day",
  "30d": "day",
  year: "month",
};

const ORDER_ITEM_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

const TOP_PRODUCTS_LIMIT = 5;

// Tüm sorgularda ortak kullanılan dönem sınırı hesabı.
// $2 = period. Sadece sabit değerler string olarak eklenir, kullanıcı girdisi eklenmez.
const BOUNDS_CTE = `
  bounds AS (
    SELECT
      local_from,
      local_now,
      (local_from AT TIME ZONE '${TIME_ZONE}') AT TIME ZONE '${DB_TIME_ZONE}' AS from_db
    FROM (
      SELECT
        now() AT TIME ZONE '${TIME_ZONE}' AS local_now,
        CASE $2::text
          WHEN 'today' THEN date_trunc('day', now() AT TIME ZONE '${TIME_ZONE}')
          WHEN '7d' THEN date_trunc('day', now() AT TIME ZONE '${TIME_ZONE}') - INTERVAL '6 days'
          WHEN '30d' THEN date_trunc('day', now() AT TIME ZONE '${TIME_ZONE}') - INTERVAL '29 days'
          WHEN 'year' THEN date_trunc('year', now() AT TIME ZONE '${TIME_ZONE}')
        END AS local_from
    ) AS t
  )
`;

// pg, NUMERIC ve COUNT sonuçlarını string döndürür. Sayıya çevirir ve 2 basamağa yuvarlar.
function toNumber(value) {
  return Number(Number(value ?? 0).toFixed(2));
}

function isValidPeriod(period) {
  return typeof period === "string" && Object.hasOwn(PERIOD_BUCKETS, period);
}

async function isStoreOwnedByVendor({ storeId, vendorId }) {
  // stores tablosunda sahip kolonunun vendor_id olduğu varsayıldı.
  const query = `SELECT 1 FROM stores WHERE id = $1 AND vendor_id = $2 LIMIT 1`;
  const values = [storeId, vendorId];
  const result = await Pool.query(query, values);

  return result.rowCount > 0;
}

async function getSalesSummary({ storeId, period }) {
  const query = `
    WITH ${BOUNDS_CTE}
    SELECT
      COALESCE(SUM(oi.total_price), 0) AS total_revenue,
      COUNT(DISTINCT oi.order_id) AS order_count,
      COALESCE(SUM(oi.quantity), 0) AS items_sold
    FROM order_items oi
    CROSS JOIN bounds b
    WHERE oi.store_id = $1
      AND oi.created_at >= b.from_db
      AND oi.status <> 'CANCELLED'
  `;
  const values = [storeId, period];
  const result = await Pool.query(query, values);

  const row = result.rows[0];
  const totalRevenue = toNumber(row.total_revenue);
  const orderCount = Number(row.order_count);

  return {
    total_revenue: totalRevenue,
    order_count: orderCount,
    items_sold: Number(row.items_sold),
    average_order_value:
      orderCount > 0 ? toNumber(totalRevenue / orderCount) : 0,
  };
}

async function getRevenueSeries({ storeId, period }) {
  const bucket = PERIOD_BUCKETS[period];

  const query = `
    WITH ${BOUNDS_CTE},
    buckets AS (
      SELECT generate_series(
        date_trunc($3::text, b.local_from),
        date_trunc($3::text, b.local_now),
        ('1 ' || $3::text)::interval
      ) AS bucket
      FROM bounds b
    ),
    sales AS (
      SELECT
        date_trunc(
          $3::text,
          (oi.created_at AT TIME ZONE '${DB_TIME_ZONE}') AT TIME ZONE '${TIME_ZONE}'
        ) AS bucket,
        SUM(oi.total_price) AS revenue,
        COUNT(DISTINCT oi.order_id) AS order_count
      FROM order_items oi
      CROSS JOIN bounds b
      WHERE oi.store_id = $1
        AND oi.created_at >= b.from_db
        AND oi.status <> 'CANCELLED'
      GROUP BY 1
    )
    SELECT
      to_char(bk.bucket, 'YYYY-MM-DD"T"HH24:MI:SS') AS bucket,
      COALESCE(s.revenue, 0) AS revenue,
      COALESCE(s.order_count, 0) AS order_count
    FROM buckets bk
    LEFT JOIN sales s ON s.bucket = bk.bucket
    ORDER BY bk.bucket
  `;
  const values = [storeId, period, bucket];
  const result = await Pool.query(query, values);

  return result.rows.map((row) => ({
    bucket: row.bucket,
    revenue: toNumber(row.revenue),
    order_count: Number(row.order_count),
  }));
}

// Durum dağılımına iptal edilenler de dahildir. Sayılar sipariş kalemi (order_items) sayısıdır.
async function getStatusCounts({ storeId, period }) {
  const query = `
    WITH ${BOUNDS_CTE}
    SELECT oi.status::text AS status, COUNT(*) AS item_count
    FROM order_items oi
    CROSS JOIN bounds b
    WHERE oi.store_id = $1
      AND oi.created_at >= b.from_db
    GROUP BY oi.status
  `;
  const values = [storeId, period];
  const result = await Pool.query(query, values);

  const statusCounts = Object.fromEntries(
    ORDER_ITEM_STATUSES.map((status) => [status, 0]),
  );
  for (const row of result.rows) {
    statusCounts[row.status] = Number(row.item_count);
  }

  return statusCounts;
}

async function getTopProducts({ storeId, period }) {
  const query = `
    WITH ${BOUNDS_CTE}
    SELECT
      p.id AS product_id,
      p.title,
      SUM(oi.quantity) AS quantity_sold,
      SUM(oi.total_price) AS revenue
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id
    CROSS JOIN bounds b
    WHERE oi.store_id = $1
      AND oi.created_at >= b.from_db
      AND oi.status <> 'CANCELLED'
    GROUP BY p.id, p.title
    ORDER BY revenue DESC, quantity_sold DESC
    LIMIT $3::int
  `;
  const values = [storeId, period, TOP_PRODUCTS_LIMIT];
  const result = await Pool.query(query, values);

  return result.rows.map((row) => ({
    product_id: row.product_id,
    title: row.title,
    quantity_sold: Number(row.quantity_sold),
    revenue: toNumber(row.revenue),
  }));
}

async function getStoreSalesStats({ storeId, period }) {
  if (!isValidPeriod(period)) {
    throw new Error(`Geçersiz dönem: ${period}`);
  }

  const [summary, revenueSeries, statusCounts, topProducts] = await Promise.all(
    [
      getSalesSummary({ storeId, period }),
      getRevenueSeries({ storeId, period }),
      getStatusCounts({ storeId, period }),
      getTopProducts({ storeId, period }),
    ],
  );

  return {
    period,
    granularity: PERIOD_BUCKETS[period],
    summary,
    revenue_series: revenueSeries,
    status_counts: statusCounts,
    top_products: topProducts,
  };
}

export default { isValidPeriod, isStoreOwnedByVendor, getStoreSalesStats };
