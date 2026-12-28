-- Isolated storefront. No changes to RutaYa's records or BellaLovers tables.
create schema astreon_private;
revoke all on schema astreon_private from public, anon, authenticated;
grant usage on schema astreon_private to service_role;
create table astreon_private.catalog(
 id text primary key, sku text not null, name text not null, brand text not null default '',
 line text not null check(line in ('Importada 1.1','Original premium')), category text not null default '',
 size text not null default '', description text not null default '', notes text not null default '',
 price bigint not null check(price between 0 and 100000000), stock integer not null check(stock between 0 and 100000),
 active boolean not null default true, photo text not null default '', photo_hash text not null default '', updated timestamptz not null default now()
);
create table astreon_private.config(id boolean primary key default true check(id), revision bigint not null default -1, synced_at timestamptz, whatsapp text not null default '');
insert into astreon_private.config default values;
create table astreon_private.requests(
 id uuid primary key default gen_random_uuid(), kind text not null check(kind in ('interest','order')),
 content jsonb not null, status text not null default 'Pendiente', seen boolean not null default false,
 created timestamptz not null default now()
);
create table astreon_private.rate_limit(bucket text primary key, window_start timestamptz not null default now(), hits integer not null default 1);
alter table astreon_private.catalog enable row level security;
alter table astreon_private.config enable row level security;
alter table astreon_private.requests enable row level security;
alter table astreon_private.rate_limit enable row level security;
grant select,insert,update,delete on all tables in schema astreon_private to service_role;
grant usage on schema rutaya_private to service_role;
grant select(owner_hash,rev) on rutaya_private.vault to service_role;
alter table astreon_private.catalog add column if not exists styling jsonb not null default '{}'::jsonb;
create or replace function public.astreon_backend_v1(act text, proof text default '', payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
 cfg astreon_private.config%rowtype;
 rowp astreon_private.catalog%rowtype;
 vrev bigint; currev bigint; rec jsonb; items jsonb := '[]'; total bigint:=0; qty int; rid uuid; req astreon_private.requests%rowtype;
 namev text; phonev text; rate integer; p_id text; p_hash text; p_photo text; p_line text;
begin
 if current_user <> 'service_role' then raise exception 'denied'; end if;
 if act not in ('catalog','media','interest','order') then
   if proof is null or proof !~ '^[0-9a-f]{64}$' then raise exception 'denied'; end if;
   select rev into currev from rutaya_private.vault where owner_hash=sha256(convert_to(proof,'UTF8')) and rev>0;
   if currev is null then raise exception 'denied'; end if;
 end if;
 select * into cfg from astreon_private.config where id;
 if act='catalog' then
   return jsonb_build_object('products',coalesce((select jsonb_agg((to_jsonb(c)-'photo'-'photo_hash') || jsonb_build_object('image',case when photo_hash<>'' then '/media/'||id||'/'||photo_hash else '' end) order by (stock>0) desc,name) from astreon_private.catalog c where active),'[]'::jsonb),'whatsapp',cfg.whatsapp,'synced',cfg.synced_at is not null,'syncLast',cfg.synced_at);
 elsif act='media' then
   select * into rowp from astreon_private.catalog where id=payload->>'id' and photo_hash=payload->>'hash' and active;
   if not found or rowp.photo='' then raise exception 'not_found'; end if;
   return jsonb_build_object('photo',rowp.photo);
 elsif act='sync' then
   vrev:=(payload->>'revision')::bigint;
   if vrev is null or vrev<0 or jsonb_typeof(payload->'products')<>'array' or jsonb_array_length(payload->'products')>1000 then raise exception 'invalid'; end if;
   select * into cfg from astreon_private.config where id for update;
   if vrev<>currev or vrev<cfg.revision then return jsonb_build_object('ok',true,'ignored',true,'revision',cfg.revision); end if;
   -- Only explicitly whitelisted storefront fields are stored.
   if exists(select 1 from jsonb_array_elements(payload->'products') p where coalesce(p->>'id','') !~ '^ruta-[a-zA-Z0-9_-]{1,80}$' or length(trim(coalesce(p->>'name','')))=0 or coalesce(p->>'line','') not in ('Importada 1.1','Original premium')) then raise exception 'invalid'; end if;
   insert into astreon_private.catalog(id,sku,name,brand,line,category,size,description,notes,price,stock,active)
   select p->>'id',left(coalesce(p->>'sku',''),100),left(p->>'name',160),left(coalesce(p->>'brand',''),120),p->>'line',left(coalesce(p->>'category',''),80),left(coalesce(p->>'size',''),60),left(coalesce(p->>'description',''),1500),left(coalesce(p->>'notes',''),700),coalesce((p->>'price')::bigint,0),coalesce((p->>'stock')::int,0),coalesce((p->>'active')::boolean,false)
   from jsonb_array_elements(payload->'products') p
   on conflict(id) do update set sku=excluded.sku,name=excluded.name,brand=excluded.brand,line=excluded.line,category=excluded.category,size=excluded.size,description=excluded.description,notes=excluded.notes,price=excluded.price,stock=excluded.stock,active=excluded.active,updated=now();
   update astreon_private.catalog c set styling=p->'styling' from jsonb_array_elements(payload->'products') p where c.id=p->>'id' and jsonb_typeof(p->'styling')='object' and c.styling is distinct from p->'styling';
   update astreon_private.catalog c set active=false,stock=0,updated=now() where not exists(select 1 from jsonb_array_elements(payload->'products') p where p->>'id'=c.id);
   update astreon_private.config set revision=vrev,synced_at=now() where id;
   return jsonb_build_object('ok',true,'count',jsonb_array_length(payload->'products'),'revision',vrev,'photos',coalesce((select jsonb_object_agg(id,photo_hash) from astreon_private.catalog),'{}'::jsonb));
 elsif act='photo' then
   vrev:=(payload->>'revision')::bigint;
   select * into cfg from astreon_private.config where id for update;
   if vrev is distinct from currev or vrev is distinct from cfg.revision then raise exception 'stale'; end if;
   p_id:=payload->>'id'; p_hash:=coalesce(payload->>'hash',''); p_photo:=coalesce(payload->>'photo','');
   if length(p_photo)>350000 or (p_photo<>'' and (p_photo !~ '^data:image/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$' or p_hash !~ '^[a-f0-9]{64}$')) or (p_photo='' and p_hash<>'') then raise exception 'invalid'; end if;
   update astreon_private.catalog set photo=p_photo,photo_hash=p_hash where id=p_id;
   if not found then raise exception 'not_found'; end if;
   return '{"ok":true}'::jsonb;
 elsif act in ('interest','order') then
   -- Limit anonymous writes, keyed by a short-lived hash supplied by the edge.
   if coalesce(payload->>'bucket','') !~ '^[a-f0-9]{64}$' then raise exception 'invalid'; end if;
   insert into astreon_private.rate_limit(bucket) values(payload->>'bucket')
   on conflict(bucket) do update set hits=case when astreon_private.rate_limit.window_start<now()-interval '10 minutes' then 1 else astreon_private.rate_limit.hits+1 end, window_start=case when astreon_private.rate_limit.window_start<now()-interval '10 minutes' then now() else astreon_private.rate_limit.window_start end returning hits into rate;
   if rate>12 then return jsonb_build_object('error','Demasiadas solicitudes. Intenta más tarde.','code',429); end if;
   namev:=left(trim(coalesce(payload->>'customer','')),120);
   phonev:=left(trim(coalesce(payload->>'phone','')),30);
   if phonev<>'' and phonev !~ '^[+0-9 ()-]{7,25}$' then raise exception 'invalid'; end if;
   if act='interest' then
     if length(trim(coalesce(payload->>'fragrance','')))=0 then raise exception 'invalid'; end if;
     p_line:=case when payload->>'line'='Importada 1.1' then 'Importada 1.1' else 'Original premium' end;
     insert into astreon_private.requests(kind,content) values('interest',jsonb_build_object('customer',namev,'phone',phonev,'fragrance',left(trim(payload->>'fragrance'),180),'line',p_line,'note',left(coalesce(payload->>'note',''),600))) returning id into rid;
     return jsonb_build_object('ok',true,'id',rid);
   end if;
   if namev='' or phonev='' or jsonb_typeof(payload->'items')<>'array' or jsonb_array_length(payload->'items') not between 1 and 30 then raise exception 'invalid'; end if;
   for rec in select value from jsonb_array_elements(payload->'items') loop
     qty:=(rec->>'qty')::int; p_id:=rec->>'id';
     if qty is null or qty not between 1 and 50 or exists(select 1 from jsonb_array_elements(items) i where i->>'id'=p_id) then raise exception 'invalid'; end if;
     select * into rowp from astreon_private.catalog where id=p_id and active and price>0;
     if not found or rowp.stock<qty then raise exception 'stock'; end if;
     items:=items||jsonb_build_array(jsonb_build_object('id',rowp.id,'name',rowp.name,'brand',rowp.brand,'line',rowp.line,'qty',qty,'price',rowp.price)); total:=total+qty*rowp.price;
   end loop;
   insert into astreon_private.requests(kind,content) values('order',jsonb_build_object('customer',namev,'phone',phonev,'city',left(coalesce(payload->>'city',''),100),'note',left(coalesce(payload->>'note',''),500),'items',items,'total',total)) returning id into rid;
   return jsonb_build_object('id',rid,'total',total,'whatsapp',cfg.whatsapp);
 elsif act='admin' then
   return jsonb_build_object('requests',coalesce((select jsonb_agg(to_jsonb(r) order by created desc) from (select * from astreon_private.requests order by created desc limit 500) r),'[]'::jsonb),'whatsapp',cfg.whatsapp,'syncLast',cfg.synced_at,'revision',cfg.revision,'published',(select count(*) from astreon_private.catalog where active),'available',(select count(*) from astreon_private.catalog where active and stock>0));
 elsif act='settings' then
   phonev:=regexp_replace(coalesce(payload->>'whatsapp',''),'[^0-9]','','g');
   if phonev<>'' and phonev !~ '^[0-9]{10,15}$' then raise exception 'invalid'; end if;
   update astreon_private.config set whatsapp=phonev where id;
   return '{"ok":true}'::jsonb;
 elsif act='request' then
   select * into req from astreon_private.requests where id=(payload->>'id')::uuid;
   if not found then raise exception 'not_found'; end if;
   if req.kind='interest' then update astreon_private.requests set seen=coalesce((payload->>'seen')::boolean,true) where id=req.id;
   else
     if payload->>'status' not in ('Pendiente','Confirmado','Entregado','Cancelado') then raise exception 'invalid'; end if;
     update astreon_private.requests set status=payload->>'status',seen=true where id=req.id;
   end if;
   return '{"ok":true}'::jsonb;
 else raise exception 'not_found';
 end if;
end $$;
revoke all on function public.astreon_backend_v1(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.astreon_backend_v1(text,text,jsonb) to service_role;

