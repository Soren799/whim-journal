-- ============================================================================
-- Whim Journal —— 初始迁移（0001）
--
-- 在 Supabase Dashboard → SQL Editor 里整段粘贴执行即可。
--
-- 设计要点：
--   1. 客户端只拿得到 anon key（它必然会暴露在前端），所以 **RLS 是唯一的防线**。
--      漏开一张表，就等于那张表对全世界开放。
--   2. invites 表对客户端完全关闭（连 select 都没有），只由 Edge Function 用
--      service_role 访问。
--   3. 账号名 username 不可改，昵称 nickname 可改 —— 前者是登录凭证的一半。
--   4. 登录用「合成邮箱」实现：Supabase Auth 只有邮箱/手机号两种身份，没有用户名字段。
--      系统把 username 拼成 {username}@whim-journal.local 当邮箱用，用户看不到它。
-- ============================================================================


-- ------------------------------------------------------------------ 公共函数

-- 自动维护 updated_at
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;


-- ---------------------------------------------------------------- 邀请码

create table if not exists public.invites (
  code       text primary key,
  -- 预先分配好的账号名，注册时分配给使用者
  username   text not null unique,
  used_by    uuid references auth.users (id) on delete set null,
  used_at    timestamptz,
  created_at timestamptz not null default now(),
  -- username 会被拼进合成邮箱，所以限制字符集：小写字母开头，后面可跟小写字母/数字/_/-
  constraint invites_username_shape
    check (username ~ '^[a-z][a-z0-9_-]{1,23}$')
);

alter table public.invites enable row level security;

-- 客户端一律无权访问：连 select 都不给。
revoke all on table public.invites from anon, authenticated;

comment on table public.invites is
  '邀请码。客户端完全无权访问，只由 Edge Function（service_role）读写。';


-- ---------------------------------------------------------------- 用户资料

create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  -- 系统分配的账号名，不可改（登录时要用它拼合成邮箱）
  username   text not null unique,
  -- 可以自己改的显示名
  nickname   text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 没有 insert 策略：资料行由下面的触发器在注册时自动建好。
-- 没有 delete 策略：账号删除走 auth.users 的级联。

-- username 锁死：即使有人绕过前端直接调 API，也改不动它。
create or replace function public.profiles_lock_username()
returns trigger
language plpgsql
as $$
begin
  if new.username is distinct from old.username then
    raise exception 'username 不可修改';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_lock_username on public.profiles;
create trigger profiles_lock_username
  before update on public.profiles
  for each row execute function public.profiles_lock_username();

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- 兜底：只要 auth.users 多了一行，就自动建对应的 profile。
-- 注册走 Edge Function，它会把 username / nickname 塞进 user_metadata。
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, nickname)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'username',
      'user_' || substr(replace(new.id::text, '-', ''), 1, 8)
    ),
    coalesce(
      new.raw_user_meta_data ->> 'nickname',
      new.raw_user_meta_data ->> 'username',
      '朋友'
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ---------------------------------------------------------------- 笔记 / 日记
--
-- 两者共用一张表，用 kind 区分：
--   kind = 'note'   普通笔记   body 有内容，entries 为空
--   kind = 'diary'  某一天的日记  entries 是 [{ id, time, text, mood }] 数组
--
-- 这么做是为了让「列表页一次查完」成为可能 —— 现有 UI 也是按 Note[] 统一处理的。

create table if not exists public.notes (
  id         uuid primary key default gen_random_uuid(),
  -- default auth.uid()：客户端插入时不必自己带 user_id，它默认就是「当前登录的人」。
  -- 少了它，插入会因为 user_id 为空而被 RLS 挡下（new row violates row-level security policy）。
  -- 策略里的 with check 仍然会拦任何「冒充别人」的 user_id。
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('note', 'diary')),
  title      text not null default '',
  tags       text[] not null default '{}',
  -- kind='note' 时是正文
  body       text not null default '',
  -- kind='diary' 时是这一天
  entry_date date,
  -- kind='diary' 时是当天的记录数组
  entries    jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notes_diary_needs_date
    check (kind <> 'diary' or entry_date is not null),
  constraint notes_entries_is_array
    check (jsonb_typeof(entries) = 'array')
);

-- 列表页按 updated_at 倒序取
create index if not exists notes_user_updated_idx
  on public.notes (user_id, updated_at desc);

-- 日记一天只能有一行
create unique index if not exists notes_user_diary_date_idx
  on public.notes (user_id, entry_date)
  where kind = 'diary';

