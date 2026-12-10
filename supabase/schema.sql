-- ConnectX database schema (safe to run more than once)
create table if not exists public.users (
  telegram_id bigint primary key,
  username text,
  first_name text,
  language text not null default 'en',
  privacy_mode text not null default 'anonymous' check (privacy_mode in ('anonymous','direct')),
  is_blocked boolean not null default false,
  language_selected boolean not null default false,
  pending_recipient_id bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.users add column if not exists username text;
alter table public.users add column if not exists first_name text;
alter table public.users add column if not exists language text not null default 'en';
alter table public.users add column if not exists privacy_mode text not null default 'anonymous';
alter table public.users add column if not exists is_blocked boolean not null default false;
alter table public.users add column if not exists language_selected boolean not null default false;
alter table public.users add column if not exists pending_recipient_id bigint;
alter table public.users add column if not exists created_at timestamptz not null default now();
alter table public.users add column if not exists updated_at timestamptz not null default now();

create table if not exists public.inbox_messages (
  id bigint generated always as identity primary key,
  sender_id bigint not null,
  recipient_id bigint not null,
  telegram_message_id bigint not null,
  content_type text not null default 'other',
  is_anonymous boolean not null default true,
  status text not null default 'delivered',
  created_at timestamptz not null default now()
);
alter table public.inbox_messages add column if not exists recipient_id bigint;
alter table public.inbox_messages add column if not exists content_type text not null default 'other';
alter table public.inbox_messages add column if not exists is_anonymous boolean not null default true;
alter table public.inbox_messages add column if not exists status text not null default 'delivered';
alter table public.inbox_messages add column if not exists created_at timestamptz not null default now();

create table if not exists public.message_sessions (
  sender_id bigint primary key,
  recipient_id bigint not null,
  is_anonymous boolean not null default true,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 minutes')
);
alter table public.message_sessions add column if not exists is_anonymous boolean not null default true;
alter table public.message_sessions add column if not exists expires_at timestamptz not null default (now() + interval '30 minutes');
alter table public.message_sessions add column if not exists created_at timestamptz not null default now();

create table if not exists public.blocked_users (
  owner_id bigint not null,
  blocked_id bigint not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, blocked_id),
  check (owner_id <> blocked_id)
);

create table if not exists public.message_reports (
  id bigint generated always as identity primary key,
  reporter_id bigint not null,
  reported_id bigint not null,
  message_id bigint,
  reason text not null default 'Reported from inbox',
  status text not null default 'open',
  created_at timestamptz not null default now(),
  check (reporter_id <> reported_id)
);
alter table public.message_reports add column if not exists status text not null default 'open';
alter table public.message_reports add column if not exists reason text not null default 'Reported from inbox';

create index if not exists inbox_messages_sender_idx on public.inbox_messages(sender_id);
create index if not exists inbox_messages_recipient_idx on public.inbox_messages(recipient_id);
create index if not exists inbox_messages_created_idx on public.inbox_messages(recipient_id, created_at desc);
create index if not exists message_sessions_recipient_idx on public.message_sessions(recipient_id);
create index if not exists reports_created_idx on public.message_reports(status, created_at desc);

alter table public.users enable row level security;
alter table public.inbox_messages enable row level security;
alter table public.message_sessions enable row level security;
alter table public.blocked_users enable row level security;
alter table public.message_reports enable row level security;


create table if not exists public.welcome_settings (
  owner_id bigint primary key,
  message_text text,
  media_type text check (media_type in ('photo','video','animation','document','audio','voice','video_note','sticker') or media_type is null),
  file_id text,
  caption text,
  updated_at timestamptz not null default now()
);
create table if not exists public.welcome_editors (
  user_id bigint primary key,
  owner_id bigint not null,
  expires_at timestamptz not null
);
create index if not exists welcome_editors_expiry_idx on public.welcome_editors(expires_at);
alter table public.welcome_settings enable row level security;
alter table public.welcome_editors enable row level security;

-- Server-side bot access only. Never expose SUPABASE_SERVICE_ROLE_KEY to clients.

-- Owner moderation: muted users and pending admin input actions
create table if not exists public.muted_users (
  owner_id bigint not null,
  muted_id bigint not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, muted_id),
  check (owner_id <> muted_id)
);
create table if not exists public.admin_action_sessions (
  admin_id bigint primary key,
  action text not null check (action in ('block','unblock','mute','unmute')),
  expires_at timestamptz not null
);
create index if not exists muted_users_owner_idx on public.muted_users(owner_id, created_at desc);
alter table public.muted_users enable row level security;
alter table public.admin_action_sessions enable row level security;

