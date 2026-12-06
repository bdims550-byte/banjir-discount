create table if not exists public.product_media (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  media_type text not null check (media_type in ('image','video')),
  public_url text not null,
  object_key text not null unique,
  mime_type text not null,
  file_name text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists product_media_product_sort_idx
  on public.product_media(product_id, sort_order, created_at);
alter table public.product_media enable row level security;
grant select, insert, update, delete on public.product_media to anon, authenticated;

create policy product_media_public_published_read on public.product_media
for select to anon, authenticated
using (exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));

create policy product_media_admin_read on public.product_media
for select to authenticated
using ((select private.has_admin_access()));

create policy product_media_admin_insert on public.product_media
for insert to authenticated
with check ((select private.has_admin_access()));

create policy product_media_admin_update on public.product_media
for update to authenticated
using ((select private.has_admin_access()))
with check ((select private.has_admin_access()));

create policy product_media_admin_delete on public.product_media
for delete to authenticated
using ((select private.has_admin_access()));
