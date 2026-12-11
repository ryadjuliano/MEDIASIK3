const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/authMiddleware');
const {
  getProducts,
  getProductDetail,
  getOrderHistory,
  getOrderDetail,
  checkout,
} = require('../controllers/marketplaceController');

router.use(protect);
router.get('/products', getProducts);
router.get('/products/:id', getProductDetail);
router.get('/orders', getOrderHistory);
router.get('/orders/:id', getOrderDetail);
router.post('/checkout', checkout);

module.exports = router;
