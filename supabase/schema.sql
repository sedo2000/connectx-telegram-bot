create table if not exists public.users (
  telegram_id bigint primary key,
  username text,
  language text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.inbox_messages (
  id bigint generated always as identity primary key,
  sender_id bigint not null,
  recipient_id bigint,
  telegram_message_id bigint not null,
  content_type text not null default 'other',
  created_at timestamptz not null default now()
);

create table if not exists public.message_sessions (
  sender_id bigint primary key,
  recipient_id bigint not null,
  created_at timestamptz not null default now()
);

create index if not exists inbox_messages_sender_idx on public.inbox_messages(sender_id);
create index if not exists inbox_messages_recipient_idx on public.inbox_messages(recipient_id);

alter table public.users enable row level security;
alter table public.inbox_messages enable row level security;
alter table public.message_sessions enable row level security;
