create schema rutaya_private;
revoke all on schema rutaya_private from public,anon,authenticated;
create table rutaya_private.vault(
 singleton boolean primary key default true check(singleton),
 invitation bytea, owner_hash bytea, rev bigint not null default 0,
 payload text, pair_hash bytea, envelope text, expires timestamptz,
 updated_at timestamptz default now()
);
alter table rutaya_private.vault enable row level security;
revoke all on rutaya_private.vault from public,anon,authenticated;
create function public.rutaya_v1(action text, token text, expected bigint default 0, body text default null, extra text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 h bytea := sha256(convert_to(token,'UTF8'));
 r bigint; result text;
begin
 if token is null or token !~ '^[0-9a-f]{64}$' then raise exception 'invalid'; end if;
 if action in ('start','save') and (body is null or octet_length(body) not between 40 and 33554432) then raise exception 'size'; end if;
 if action='start' then
  update rutaya_private.vault set owner_hash=h,invitation=null,payload=body,rev=1,updated_at=now()
   where rev=0 and invitation=sha256(convert_to(extra,'UTF8')) returning rev into r;
 elsif action='save' then
  update rutaya_private.vault set rev=rev+1,payload=body,updated_at=now()
   where owner_hash=h and rev=expected returning rev into r;
  if r is null then raise exception 'conflict'; end if;
 elsif action='read' then
  select rev,case when rev<>expected then payload end into r,result from rutaya_private.vault where owner_hash=h;
 elsif action='pair' and extra ~ '^[0-9a-f]{64}$' and octet_length(body) between 40 and 1024 then
  update rutaya_private.vault set pair_hash=sha256(convert_to(extra,'UTF8')),envelope=body,expires=now()+interval '5 minutes'
   where owner_hash=h returning rev into r;
 elsif action='claim' then
  select rev,envelope into r,result from rutaya_private.vault where pair_hash=h and expires>clock_timestamp() for update;
  if r is not null then update rutaya_private.vault set pair_hash=null,expires=null,envelope=null where pair_hash=h; end if;
 end if;
 if r is null then raise exception 'denied'; end if;
 return jsonb_build_object('revision',r,'body',result);
end $$;
revoke all on function public.rutaya_v1(text,text,bigint,text,text) from public,authenticated;
grant execute on function public.rutaya_v1(text,text,bigint,text,text) to anon;