alter table public.notes enable row level security;

create policy "notes_select_own"
  on public.notes for select
  to authenticated
  using (auth.uid() = user_id);

create policy "notes_insert_own"
  on public.notes for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "notes_update_own"
  on public.notes for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "notes_delete_own"
  on public.notes for delete
  to authenticated
  using (auth.uid() = user_id);

drop trigger if exists notes_touch on public.notes;
create trigger notes_touch
  before update on public.notes
  for each row execute function public.touch_updated_at();


-- ---------------------------------------------------------------- 个人设置

create table if not exists public.user_settings (
  -- default auth.uid()：理由同 notes.user_id
  user_id        uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  provider_id    text not null default 'openai',
  base_url       text not null default '',
  -- 注意：这里是明文。它靠 RLS 保护：只有本人（auth.uid() = user_id）读得到。
  -- 真正用它发请求的是 Edge Function ai-review —— 它以调用者的身份读这一行，
  -- 把 Key 发往用户自己在 base_url 里填的服务商。Key 因此不进浏览器、
  -- 也不会发到用户指定的服务商以外的地方；代价是明文落库，
  -- 想更稳可以后续迁到 Vault。
  api_key        text not null default '',
  model          text not null default '',
  -- 默认值和前端 mocks/workspace.ts 里的 defaultSettings 保持一致
  temperature    numeric not null default 0.4,
  direct_request boolean not null default false,
  updated_at     timestamptz not null default now()
);

alter table public.user_settings enable row level security;

create policy "user_settings_select_own"
  on public.user_settings for select
  to authenticated
  using (auth.uid() = user_id);

create policy "user_settings_insert_own"
  on public.user_settings for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "user_settings_update_own"
  on public.user_settings for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop trigger if exists user_settings_touch on public.user_settings;
create trigger user_settings_touch
  before update on public.user_settings
  for each row execute function public.touch_updated_at();


-- ============================================================================
-- 最后一步：插入邀请码
--
-- 下面这段把 20 个邀请码一次建好，账号名和邀请码成对生成。
-- 想换成自己想的名字，就把 VALUES 里那两列改掉（username 只能是
-- 小写字母/数字/_/-，且以小写字母开头）。
-- ============================================================================

insert into public.invites (code, username) values
  ('WHIM-MOON-2F7K',  'moon'),
  ('WHIM-PINE-9QX4',  'pine'),
  ('WHIM-EMBER-4ZT6', 'ember'),
  ('WHIM-REED-8WJ3',  'reed'),
  ('WHIM-MOSS-5HK9',  'moss'),
  ('WHIM-SLATE-3NP7', 'slate'),
  ('WHIM-ASH-6VD2',   'ash'),
  ('WHIM-LARK-7BY8',  'lark'),
  ('WHIM-FERN-2CM5',  'fern'),
  ('WHIM-TIDE-9GK4',  'tide'),
  ('WHIM-DUSK-4RX7',  'dusk'),
  ('WHIM-SAGE-6QW2',  'sage'),
  ('WHIM-KITE-8LZ5',  'kite'),
  ('WHIM-QUILL-3HF9', 'quill'),
  ('WHIM-CEDAR-7PT4', 'cedar'),
  ('WHIM-ORBIT-5MN8', 'orbit'),
  ('WHIM-VALE-9SK2',  'vale'),
  ('WHIM-WISP-4GD6',  'wisp'),
  ('WHIM-CLOVE-6JX3', 'clove'),
  ('WHIM-HALO-2BR5',  'halo')
on conflict (code) do nothing;

-- 核对一下：
--   select count(*) from public.invites;                -- 应为 20
--   select code, username, used_at from public.invites order by created_at;


-- ============================================================================
-- 补丁：给已经建过表的库补上 user_id 的默认值
--
-- 上面两个 create table 里已经写了 `default auth.uid()`，但
-- `create table if not exists` 对**已经存在**的表不会生效。
-- 所以如果你是在加上这两行之前跑的脚本（也就是线上库已经建好了），
-- 请把下面两条也执行一遍 —— 幂等，重复执行无害。
--
-- 不执行的症状：写日记 / 新建笔记 / 保存设置会报
--   new row violates row-level security policy for table "notes"
-- 因为插入时 user_id 是空的，而策略要求 auth.uid() = user_id。
-- ============================================================================

alter table public.notes         alter column user_id set default auth.uid();
alter table public.user_settings alter column user_id set default auth.uid();
