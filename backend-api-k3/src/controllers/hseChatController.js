const db = require('../config/db');
const { sendPushToUsers } = require('../utils/pushNotifications');
const { q, chatIdFor, findOrCreateConversation, resolveChatId } = require('../utils/hseChat');

// Who each role may chat with. Thread chatId is always "<welderId>_<otherId>",
// where the other side is an HSE officer or a family member.
const CONTACT_ROLES = { welder: ['hse', 'family'], hse: ['welder'], family: ['welder'] };

// GET /hse-chat/contacts — welder sees HSE officers, HSE sees welders. Either
// side can start a new thread with anyone from this list.
exports.getContacts = async (req, res) => {
  const targetRoles = CONTACT_ROLES[req.user.role];
  if (!targetRoles) return res.status(403).json({ message: 'Role tidak didukung untuk chat ini' });

  try {
    const rows = await q(
      "SELECT id, name, role FROM tbl_users WHERE role IN (?) AND account_status = 'active' ORDER BY name ASC",
      [targetRoles],
    );
    res.json({ items: rows });
  } catch (err) {
    console.error('getContacts error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /hse-chat/threads — every chat thread the current user is part of.
exports.getThreads = async (req, res) => {
  const role = req.user.role;
  const targetRoles = CONTACT_ROLES[role];
  if (!targetRoles) return res.status(403).json({ message: 'Role tidak didukung untuk chat ini' });

  try {
    const rows = await q(
      `SELECT other.id AS other_id, other.name AS other_name, other.role AS other_role,
              lm.message_text AS last_message, lm.created_at AS last_message_at
       FROM tbl_conversations c
       JOIN tbl_conversation_members mine ON mine.conversation_id = c.id AND mine.user_id = ?
       JOIN tbl_conversation_members om ON om.conversation_id = c.id AND om.user_id != ?
       JOIN tbl_users other ON other.id = om.user_id AND other.role IN (?)
       LEFT JOIN LATERAL (
         SELECT message_text, created_at FROM tbl_messages
         WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1
       ) lm ON true
       WHERE c.conversation_type = 'direct'
       ORDER BY lm.created_at DESC NULLS LAST`,
      [req.user.id, req.user.id, targetRoles],
    );

    const items = rows.map((r) => ({
      chatId: role === 'welder' ? chatIdFor(req.user.id, r.other_id) : chatIdFor(r.other_id, req.user.id),
      otherUserId: r.other_id,
      otherUserRole: r.other_role,
      otherUserName: r.other_name,
      lastMessage: r.last_message || null,
      lastMessageAt: r.last_message_at || null,
    }));

    res.json({ items });
  } catch (err) {
    console.error('getThreads error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /hse-chat/start/:otherUserId — get-or-create the thread with a specific
// contact, returns its chatId so the client can navigate straight to it.
exports.startThread = async (req, res) => {
  const role = req.user.role;
  const targetRoles = CONTACT_ROLES[role];
  if (!targetRoles) return res.status(403).json({ message: 'Role tidak didukung untuk chat ini' });

  const otherUserId = Number(req.params.otherUserId);

  try {
    const [otherUser] = await q('SELECT id, name, role FROM tbl_users WHERE id = ?', [otherUserId]);
    if (!otherUser || !targetRoles.includes(otherUser.role)) {
      return res.status(404).json({ message: 'Pengguna tidak ditemukan' });
    }

    const welderId = role === 'welder' ? req.user.id : otherUserId;
    const otherSideId = role === 'welder' ? otherUserId : req.user.id;
    await findOrCreateConversation(welderId, otherSideId);

    res.json({ chatId: chatIdFor(welderId, otherSideId) });
  } catch (err) {
    console.error('startThread error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /hse-chat/:chatId/messages — the mobile client can poll this or (once
// migrated) subscribe to tbl_messages via Supabase Realtime filtered on
// conversation_id, since both this table and tbl_conversation_members are
// now in the supabase_realtime publication.
exports.getMessages = async (req, res) => {
  try {
    const resolved = await resolveChatId(req.params.chatId);
    if (!resolved) return res.status(404).json({ message: 'Chat not found' });
    if (resolved.welderId !== req.user.id && resolved.hseId !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    const rows = await q(
      `SELECT m.*, u.name AS sender_name FROM tbl_messages m
       JOIN tbl_users u ON u.id = m.sender_id
       WHERE m.conversation_id = ?
       ORDER BY m.created_at DESC LIMIT 100`,
      [resolved.conversationId],
    );

    const items = rows.reverse().map((m) => ({
      id: m.id,
      senderId: m.sender_id,
      senderName: m.sender_name,
      text: m.message_text,
      createdAt: m.created_at,
    }));

    res.json({ items });
  } catch (err) {
    console.error('getMessages error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /hse-chat/:chatId/messages { text }
exports.sendMessage = async (req, res) => {
  const { text } = req.body;
  if (!text?.trim()) return res.status(400).json({ message: 'text is required' });

  try {
    if (!CONTACT_ROLES[req.user.role]) {
      return res.status(403).json({ message: 'Role tidak didukung untuk chat ini' });
    }

    const resolved = await resolveChatId(req.params.chatId);
    if (!resolved) return res.status(404).json({ message: 'Chat not found' });
    if (resolved.welderId !== req.user.id && resolved.hseId !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    const trimmed = text.trim();
    const [result] = await db
      .promise()
      .query('INSERT INTO tbl_messages (conversation_id, sender_id, message_text) VALUES (?, ?, ?) RETURNING id', [
        resolved.conversationId,
        req.user.id,
        trimmed,
      ]);

    const [row] = await q('SELECT created_at FROM tbl_messages WHERE id = ?', [result.insertId]);
    res.status(201).json({
      id: result.insertId,
      senderId: req.user.id,
      senderName: req.user.name,
      text: trimmed,
      createdAt: row.created_at,
    });

    // Fire-and-forget: push to whichever side of the chat didn't just send it.
    const otherUserId = resolved.welderId === req.user.id ? resolved.hseId : resolved.welderId;
    sendPushToUsers(
      [otherUserId],
      {
        title: req.user.name,
        body: trimmed.length > 100 ? `${trimmed.slice(0, 100)}...` : trimmed,
        data: { screen: 'HseWelderChatRoom', chatId: req.params.chatId, title: req.user.name },
      },
      'chat_messages',
    ).catch((err) => console.error('sendMessage push error:', err.message));
  } catch (err) {
    console.error('sendMessage error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
