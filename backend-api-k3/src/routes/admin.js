const express = require('express');
const router = express.Router();
const { protect, requireRole } = require('../middlewares/authMiddleware');
const {
  getUsers,
  createUser,
  updateUser,
  getAllSos,
  resolveSos,
  getAllAttendance,
  getAllProducts,
  createProduct,
  updateProduct,
  getAllOrders,
  updateOrderStatus,
  getAllChatThreads,
  getChatThreadMessages,
  getRecentActivity,
} = require('../controllers/adminController');
const {
  getAllTemplates,
  createTemplate,
  updateTemplate,
  deleteTemplate,
} = require('../controllers/chatTemplateController');
const { getCompanies, createCompany } = require('../controllers/companyController');

router.use(protect);
router.get('/companies', requireRole('super_admin', 'hse'), getCompanies);
router.post('/companies', requireRole('super_admin', 'hse'), createCompany);
router.get('/users', requireRole('super_admin', 'hse'), getUsers);
router.post('/users', requireRole('super_admin', 'hse'), createUser);
router.put('/users/:id', requireRole('super_admin', 'hse'), updateUser);
router.get('/sos', requireRole('super_admin', 'hse'), getAllSos);
router.put('/sos/:id/resolve', requireRole('super_admin', 'hse'), resolveSos);
router.get('/attendance', requireRole('super_admin', 'hse'), getAllAttendance);
router.get('/notifications', requireRole('super_admin', 'hse'), getRecentActivity);
router.get('/products', requireRole('super_admin'), getAllProducts);
router.post('/products', requireRole('super_admin'), createProduct);
router.put('/products/:id', requireRole('super_admin'), updateProduct);
router.get('/orders', requireRole('super_admin'), getAllOrders);
router.put('/orders/:id/status', requireRole('super_admin'), updateOrderStatus);
router.get('/chats', requireRole('super_admin'), getAllChatThreads);
router.get('/chats/:chatId/messages', requireRole('super_admin'), getChatThreadMessages);
router.get('/chat-templates', requireRole('super_admin'), getAllTemplates);
router.post('/chat-templates', requireRole('super_admin'), createTemplate);
router.put('/chat-templates/:id', requireRole('super_admin'), updateTemplate);
router.delete('/chat-templates/:id', requireRole('super_admin'), deleteTemplate);

module.exports = router;
