const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/authMiddleware');
const {
  updateProfile,
  changePassword,
  getNotificationSettings,
  updateNotificationSettings,
  registerDeviceToken,
} = require('../controllers/profileController');

router.use(protect);
router.put('/', updateProfile);
router.post('/change-password', changePassword);
router.get('/notification-settings', getNotificationSettings);
router.put('/notification-settings', updateNotificationSettings);
router.post('/device-token', registerDeviceToken);

module.exports = router;
