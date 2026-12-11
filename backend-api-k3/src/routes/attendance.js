const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/authMiddleware');
const {
  getTodayAttendance,
  getAttendanceHistory,
  getAttendanceDetail,
  checkIn,
  checkOut,
} = require('../controllers/attendanceController');

router.use(protect);
router.get('/today', getTodayAttendance);
router.get('/history', getAttendanceHistory);
router.get('/:id', getAttendanceDetail);
router.post('/check-in', checkIn);
router.post('/check-out', checkOut);

module.exports = router;
