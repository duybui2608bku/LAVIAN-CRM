-- Mục đích: Góp ý & Đề xuất của nhân viên các bộ phận (OpenSpec `staff-feedback`).
--   - public.feedbacks: nhân viên gửi (loại, tiêu đề, nội dung, tối đa 6 ảnh URL CDN); bộ phận chụp từ hồ sơ lúc gửi.
--   - public.feedback_comments: trao đổi trên 1 góp ý. Dòng có `status` = admin đổi trạng thái (kèm/không kèm lời nhắn)
--     → trigger cập nhật feedbacks.status (nguồn sự thật duy nhất, không mở UPDATE cho feedbacks).
--   - Thông báo qua notify_users(): góp ý mới → admin; admin đổi trạng thái / bình luận → người gửi;
--     người gửi bình luận → admin. Gộp theo góp ý (ref = 'feedback:<id>').
-- Thứ tự: SAU 20261128100000_realtime_notifications.sql (dùng notify_users, is_admin(), set_updated_at()).
-- Chạy lại an toàn.

begin;

-- 1) Bảng --------------------------------------------------------------------
create table if not exists public.feedbacks (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null default 'feedback' check (kind in ('feedback', 'suggestion')),
  title       text not null check (length(btrim(title)) between 1 and 200),
  body        text not null check (length(btrim(body)) between 1 and 5000),
  images      text[] not null default '{}' check (cardinality(images) <= 6),
  department  public.user_department,                      -- bộ phận người gửi lúc gửi (trigger điền)
  status      text not null default 'new' check (status in ('new', 'in_progress', 'resolved', 'rejected')),
  created_by  uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()             -- lần trao đổi gần nhất
);
create index if not exists feedbacks_created_by_idx on public.feedbacks (created_by);
create index if not exists feedbacks_created_at_idx on public.feedbacks (created_at desc);

create table if not exists public.feedback_comments (
  id          uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references public.feedbacks (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  body        text check (body is null or length(btrim(body)) between 1 and 2000),
  status      text check (status in ('new', 'in_progress', 'resolved', 'rejected')), -- null = chỉ bình luận
  created_at  timestamptz not null default now(),
  check (body is not null or status is not null)
);
create index if not exists feedback_comments_feedback_idx on public.feedback_comments (feedback_id, created_at);
create index if not exists feedback_comments_user_idx on public.feedback_comments (user_id);

-- 2) Trigger -----------------------------------------------------------------
-- Gửi góp ý: người gửi = người đăng nhập, trạng thái Mới, bộ phận theo hồ sơ (client không tự khai được).
create or replace function public.feedbacks_before_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.created_by := (select auth.uid());
  new.status := 'new';
  new.department := (select p.department from public.profiles p where p.id = new.created_by);
  return new;
end;
$$;

drop trigger if exists feedbacks_before_insert on public.feedbacks;
create trigger feedbacks_before_insert
  before insert on public.feedbacks
  for each row execute function public.feedbacks_before_insert();

-- Góp ý mới → mọi admin.
create or replace function public.notify_feedback_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.notify_users(
    array(select p.id from public.profiles p where p.role = 'admin'),
    'feedback_new',
    jsonb_build_object('title', new.title, 'kind', new.kind, 'department', new.department,
      'by', (select p.user_name from public.profiles p where p.id = new.created_by)),
    '/feedback?id=' || new.id, 'feedback:' || new.id, new.created_by, '{}');
  return new;
end;
$$;

revoke execute on function public.notify_feedback_created() from public, anon, authenticated;

drop trigger if exists feedbacks_notify on public.feedbacks;
create trigger feedbacks_notify
  after insert on public.feedbacks
  for each row execute function public.notify_feedback_created();

-- Bình luận: người viết = người đăng nhập.
create or replace function public.feedback_comments_before_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.user_id := (select auth.uid());
  return new;
end;
$$;

drop trigger if exists feedback_comments_before_insert on public.feedback_comments;
create trigger feedback_comments_before_insert
  before insert on public.feedback_comments
  for each row execute function public.feedback_comments_before_insert();

-- Sau bình luận: đồng bộ trạng thái + giờ trao đổi gần nhất, rồi báo bên kia.
create or replace function public.feedback_comment_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fb record;
  v_data jsonb;
  v_link text := '/feedback?id=' || new.feedback_id;
  v_ref text := 'feedback:' || new.feedback_id;
begin
  update public.feedbacks f
     set status = coalesce(new.status, f.status), updated_at = now()
   where f.id = new.feedback_id
  returning f.title, f.created_by into v_fb;

  v_data := jsonb_build_object('title', v_fb.title, 'status', new.status,
    'by', (select p.user_name from public.profiles p where p.id = new.user_id));

  if new.user_id = v_fb.created_by then
    perform public.notify_users(array(select p.id from public.profiles p where p.role = 'admin'),
      'feedback_comment', v_data, v_link, v_ref, new.user_id, '{}');
  else
    perform public.notify_users(array[v_fb.created_by],
      case when new.status is not null then 'feedback_status' else 'feedback_comment' end,
      v_data, v_link, v_ref, new.user_id, '{}');
  end if;
  return new;
end;
$$;

revoke execute on function public.feedback_comment_after_insert() from public, anon, authenticated;

drop trigger if exists feedback_comments_after_insert on public.feedback_comments;
create trigger feedback_comments_after_insert
  after insert on public.feedback_comments
  for each row execute function public.feedback_comment_after_insert();

-- 3) RLS ---------------------------------------------------------------------
alter table public.feedbacks enable row level security;
alter table public.feedback_comments enable row level security;

-- Đọc: người gửi + admin (user đang hoạt động).
drop policy if exists feedbacks_read on public.feedbacks;
create policy feedbacks_read on public.feedbacks
  for select to authenticated
  using (created_by = (select auth.uid()) or (select public.is_admin()));

-- Gửi: mọi user đang hoạt động (trigger ép created_by/status/department).
drop policy if exists feedbacks_insert on public.feedbacks;
create policy feedbacks_insert on public.feedbacks
  for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'active'));

-- Xoá: admin, hoặc người gửi khi góp ý còn Mới.
drop policy if exists feedbacks_delete on public.feedbacks;
create policy feedbacks_delete on public.feedbacks
  for delete to authenticated
  using ((select public.is_admin()) or (created_by = (select auth.uid()) and status = 'new'));

-- Bình luận: trên góp ý xem được (subquery chịu RLS feedbacks_read); chỉ admin được đổi trạng thái.
drop policy if exists feedback_comments_read on public.feedback_comments;
create policy feedback_comments_read on public.feedback_comments
  for select to authenticated
  using (exists (select 1 from public.feedbacks f where f.id = feedback_id));

drop policy if exists feedback_comments_insert on public.feedback_comments;
create policy feedback_comments_insert on public.feedback_comments
  for insert to authenticated
  with check (
    exists (select 1 from public.feedbacks f where f.id = feedback_id)
    and (status is null or (select public.is_admin()))
  );

revoke all on public.feedbacks, public.feedback_comments from anon, authenticated;
grant select, insert, delete on public.feedbacks to authenticated;
grant select, insert on public.feedback_comments to authenticated;

commit;
