// Shared helpers for welder<->HSE chat, used by hseChatController.js (the
// welder/HSE-facing endpoints) and adminController.js (super_admin
// monitoring). HSE threads are just regular 'direct' conversations in
// tbl_conversations/tbl_conversation_members/tbl_messages — the same tables
// chatController.js uses — so they ride the same Supabase Realtime
// publication for free instead of needing a separate Firestore collection.
//
// The mobile app already addresses a thread by a "<welderId>_<hseId>"
// chatId string (previously the Firestore doc id) — kept as the public
// chatId here too so the client needed zero changes for this migration.
const db = require('../config/db');

const q = (sql, params = []) => db.promise().query(sql, params).then(([rows]) => rows);

const chatIdFor = (welderId, hseId) => `${welderId}_${hseId}`;

function parseChatId(chatId) {
  const [welderId, hseId] = String(chatId).split('_').map(Number);
  return { welderId, hseId };
}

// The direct conversation with exactly these two members, if one exists.
async function findConversationId(userIdA, userIdB) {
  const rows = await q(
    `SELECT c.id FROM tbl_conversations c
     WHERE c.conversation_type = 'direct'
       AND EXISTS (SELECT 1 FROM tbl_conversation_members m1 WHERE m1.conversation_id = c.id AND m1.user_id = ?)
       AND EXISTS (SELECT 1 FROM tbl_conversation_members m2 WHERE m2.conversation_id = c.id AND m2.user_id = ?)
       AND (SELECT COUNT(*) FROM tbl_conversation_members m WHERE m.conversation_id = c.id) = 2`,
    [userIdA, userIdB],
  );
  return rows[0]?.id ?? null;
}

async function findOrCreateConversation(welderId, hseId) {
  const existingId = await findConversationId(welderId, hseId);
  if (existingId) return existingId;

  const [result] = await db
    .promise()
    .query("INSERT INTO tbl_conversations (conversation_type) VALUES ('direct') RETURNING id");
  const conversationId = result.insertId;
  await db
    .promise()
    .query('INSERT INTO tbl_conversation_members (conversation_id, user_id) VALUES (?, ?), (?, ?)', [
      conversationId,
      welderId,
      conversationId,
      hseId,
    ]);
  return conversationId;
}

// Resolves a "<welderId>_<hseId>" chatId to its backing conversation —
// returns null if that pair has never started a thread (getMessages/
// sendMessage should 404 rather than silently create one; only startThread creates).
async function resolveChatId(chatId) {
  const { welderId, hseId } = parseChatId(chatId);
  if (!welderId || !hseId) return null;
  const conversationId = await findConversationId(welderId, hseId);
  if (!conversationId) return null;
  return { conversationId, welderId, hseId };
}

module.exports = { q, chatIdFor, parseChatId, findOrCreateConversation, resolveChatId };
