const express = require('express');
const router = express.Router();
const { protect, requireRole } = require('../middlewares/authMiddleware');
const {
  getIncidentHistory,
  getIncidentDetail,
  getIncidentCategories,
  createIncident,
  updateIncidentStatus,
  escalateIncident,
} = require('../controllers/incidentController');

router.use(protect);
router.get('/', getIncidentHistory);
router.get('/categories', getIncidentCategories);
router.get('/:id', getIncidentDetail);
router.post('/', createIncident);
router.put('/:id/status', requireRole('hse', 'disnaker', 'super_admin'), updateIncidentStatus);
router.put('/:id/escalate', requireRole('hse', 'super_admin'), escalateIncident);

module.exports = router;
