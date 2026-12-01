-- ==========================================
-- Retro OS Personal Space - BBS 留言板建表脚本
-- 执行位置：Supabase Dashboard -> SQL Editor
-- ==========================================

-- 1. 创建留言表
create table if not exists public.bbs_messages (
  id uuid primary key default gen_random_uuid(),
  nickname text not null check (char_length(trim(nickname)) between 1 and 20),
  avatar_id smallint not null default 1 check (avatar_id between 1 and 8),
  content text not null check (char_length(trim(content)) between 1 and 300),
  created_at timestamptz not null default now()
);

-- 2. 为按时间倒序查询建立索引
create index if not exists idx_bbs_messages_created_at
  on public.bbs_messages (created_at desc);

-- 3. 开启行级安全策略 (RLS)
alter table public.bbs_messages enable row level security;

-- 4. 匿名访问策略：仅允许读取和新增，严禁修改和删除
create policy "Allow anonymous select"
  on public.bbs_messages
  for select
  to anon
  using (true);

create policy "Allow anonymous insert"
  on public.bbs_messages
  for insert
  to anon
  with check (true);

-- 5. 插入一条初始欢迎留言
insert into public.bbs_messages (nickname, avatar_id, content)
values ('SYSOP', 1, '欢迎来到 90 年代复古 BBS！系统已就绪，请留下你的足迹。');