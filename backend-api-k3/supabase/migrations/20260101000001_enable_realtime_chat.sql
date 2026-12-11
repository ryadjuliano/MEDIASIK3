-- Enables Supabase Realtime on the chat tables so clients can subscribe to
-- new messages via postgres_changes instead of polling. HSE<->Welder chat
-- (previously Firestore-only) now lives in these same tables — see
-- src/utils/hseChat.js and hseChatController.js — so it rides this
-- publication automatically, no separate wiring needed.
alter publication supabase_realtime add table tbl_messages;
alter publication supabase_realtime add table tbl_conversations;
alter publication supabase_realtime add table tbl_conversation_members;

-- REPLICA IDENTITY FULL so UPDATE/DELETE realtime payloads carry the full
-- old row (e.g. tbl_conversation_members.last_read_at changes), not just
-- the primary key — the default identity (PK only) is enough for INSERT
-- but not for diffing updates client-side.
alter table tbl_messages replica identity full;
alter table tbl_conversation_members replica identity full;
