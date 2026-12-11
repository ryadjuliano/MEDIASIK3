const db = require('../config/db');

const q = (sql, params = []) => db.promise().query(sql, params).then(([rows]) => rows);

// GET /chat/conversations?type=direct|group
exports.getConversations = async (req, res) => {
  const type = req.query.type === 'group' ? 'group' : 'direct';

  try {
    const conversations = await q(
      `SELECT c.* FROM tbl_conversations c
       JOIN tbl_conversation_members m ON m.conversation_id = c.id
       WHERE m.user_id = ? AND c.conversation_type = ?
       ORDER BY c.id DESC`,
      [req.user.id, type],
    );

    const items = await Promise.all(
      conversations.map(async (conv) => {
        let name = conv.name;
        let avatar = conv.avatar;

        if (type === 'direct') {
          const [other] = await q(
            `SELECT u.name, u.avatar_url FROM tbl_conversation_members m
             JOIN tbl_users u ON u.id = m.user_id
             WHERE m.conversation_id = ? AND m.user_id != ?`,
            [conv.id, req.user.id],
          );
          name = other?.name || name;
          avatar = other?.avatar_url || avatar;
        }

        const [lastMessage] = await q(
          'SELECT message_text, created_at FROM tbl_messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1',
          [conv.id],
        );
        const [member] = await q('SELECT last_read_at FROM tbl_conversation_members WHERE conversation_id = ? AND user_id = ?', [
          conv.id,
          req.user.id,
        ]);
        const [[{ unreadCount }]] = [
          await q(
            `SELECT COUNT(*) AS unreadCount FROM tbl_messages
             WHERE conversation_id = ? AND sender_id != ? AND created_at > ?`,
            [conv.id, req.user.id, member?.last_read_at || '1970-01-01'],
          ),
        ];

        return {
          id: conv.id,
          name,
          avatar,
          lastMessage: lastMessage?.message_text || '',
          lastMessageAt: lastMessage?.created_at || conv.created_at,
          unreadCount,
        };
      }),
    );

    res.json(items);
  } catch (err) {
    console.error('getConversations error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /chat/conversations/:id/messages
exports.getMessages = async (req, res) => {
  try {
    const rows = await q(
      'SELECT * FROM tbl_messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 50',
      [req.params.id],
    );

    res.json(
      rows.map((m) => ({
        id: m.id,
        senderId: m.sender_id,
        text: m.message_text,
        imageUri: m.image_uri,
        location: m.lat != null ? { latitude: Number(m.lat), longitude: Number(m.lng) } : null,
        createdAt: m.created_at,
      })),
    );
  } catch (err) {
    console.error('getMessages error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /chat/conversations/:id/messages { text, imageUri, location }
exports.sendMessage = async (req, res) => {
  const { text, imageUri, location } = req.body;
  if (!text && !imageUri && !location) {
    return res.status(400).json({ message: 'text, imageUri, or location is required' });
  }

  try {
    const [result] = await db.promise().query(
      'INSERT INTO tbl_messages (conversation_id, sender_id, message_text, image_uri, lat, lng) VALUES (?, ?, ?, ?, ?, ?) RETURNING id',
      [req.params.id, req.user.id, text || null, imageUri || null, location?.latitude || null, location?.longitude || null],
    );

    const [row] = await q('SELECT * FROM tbl_messages WHERE id = ?', [result.insertId]);
    res.status(201).json({
      id: row.id,
      senderId: row.sender_id,
      text: row.message_text,
      imageUri: row.image_uri,
      location: row.lat != null ? { latitude: Number(row.lat), longitude: Number(row.lng) } : null,
      createdAt: row.created_at,
    });
  } catch (err) {
    console.error('sendMessage error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /chat/conversations/:id/read
exports.markConversationRead = async (req, res) => {
  try {
    await db
      .promise()
      .query('UPDATE tbl_conversation_members SET last_read_at = NOW() WHERE conversation_id = ? AND user_id = ?', [
        req.params.id,
        req.user.id,
      ]);
    res.json({ message: 'Marked as read' });
  } catch (err) {
    console.error('markConversationRead error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
