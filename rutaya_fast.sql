alter table rutaya_private.vault add column fast_base text, add column fast_rev bigint;
create function public.rutaya_fast(action text,token text,expected bigint,body text default null,extra text default null) returns jsonb language plpgsql security definer set search_path='' set statement_timeout='30s' as $$
declare h bytea:=sha256(convert_to(token,'UTF8')); r bigint; b text; snapshot text; baseid bigint;
begin
if token is null or token !~ '^[0-9a-f]{64}$' then raise exception 'invalid';end if;
if action='read' then
select rev,case when rev<>expected then payload end,case when left(payload,1)='!' then fast_rev else rev end,case when rev<>expected and left(payload,1)='!' and fast_rev::text is distinct from extra then fast_base end into r,b,baseid,snapshot from rutaya_private.vault where owner_hash=h;
elsif action='delta' and octet_length(body) between 40 and 33554432 then
update rutaya_private.vault set fast_base=case when left(payload,1)='!' then fast_base else payload end,fast_rev=extra::bigint,payload='!'||body,rev=rev+1,updated_at=now() where owner_hash=h and rev=expected and extra::bigint=case when left(payload,1)='!' then fast_rev else rev end returning rev into r;
if r is null then raise exception 'conflict';end if;
end if;
if r is null then raise exception 'denied';end if;
return jsonb_build_object('revision',r,'body',b,'baseid',baseid,'snapshot',snapshot);
end $$;
revoke all on function public.rutaya_fast(text,text,bigint,text,text) from public,authenticated;
grant execute on function public.rutaya_fast(text,text,bigint,text,text) to anon;