-- Blueberry confessions, games, questions and start-menu deduplication
alter table public.users add column if not exists last_start_message_id bigint;
alter table public.users add column if not exists last_start_at timestamptz;

create table if not exists public.blueberry_questions (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('question','challenge')),
  body text not null,
  active boolean not null default true,
  created_by bigint not null,
  created_at timestamptz not null default now()
);
create index if not exists blueberry_questions_kind_active_idx
  on public.blueberry_questions(kind, active, created_at desc);

create table if not exists public.admin_content_sessions (
  admin_id bigint primary key,
  action text not null check (action in ('add_question','add_challenge')),
  expires_at timestamptz not null
);
alter table public.blueberry_questions enable row level security;
alter table public.admin_content_sessions enable row level security;

-- Personal anonymous confession deep links
alter table public.users add column if not exists confession_code text;
alter table public.users add column if not exists pending_confession boolean not null default false;
create unique index if not exists users_confession_code_unique on public.users(confession_code) where confession_code is not null;

-- Automatic cleanup for bot-authored messages (scheduled by Vercel Cron)
create table if not exists public.message_cleanup_jobs (
  id bigint generated always as identity primary key,
  chat_id bigint not null,
  message_id bigint not null,
  delete_after timestamptz not null,
  created_at timestamptz not null default now(),
  unique(chat_id,message_id)
);
create index if not exists message_cleanup_jobs_due_idx on public.message_cleanup_jobs(delete_after);
alter table public.message_cleanup_jobs enable row level security;


-- ConnectX community and advanced inbox extensions
alter table public.inbox_messages
  add column if not exists thread_id bigint,
  add column if not exists category text not null default 'general',
  add column if not exists pinned_at timestamptz,
  add column if not exists body_text text,
  add column if not exists updated_at timestamptz not null default now();
create table if not exists public.community_posts (
 id bigint generated always as identity primary key,
 kind text not null check (kind in ('daily_question','confession','featured_message','challenge','poll')),
 body text not null,
 created_by bigint not null,
 active boolean not null default true,
 featured_until timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.community_replies (
 id bigint generated always as identity primary key,
 post_id bigint not null references public.community_posts(id) on delete cascade,
 user_id bigint not null,
 body text not null,
 anonymous boolean not null default true,
 created_at timestamptz not null default now()
);
create table if not exists public.community_polls (
 id bigint generated always as identity primary key,
 post_id bigint not null unique references public.community_posts(id) on delete cascade,
 closes_at timestamptz,
 multiple_choice boolean not null default false
);
create table if not exists public.community_poll_options (
 id bigint generated always as identity primary key,
 poll_id bigint not null references public.community_polls(id) on delete cascade,
 label text not null,
 unique(poll_id,label)
);
create table if not exists public.community_poll_votes (
 poll_id bigint not null references public.community_polls(id) on delete cascade,
 option_id bigint not null references public.community_poll_options(id) on delete cascade,
 user_id bigint not null,
 created_at timestamptz not null default now(),
 primary key(poll_id,option_id,user_id)
);
create table if not exists public.inbox_threads (
 id bigint generated always as identity primary key,
 owner_id bigint not null,
 sender_id bigint not null,
 subject text,
 category text not null default 'general',
 status text not null default 'new' check(status in ('new','answered','archived')),
 is_anonymous boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
do $$ begin
 if not exists (select 1 from pg_constraint where conname='inbox_messages_thread_fk') then
  alter table public.inbox_messages add constraint inbox_messages_thread_fk foreign key(thread_id) references public.inbox_threads(id) on delete set null;
 end if;
end $$;
create table if not exists public.community_sessions (
 user_id bigint primary key,
 action text not null check(action in ('reply_question','send_confession','create_question','create_poll','create_challenge')),
 post_id bigint,
 expires_at timestamptz not null default now()+interval '30 minutes'
);
create index if not exists community_posts_feed_idx on public.community_posts(active,created_at desc);
create index if not exists community_replies_post_idx on public.community_replies(post_id,created_at);
create index if not exists community_poll_votes_option_idx on public.community_poll_votes(option_id);
create index if not exists inbox_threads_owner_updated_idx on public.inbox_threads(owner_id,status,updated_at desc);
create index if not exists inbox_messages_thread_idx on public.inbox_messages(thread_id,created_at);
alter table public.community_posts enable row level security;
alter table public.community_replies enable row level security;
alter table public.community_polls enable row level security;
alter table public.community_poll_options enable row level security;
alter table public.community_poll_votes enable row level security;
alter table public.inbox_threads enable row level security;
alter table public.community_sessions enable row level security;
