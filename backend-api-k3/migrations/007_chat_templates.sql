-- Quick-reply chat templates managed by super admin. Mobile (welder/family)
-- picks one and sends it as a regular chat message.
create table tbl_chat_templates (
  id serial primary key,
  text text not null,
  audience varchar(20) not null default 'all' check (audience in ('all', 'welder', 'family')),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_chat_templates_updated_at
  before update on tbl_chat_templates
  for each row execute function set_updated_at();

insert into tbl_chat_templates (text, audience, sort_order) values
  ('Jangan lupa pakai APD ya, Pak', 'family', 1),
  ('Hati-hati di tempat kerja ya, Pak', 'family', 2),
  ('Sudah makan siang belum, Pak?', 'family', 3),
  ('Sudah sampai di tempat kerja', 'welder', 1),
  ('Aku aman, jangan khawatir', 'welder', 2),
  ('Nanti kabari lagi ya', 'all', 3);
