const express = require('express');
const router = express.Router();
const {
  registerUser,
  loginUser,
  loginWithPhone,
  getMe,
  firebaseExchange,
  refreshSession,
  logout,
} = require('../controllers/authController');
const { protect } = require('../middlewares/authMiddleware');

// Public — primary mobile app flow
router.post('/login-phone', loginWithPhone);
router.post('/firebase-exchange', firebaseExchange);
router.post('/refresh', refreshSession);

// Public — legacy email/password (kept for backward compatibility)
router.post('/register', registerUser);
router.post('/login', loginUser);

// Private
router.get('/me', protect, getMe);
router.post('/logout', protect, logout);

module.exports = router;
