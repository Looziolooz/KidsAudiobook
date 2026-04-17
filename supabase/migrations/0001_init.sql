-- KidsAudiobook — initial schema with Row Level Security
-- Apply via: supabase db push   (or paste in the Supabase SQL editor)

-- === Extensions ===============================================================
create extension if not exists "pgcrypto";

-- === Enums ====================================================================
do $$ begin
  create type book_status   as enum ('draft','generating','complete','error');
exception when duplicate_object then null; end $$;

do $$ begin
  create type export_status as enum ('pending','generating','ready','error');
exception when duplicate_object then null; end $$;

do $$ begin
  create type export_type   as enum (
    'pdf_small','pdf_medium','pdf_large','epub',
    'video_youtube','video_tiktok','video_instagram'
  );
exception when duplicate_object then null; end $$;

-- === Books ====================================================================
create table if not exists public.books (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  title           text not null,
  author          text not null,
  target_age      text not null,
  primary_language text not null,
  languages       text[] not null default '{}',
  cover_style     text not null,
  narrator_gender text not null,
  visual_bible    jsonb,
  cover_url       text,
  status          book_status not null default 'draft',
  error_message   text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists books_user_id_idx on public.books(user_id);
create index if not exists books_status_idx  on public.books(status);

-- === Pages ====================================================================
create table if not exists public.pages (
  id               uuid primary key default gen_random_uuid(),
  book_id          uuid not null references public.books(id) on delete cascade,
  page_number      int  not null,
  raw_text         text not null default '',
  notes            text,
  story_data       jsonb,                -- Record<Language, StoryData>
  image_prompt     text,
  image_url        text,
  audio_urls       jsonb,                -- Record<Language, string>
  audio_timestamps jsonb,                -- Record<Language, AudioTimestamp[]>
  mood             text,
  created_at       timestamptz not null default now(),
  unique (book_id, page_number)
);

create index if not exists pages_book_id_idx on public.pages(book_id);

-- === Exports ==================================================================
create table if not exists public.exports (
  id          uuid primary key default gen_random_uuid(),
  book_id     uuid not null references public.books(id) on delete cascade,
  type        export_type not null,
  language    text,
  url         text,
  size_bytes  bigint,
  status      export_status not null default 'pending',
  created_at  timestamptz not null default now(),
  expires_at  timestamptz
);

create index if not exists exports_book_id_idx on public.exports(book_id);

-- === Social kits ==============================================================
create table if not exists public.social_kits (
  id          uuid primary key default gen_random_uuid(),
  book_id     uuid not null references public.books(id) on delete cascade,
  platform    text not null,
  asset_urls  jsonb not null default '{}',
  captions    jsonb not null default '{}',
  hashtags    jsonb not null default '{}',
  created_at  timestamptz not null default now()
);

create index if not exists social_kits_book_id_idx on public.social_kits(book_id);

-- === updated_at trigger =======================================================
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at := now(); return new; end; $$;

drop trigger if exists books_set_updated_at on public.books;
create trigger books_set_updated_at
  before update on public.books
  for each row execute function public.set_updated_at();

-- === Row Level Security =======================================================
alter table public.books       enable row level security;
alter table public.pages       enable row level security;
alter table public.exports     enable row level security;
alter table public.social_kits enable row level security;

-- books: owner-only
drop policy if exists books_owner_all on public.books;
create policy books_owner_all on public.books
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- pages: access follows owning book
drop policy if exists pages_owner_all on public.pages;
create policy pages_owner_all on public.pages
  for all using (
    exists (select 1 from public.books b where b.id = pages.book_id and b.user_id = auth.uid())
  )
  with check (
    exists (select 1 from public.books b where b.id = pages.book_id and b.user_id = auth.uid())
  );

-- exports: access follows owning book
drop policy if exists exports_owner_all on public.exports;
create policy exports_owner_all on public.exports
  for all using (
    exists (select 1 from public.books b where b.id = exports.book_id and b.user_id = auth.uid())
  )
  with check (
    exists (select 1 from public.books b where b.id = exports.book_id and b.user_id = auth.uid())
  );

-- social_kits: access follows owning book
drop policy if exists social_kits_owner_all on public.social_kits;
create policy social_kits_owner_all on public.social_kits
  for all using (
    exists (select 1 from public.books b where b.id = social_kits.book_id and b.user_id = auth.uid())
  )
  with check (
    exists (select 1 from public.books b where b.id = social_kits.book_id and b.user_id = auth.uid())
  );
