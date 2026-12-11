const db = require('../config/db');

const q = (sql, params = []) => db.promise().query(sql, params).then(([rows]) => rows);

// GET /quizzes
exports.getQuizList = async (req, res) => {
  try {
    const audienceFilter = req.user.role === 'family' ? "audience IN ('all', 'family')" : "audience = 'all'";
    const quizzes = await q(`SELECT * FROM tbl_quizzes WHERE ${audienceFilter} ORDER BY id ASC`);

    const results = await q('SELECT DISTINCT quiz_id FROM tbl_quiz_results WHERE user_id = ?', [req.user.id]);
    const completedIds = new Set(results.map((r) => r.quiz_id));

    res.json(
      quizzes.map((quiz) => ({
        id: quiz.id,
        title: quiz.title,
        isCompleted: completedIds.has(quiz.id),
        isLocked: !!quiz.prerequisite_id && !completedIds.has(quiz.prerequisite_id),
      })),
    );
  } catch (err) {
    console.error('getQuizList error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /quizzes/:id — options never expose is_correct to the client.
exports.getQuizDetail = async (req, res) => {
  try {
    const [quiz] = await q('SELECT * FROM tbl_quizzes WHERE id = ?', [req.params.id]);
    if (!quiz) return res.status(404).json({ message: 'Quiz not found' });

    const questions = await q(
      'SELECT id, question_text FROM tbl_quiz_questions WHERE quiz_id = ? ORDER BY order_index ASC',
      [req.params.id],
    );
    const questionIds = questions.map((qn) => qn.id);
    const options = questionIds.length
      ? await q(
          `SELECT id, question_id, option_text FROM tbl_quiz_options WHERE question_id IN (${questionIds.map(() => '?').join(',')})`,
          questionIds,
        )
      : [];

    res.json({
      id: quiz.id,
      title: quiz.title,
      durationSeconds: quiz.duration_seconds,
      questions: questions.map((qn) => ({
        id: qn.id,
        text: qn.question_text,
        options: options.filter((o) => o.question_id === qn.id).map((o) => ({ id: o.id, text: o.option_text })),
      })),
    });
  } catch (err) {
    console.error('getQuizDetail error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /quizzes/:id/submit { answers: { [questionId]: optionId } }
exports.submitQuizResult = async (req, res) => {
  const { answers } = req.body;
  if (!answers) return res.status(400).json({ message: 'answers is required' });

  try {
    const questions = await q('SELECT id FROM tbl_quiz_questions WHERE quiz_id = ?', [req.params.id]);
    const correctOptions = questions.length
      ? await q(
          `SELECT question_id, id FROM tbl_quiz_options WHERE is_correct = true AND question_id IN (${questions.map(() => '?').join(',')})`,
          questions.map((qn) => qn.id),
        )
      : [];
    const correctByQuestion = new Map(correctOptions.map((o) => [o.question_id, o.id]));

    const total = questions.length;
    const correctCount = questions.filter((qn) => Number(answers[qn.id]) === correctByQuestion.get(qn.id)).length;
    const score = total ? Math.round((correctCount / total) * 100) : 0;
    const passed = score >= 70;

    await db
      .promise()
      .query(
        'INSERT INTO tbl_quiz_results (quiz_id, user_id, score, correct_count, total, passed) VALUES (?, ?, ?, ?, ?, ?)',
        [req.params.id, req.user.id, score, correctCount, total, passed],
      );

    res.status(201).json({ score, correctCount, total, passed });
  } catch (err) {
    console.error('submitQuizResult error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
