const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/authMiddleware');
const {
  getConversations,
  getMessages,
  sendMessage,
  markConversationRead,
} = require('../controllers/chatController');

router.use(protect);
router.get('/conversations', getConversations);
router.get('/conversations/:id/messages', getMessages);
router.post('/conversations/:id/messages', sendMessage);
router.post('/conversations/:id/read', markConversationRead);

module.exports = router;
