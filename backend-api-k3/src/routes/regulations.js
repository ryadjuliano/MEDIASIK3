const express = require('express');
const router = express.Router();
const { protect, requireRole } = require('../middlewares/authMiddleware');
const {
  getRegulationList,
  getRegulationDetail,
  toggleRegulationBookmark,
  createRegulation,
} = require('../controllers/regulationController');

router.use(protect);
router.get('/', getRegulationList);
router.get('/:id', getRegulationDetail);
router.post('/', requireRole('disnaker', 'super_admin'), createRegulation);
router.post('/:id/bookmark', toggleRegulationBookmark);

module.exports = router;
