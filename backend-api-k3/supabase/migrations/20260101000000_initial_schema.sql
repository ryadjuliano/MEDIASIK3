-- MediasiK3 initial schema for Supabase (Postgres) — ported 1:1 from the
-- live MySQL schema (27 tables, dumped via SHOW CREATE TABLE). Excludes
-- tb_content and tbl_dialog: both 0 rows and unreferenced by any controller.
--
-- Type mapping applied throughout:
--   int AUTO_INCREMENT PK -> integer generated always as identity primary key
--   tinyint(1)            -> boolean
--   datetime              -> timestamptz (default now())
--   decimal(m,n)          -> numeric(m,n)
--   json                  -> jsonb
--   MySQL `KEY` (non-unique index) -> separate CREATE INDEX statement
--
-- tbl_users <-> tbl_companies has a circular FK in the original schema
-- (company_id on users, hse_id on companies) — resolved the same way the
-- original migrations did: create tbl_users without company_id, create
-- tbl_companies, then ALTER tbl_users to add the column + FK.

-- ── shared updated_at trigger (MySQL's "ON UPDATE CURRENT_TIMESTAMP") ──────
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- ── categories (unchanged since before migration 001) ──────────────────────
create table tbl_categories (
  id serial primary key,
  name text not null,
  description text not null
);

-- ── users (base shape; company_id added below after tbl_companies exists) ──
create table tbl_users (
  id serial primary key,
  name text not null,
  email text,
  phone text not null,
  role varchar(20) not null default 'welder',
  account_status varchar(20) not null default 'active',
  firebase_uid varchar(128) unique,
  avatar_url text,
  password varchar(255),
  status integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz default now()
);

create trigger trg_users_updated_at
  before update on tbl_users
  for each row execute function set_updated_at();

-- ── companies (depends on tbl_users via hse_id) ─────────────────────────────
create table tbl_companies (
  id serial primary key,
  name varchar(150) not null,
  hse_id integer not null references tbl_users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint uniq_company_per_hse unique (hse_id, name)
);

alter table tbl_users
  add column company_id integer references tbl_companies(id) on delete set null;

create index idx_users_company_id on tbl_users(company_id);

-- ── threats (education/regulation content; base + module fields) ───────────
create table tbl_threats (
  id serial primary key,
  category_id integer not null references tbl_categories(id),
  module varchar(20) not null default 'education',
  content_type varchar(20) not null default 'article',
  video_url text,
  pdf_url text,
  read_time integer,
  is_mandatory boolean not null default false,
  user_id text,
  title text,
  description text,
  views integer,
  image text,
  video text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create trigger trg_threats_updated_at
  before update on tbl_threats
  for each row execute function set_updated_at();

-- ── APD (PPE) checklist ──────────────────────────────────────────────────
create table tbl_apd_checklist (
  id serial primary key,
  user_id integer not null references tbl_users(id) on delete cascade,
  checklist_date date not null,
  items jsonb not null,
  is_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uniq_apd_user_date unique (user_id, checklist_date)
);

create trigger trg_apd_checklist_updated_at
  before update on tbl_apd_checklist
  for each row execute function set_updated_at();

-- ── attendance ───────────────────────────────────────────────────────────
create table tbl_attendance (
  id serial primary key,
  user_id integer not null references tbl_users(id) on delete cascade,
  attendance_date date not null,
  checkin_time timestamptz,
  checkin_lat numeric(10,7),
  checkin_lng numeric(10,7),
  checkin_accuracy numeric(6,2),
  checkin_image text,
  checkout_time timestamptz,
  checkout_lat numeric(10,7),
  checkout_lng numeric(10,7),
  checkout_accuracy numeric(6,2),
  checkout_image text,
  created_at timestamptz not null default now(),
  constraint uniq_attendance_user_date unique (user_id, attendance_date)
);

-- ── SOS emergency ────────────────────────────────────────────────────────
create table tbl_sos (
  id serial primary key,
  user_id integer not null references tbl_users(id) on delete cascade,
  lat numeric(10,7) not null,
  lng numeric(10,7) not null,
  accuracy numeric(6,2),
  note text,
  emergency_type varchar(30),
  status varchar(20) not null default 'active',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index idx_sos_user_id on tbl_sos(user_id);

create table tbl_sos_timeline (
  id serial primary key,
  sos_id integer not null references tbl_sos(id) on delete cascade,
  label varchar(255) not null,
  icon varchar(50),
  created_at timestamptz not null default now()
);

create index idx_sos_timeline_sos_id on tbl_sos_timeline(sos_id);

-- ── incident report ──────────────────────────────────────────────────────
create table tbl_report (
  id serial primary key,
  user_id integer not null references tbl_users(id) on delete cascade,
  type_incident varchar(50) not null,
  location_detail varchar(255),
  body_part_affected varchar(100),
  severity_level varchar(20) not null,
  description text not null,
  first_aid_action text,
  lat numeric(10,7),
  lng numeric(10,7),
  image_loc text,
  status varchar(20) not null default 'reported',
  escalated_to_disnaker boolean not null default false,
  time_incident timestamptz not null,
  created_at timestamptz not null default now(),
  updated_by integer
);

create index idx_report_user_id on tbl_report(user_id);

create table tbl_report_timeline (
  id serial primary key,
  report_id integer not null references tbl_report(id) on delete cascade,
  label varchar(255) not null,
  created_at timestamptz not null default now()
);

create index idx_report_timeline_report_id on tbl_report_timeline(report_id);

-- ── content reads / bookmarks (education + regulation) ──────────────────
create table tbl_content_reads (
  id serial primary key,
  content_id integer not null references tbl_threats(id) on delete cascade,
  user_id integer not null references tbl_users(id) on delete cascade,
  read_at timestamptz not null default now(),
  constraint uniq_content_reads_content_user unique (content_id, user_id)
);

create index idx_content_reads_user_id on tbl_content_reads(user_id);

create table tbl_content_bookmarks (
  id serial primary key,
  content_id integer not null references tbl_threats(id) on delete cascade,
  user_id integer not null references tbl_users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint uniq_content_bookmarks_content_user unique (content_id, user_id)
);

create index idx_content_bookmarks_user_id on tbl_content_bookmarks(user_id);

-- ── briefing ─────────────────────────────────────────────────────────────
create table tbl_briefings (
  id serial primary key,
  title varchar(255) not null,
  content text,
  audio_url text,
  scheduled_at timestamptz not null,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

create table tbl_briefing_acknowledgements (
  id serial primary key,
  briefing_id integer not null references tbl_briefings(id) on delete cascade,
  user_id integer not null references tbl_users(id) on delete cascade,
  acknowledged_at timestamptz not null default now(),
  constraint uniq_briefing_user unique (briefing_id, user_id)
);

create index idx_briefing_ack_user_id on tbl_briefing_acknowledgements(user_id);

-- ── quiz ─────────────────────────────────────────────────────────────────
create table tbl_quizzes (
  id serial primary key,
  title varchar(255) not null,
  duration_seconds integer not null default 300,
  prerequisite_id integer references tbl_quizzes(id) on delete set null,
  audience varchar(20) not null default 'all',
  created_at timestamptz not null default now()
);

create index idx_quizzes_prerequisite_id on tbl_quizzes(prerequisite_id);

create table tbl_quiz_questions (
  id serial primary key,
  quiz_id integer not null references tbl_quizzes(id) on delete cascade,
  question_text text not null,
  order_index integer not null default 0
);

create index idx_quiz_questions_quiz_id on tbl_quiz_questions(quiz_id);

create table tbl_quiz_options (
  id serial primary key,
  question_id integer not null references tbl_quiz_questions(id) on delete cascade,
  option_text text not null,
  is_correct boolean not null default false
);

create index idx_quiz_options_question_id on tbl_quiz_options(question_id);

create table tbl_quiz_results (
  id serial primary key,
  quiz_id integer not null references tbl_quizzes(id) on delete cascade,
  user_id integer not null references tbl_users(id) on delete cascade,
  score integer not null,
  correct_count integer not null,
  total integer not null,
  passed boolean not null,
  created_at timestamptz not null default now()
);

create index idx_quiz_results_quiz_id on tbl_quiz_results(quiz_id);
create index idx_quiz_results_user_id on tbl_quiz_results(user_id);

-- ── chat ─────────────────────────────────────────────────────────────────
create table tbl_conversations (
  id serial primary key,
  conversation_type varchar(10) not null default 'direct',
  name varchar(255),
  avatar text,
  created_at timestamptz not null default now()
);

create table tbl_conversation_members (
  id serial primary key,
  conversation_id integer not null references tbl_conversations(id) on delete cascade,
  user_id integer not null references tbl_users(id) on delete cascade,
  last_read_at timestamptz,
  constraint uniq_conversation_user unique (conversation_id, user_id)
);

create index idx_conv_members_user_id on tbl_conversation_members(user_id);

create table tbl_messages (
  id serial primary key,
  conversation_id integer not null references tbl_conversations(id) on delete cascade,
  sender_id integer not null references tbl_users(id) on delete cascade,
  message_text text,
  image_uri text,
  lat numeric(10,7),
  lng numeric(10,7),
  created_at timestamptz not null default now()
);

create index idx_messages_conversation_id on tbl_messages(conversation_id);
create index idx_messages_sender_id on tbl_messages(sender_id);

-- ── marketplace ──────────────────────────────────────────────────────────
create table tbl_products (
  id serial primary key,
  name varchar(255) not null,
  description text,
  price numeric(12,2) not null,
  image text,
  recommended_for text,
  comparison_specs jsonb,
  created_at timestamptz not null default now()
);

create table tbl_orders (
  id serial primary key,
  user_id integer not null references tbl_users(id) on delete cascade,
  total numeric(12,2) not null,
  shipping_address text not null,
  status varchar(20) not null default 'processing',
  payment_due_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_orders_user_id on tbl_orders(user_id);

create table tbl_order_items (
  id serial primary key,
  order_id integer not null references tbl_orders(id) on delete cascade,
  product_id integer references tbl_products(id) on delete set null,
  name varchar(255) not null,
  price numeric(12,2) not null,
  qty integer not null default 1
);

create index idx_order_items_order_id on tbl_order_items(order_id);
create index idx_order_items_product_id on tbl_order_items(product_id);

-- ── auth support ─────────────────────────────────────────────────────────
create table tbl_refresh_tokens (
  id serial primary key,
  user_id integer not null references tbl_users(id) on delete cascade,
  token varchar(512) not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index idx_refresh_tokens_user_id on tbl_refresh_tokens(user_id);

create table tbl_notification_settings (
  user_id integer primary key references tbl_users(id) on delete cascade,
  sos_alerts boolean not null default true,
  briefing_reminders boolean not null default true,
  attendance_reminders boolean not null default true,
  chat_messages boolean not null default true,
  regulation_updates boolean not null default true
);

create table tbl_device_tokens (
  id serial primary key,
  user_id integer not null references tbl_users(id) on delete cascade,
  fcm_token varchar(255) not null unique,
  platform varchar(20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_device_tokens_user_id on tbl_device_tokens(user_id);

create trigger trg_device_tokens_updated_at
  before update on tbl_device_tokens
  for each row execute function set_updated_at();
