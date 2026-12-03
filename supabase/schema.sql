create table public.insta_orders (id text primary key, user_id uuid not null references auth.users(id) on delete cascade, capture_id text unique, created_at timestamptz not null default now());
create table public.insta_entitlements (user_id uuid primary key references auth.users(id) on delete cascade, capture_id text not null unique, active boolean not null default true);
create table public.insta_usage (user_id uuid references auth.users(id) on delete cascade, day date not null, used integer not null check (used between 0 and 5), primary key(user_id,day));
alter table public.insta_orders enable row level security;
alter table public.insta_entitlements enable row level security;
alter table public.insta_usage enable row level security;
revoke all on public.insta_orders,public.insta_entitlements,public.insta_usage from anon, authenticated;
grant select,insert,update,delete on public.insta_orders,public.insta_entitlements,public.insta_usage to service_role;
create function public.insta_reserve(p_user uuid,p_count integer) returns integer language plpgsql security invoker set search_path='' as $$
declare n integer; d date := (now() at time zone 'UTC')::date;
begin
if p_count not between 1 and 100 then raise exception 'Invalid count'; end if;
if exists(select 1 from public.insta_entitlements where user_id=p_user and active) then return p_count; end if;
insert into public.insta_usage(user_id,day,used) values(p_user,d,0) on conflict do nothing;
select used into n from public.insta_usage where user_id=p_user and day=d for update;
n := least(p_count,5-n);
update public.insta_usage set used=used+n where user_id=p_user and day=d;
return n;
end $$;
revoke all on function public.insta_reserve(uuid,integer) from public,anon,authenticated;
grant execute on function public.insta_reserve(uuid,integer) to service_role;
