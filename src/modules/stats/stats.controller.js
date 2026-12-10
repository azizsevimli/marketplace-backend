import statsService from "./stats.service.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function getStoreSalesStats(req, res) {
  try {
    const vendorId = req.user.id;
    const { storeId } = req.params;
    const period = req.query.period ?? "30d";

    if (!UUID_REGEX.test(storeId)) {
      return res
        .status(400)
        .json({ success: false, message: "Geçersiz mağaza id." });
    }

    if (!statsService.isValidPeriod(period)) {
      return res.status(400).json({
        success: false,
        message: "Geçersiz dönem. today, 7d, 30d veya year olmalı.",
      });
    }

    const isOwner = await statsService.isStoreOwnedByVendor({
      storeId,
      vendorId,
    });

    if (!isOwner) {
      return res
        .status(403)
        .json({ success: false, message: "Yetkisiz mağaza isteği." });
    }

    const result = await statsService.getStoreSalesStats({ storeId, period });

    return res
      .status(200)
      .json({ success: true, message: "İstatistikler getirildi.", result });
  } catch (e) {
    console.log(e);

    return res.status(500).json({
      success: false,
      message: "İstatistikler getirilirken bir hata oluştu",
    });
  }
}

export default { getStoreSalesStats };
