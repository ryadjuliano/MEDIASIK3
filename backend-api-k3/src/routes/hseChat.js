const express = require('express');
const router = express.Router();
const { protect, requireRole } = require('../middlewares/authMiddleware');
const { getContacts, getThreads, startThread, getMessages, sendMessage } = require('../controllers/hseChatController');

router.use(protect);
router.use(requireRole('welder', 'hse'));
router.get('/contacts', getContacts);
router.get('/threads', getThreads);
router.get('/start/:otherUserId', startThread);
router.get('/:chatId/messages', getMessages);
router.post('/:chatId/messages', sendMessage);

module.exports = router;
