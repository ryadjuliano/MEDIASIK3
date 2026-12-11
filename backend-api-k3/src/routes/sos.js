const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/authMiddleware');
const {
  getActiveSos,
  getSosDetail,
  getSosHistory,
  createSos,
  getEmergencyTypes,
} = require('../controllers/sosController');

router.use(protect);
router.get('/active', getActiveSos);
router.get('/history', getSosHistory);
router.get('/emergency-types', getEmergencyTypes);
router.get('/:id', getSosDetail);
router.post('/', createSos);

module.exports = router;
