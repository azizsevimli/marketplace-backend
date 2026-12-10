import vendorService from "./vendor.service.js";

async function getStoreId(req, res) {
  try {
    const id = req.user.id;
    const result = await vendorService.getStoreId({ id });

    return res
      .status(200)
      .json({ success: true, message: "Mağaza ID getirildi", result });
  } catch (e) {
    console.log(e);

    return res.status(500).json({
      success: false,
      message: "Mağaza ID getirilirken bir hata oluştu",
    });
  }
}

async function getVendor(req, res) {
  try {
    const id = req.user.id;
    const result = await vendorService.getVendor({ id });

    return res
      .status(200)
      .json({ success: true, message: "Satıcı bilgileri getirildi", result });
  } catch (e) {
    console.log(e);

    return res.status(500).json({
      success: false,
      message: "Satıcı bilgileri getirilirken bir hata oluştu",
    });
  }
}

async function updateVendor(req, res) {
  try {
    const id = req.user.id;
    const { firstName, lastName, email, phone } = req.body;
    const result = await vendorService.updateVendor({
      firstName,
      lastName,
      email,
      phone,
      id,
    });

    return res
      .status(200)
      .json({ success: true, message: "Satıcı bilgileri güncellendi", result });
  } catch (e) {
    console.log(e);

    return res.status(500).json({
      success: false,
      message: "Satıcı bilgileri güncellenirken bir hata oluştu",
    });
  }
}

async function getStore(req, res) {
  try {
    const id = req.user.id;
    const result = await vendorService.getStore({ id });

    return res
      .status(200)
      .json({ success: true, message: "Mağaza bilgileri getirildi", result });
  } catch (e) {
    console.log(e);

    return res.status(500).json({
      success: false,
      message: "Mağaza bilgileri getirilirken bir hata oluştu",
    });
  }
}

async function getDashbordStats(req, res) {
  try {
    const storeId = req.params.storeId;
    const result = await vendorService.getDashbordStats({ storeId });

    return res
      .status(200)
      .json({ success: true, message: "Veriler getirildi", result });
  } catch (e) {
    console.log(e);

    return res.status(500).json({
      success: false,
      message: "Veriler getirilirken bir hata oluştu",
    });
  }
}

async function getProductsByStoreId(req, res) {
  try {
    const storeId = req.params.storeId;
    const result = await vendorService.getProductsByStoreId({ storeId });

    return res
      .status(200)
      .json({ success: true, message: "Veriler getirildi", result });
  } catch (e) {
    console.log(e);

    return res.status(500).json({
      success: false,
      message: "Veriler getirilirken bir hata oluştu",
    });
  }
}

async function getProductDetail(req, res) {
  try {
    const id = req.params.id;
    const result = await vendorService.getProductDetail({ id });

    return res
      .status(200)
      .json({ success: true, message: "Ürün verileri getirildi.", result });
  } catch (e) {
    console.log(e);

    return res.status(500).json({
      success: false,
      message: "Veriler getirilirken bir hata oluştu",
    });
  }
}

async function getCategoriesWithSub(req, res) {
  try {
    const categories = await vendorService.getCategoriesWithSub();

    return res
      .status(200)
      .json({ success: true, message: "Kategoriler getirildi.", categories });
  } catch (e) {
    console.log(e);

    return res.status(500).json({
      success: false,
      message: "Kategoriler getirilirken bir sorun oluştu.",
    });
  }
}

async function getOrders(req, res) {
  try {
    const storeId = req.params.storeId;
    const result = await vendorService.getOrders({ storeId });

    return res
      .status(200)
      .json({ success: true, message: "Sipariş bilgileri getirildi.", result });
  } catch (e) {
    console.log(e);

    return res.status(500).json({
      success: false,
      message: "Sipariş bilgileri getirilirken bir hata oluştu.",
    });
  }
}

async function getOrderItems(req, res) {
  try {
    const orderId = req.params.orderId;
    const { storeId } = req.body;
    const result = await vendorService.getOrderItems({ orderId, storeId });

    return res
      .status(200)
      .json({ success: true, message: "Sipariş bilgileri getirildi.", result });
  } catch (e) {
    console.log(e);

    return res.status(500).json({
      success: false,
      message: "Sipariş bilgileri getirilirken bir hata oluştu.",
    });
  }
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
