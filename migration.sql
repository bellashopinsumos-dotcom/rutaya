begin;
create table public.erp_workspaces(
 owner uuid primary key references auth.users(id), revision bigint not null check(revision>0),
 payload jsonb not null check(jsonb_typeof(payload)='object'), updated_at timestamptz not null default now()
);
alter table public.erp_workspaces enable row level security;
revoke all on public.erp_workspaces from public,anon,authenticated;
grant select on public.erp_workspaces to authenticated;
create policy erp_read on public.erp_workspaces for select to authenticated using(owner=(select auth.uid()));
create function public.erp_save(p_owner uuid,p_revision bigint,p_payload jsonb)
returns bigint language plpgsql security definer set search_path='' as $$
declare v bigint;
begin
 if auth.uid() is null or p_owner is distinct from auth.uid() then raise exception 'unauthorized'; end if;
 if jsonb_typeof(p_payload->'settings') is distinct from 'object' or exists(select 1 from unnest(array['products','purchases','sales','contacts','transactions','movements','audit']) as k where jsonb_typeof(p_payload->k) is distinct from 'array') then raise exception 'invalid'; end if;
 if p_revision=0 then
 insert into public.erp_workspaces(owner,revision,payload) values(p_owner,1,p_payload) on conflict do nothing returning revision into v;
 else
 update public.erp_workspaces set revision=revision+1,payload=p_payload,updated_at=now() where owner=p_owner and revision=p_revision returning revision into v;
 end if;
 if v is null then raise exception 'conflict'; end if;
 return v;
end $$;
revoke all on function public.erp_save(uuid,bigint,jsonb) from public,anon;
grant execute on function public.erp_save(uuid,bigint,jsonb) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('erp-photos','erp-photos',false,8388608,array['image/png','image/jpeg','image/webp']);
create policy erp_image_read on storage.objects for select to authenticated using(bucket_id='erp-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy erp_image_insert on storage.objects for insert to authenticated with check(bucket_id='erp-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
commit;
