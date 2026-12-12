const express = require('express');
const router = express.Router();
const { protect, requireRole } = require('../middlewares/authMiddleware');
const { getMyTemplates } = require('../controllers/chatTemplateController');

router.use(protect);
router.get('/', requireRole('welder', 'family'), getMyTemplates);

module.exports = router;
