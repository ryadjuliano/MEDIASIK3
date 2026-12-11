const express = require('express');
const router = express.Router();
const { protect, requireRole } = require('../middlewares/authMiddleware');
const {
  getBriefings,
  getBriefingDetail,
  acknowledgeBriefing,
  createBriefing,
} = require('../controllers/briefingController');

router.use(protect);
router.get('/', getBriefings);
router.get('/:id', getBriefingDetail);
router.post('/', requireRole('hse', 'super_admin'), createBriefing);
router.post('/:id/acknowledge', acknowledgeBriefing);

module.exports = router;
