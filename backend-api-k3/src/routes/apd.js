const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/authMiddleware');
const { getTodayApdChecklist, submitApdChecklist } = require('../controllers/apdController');

router.use(protect);
router.get('/today', getTodayApdChecklist);
router.post('/checklist', submitApdChecklist);

module.exports = router;
