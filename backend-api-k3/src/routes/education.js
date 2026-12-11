const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/authMiddleware');
const {
  getEducationList,
  getEducationDetail,
  getMandatoryReading,
  markEducationRead,
} = require('../controllers/educationController');

router.use(protect);
router.get('/mandatory', getMandatoryReading);
router.get('/:id', getEducationDetail);
router.get('/', getEducationList);
router.post('/:id/read', markEducationRead);

module.exports = router;
