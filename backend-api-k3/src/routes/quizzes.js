const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/authMiddleware');
const { getQuizList, getQuizDetail, submitQuizResult } = require('../controllers/quizController');

router.use(protect);
router.get('/', getQuizList);
router.get('/:id', getQuizDetail);
router.post('/:id/submit', submitQuizResult);

module.exports = router;
