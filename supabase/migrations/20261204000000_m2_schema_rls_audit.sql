create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated, service_role;

create table public.recipient_profiles (
 id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 160),
 email text, phone text, internal_notes text, is_active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table private.user_access (
 auth_user_id uuid primary key references auth.users(id) on delete restrict,
 role text not null check(role in ('admin','recipient')),
 recipient_profile_id uuid unique references public.recipient_profiles(id) on delete restrict,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check((role='admin' and recipient_profile_id is null) or (role='recipient' and recipient_profile_id is not null))
);
create unique index user_access_one_admin on private.user_access(role) where role='admin';

create table public.transfer_methods (
 id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 80),
 is_active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index transfer_methods_name_ci on public.transfer_methods(lower(name));
create index transfer_methods_active on public.transfer_methods(is_active);
create table public.transfer_categories (like public.transfer_methods including defaults including constraints);
alter table public.transfer_categories alter column id set default gen_random_uuid();
alter table public.transfer_categories add primary key (id);
create unique index transfer_categories_name_ci on public.transfer_categories(lower(name));
create index transfer_categories_active on public.transfer_categories(is_active);

create table public.supported_currencies (
 code char(3) primary key check(code=upper(code) and code ~ '^[A-Z]{3}$'), name text not null check(length(trim(name)) between 1 and 80),
 minor_units smallint not null check(minor_units between 0 and 4), is_active boolean not null default true, is_default boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index supported_currencies_one_default on public.supported_currencies(is_default) where is_default;
create index supported_currencies_active on public.supported_currencies(is_active);

create table public.transfers (
 id uuid primary key default gen_random_uuid(), recipient_profile_id uuid not null references public.recipient_profiles(id) on delete restrict,
 title text not null check(length(trim(title)) between 1 and 240), amount numeric not null check(amount>0 and amount<10000000000000000),
 currency_code char(3) not null references public.supported_currencies(code) on delete restrict, transfer_date date not null,
 method_id uuid not null references public.transfer_methods(id) on delete restrict, method_name_snapshot text not null,
 category_id uuid not null references public.transfer_categories(id) on delete restrict, category_name_snapshot text not null,
 notes text, reference_number text, created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 archived_at timestamptz, archived_by uuid references auth.users(id) on delete restrict, archive_reason text,
 check((archived_at is null and archived_by is null) or (archived_at is not null and archived_by is not null))
);
create index transfers_recipient_date on public.transfers(recipient_profile_id,transfer_date desc,id);
create index transfers_date on public.transfers(transfer_date desc,id);
create index transfers_active_date on public.transfers(transfer_date desc,id) where archived_at is null;
create index transfers_currency_date on public.transfers(currency_code,transfer_date);
create index transfers_method_date on public.transfers(method_id,transfer_date);
create index transfers_category_date on public.transfers(category_id,transfer_date);
create index transfers_recipient_archive_date on public.transfers(recipient_profile_id,archived_at,transfer_date);

create table public.transfer_attachments (
 id uuid primary key default gen_random_uuid(), transfer_id uuid not null references public.transfers(id) on delete restrict,
 object_key text not null unique check(length(object_key) between 1 and 512), original_filename text not null check(length(trim(original_filename)) between 1 and 255),
 mime_type text, size_bytes bigint, recipient_visible boolean not null default false, created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(), upload_state text not null default 'pending' check(upload_state in ('pending','ready','failed')),
 removed_at timestamptz, removed_by uuid references auth.users(id) on delete restrict,
 check((removed_at is null and removed_by is null) or (removed_at is not null and removed_by is not null)),
 check(upload_state<>'ready' or (mime_type in ('application/pdf','image/jpeg','image/png') and size_bytes between 1 and 10000000)),
 check(size_bytes is null or size_bytes between 1 and 10000000)
);
create index transfer_attachments_transfer_created on public.transfer_attachments(transfer_id,created_at);
create index transfer_attachments_pending_ready on public.transfer_attachments(transfer_id) where removed_at is null and upload_state in ('pending','ready');

create table public.activity_logs (
 id bigint generated always as identity primary key, actor_auth_user_id uuid references auth.users(id) on delete restrict,
 action text not null check(action ~ '^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$'),
 target_type text not null check(target_type in ('recipient_profile','transfer','transfer_method','transfer_category','supported_currency','transfer_attachment','auth_operation','setting')),
 target_key text, occurred_at timestamptz not null default clock_timestamp(), summary text not null check(length(trim(summary)) between 1 and 500),
 changes jsonb not null default '{}'::jsonb check(jsonb_typeof(changes)='object'), request_id uuid
);
create index activity_logs_occurred on public.activity_logs(occurred_at desc,id desc);
create index activity_logs_actor_occurred on public.activity_logs(actor_auth_user_id,occurred_at desc);
create index activity_logs_action_occurred on public.activity_logs(action,occurred_at desc);
create index activity_logs_target_occurred on public.activity_logs(target_type,target_key,occurred_at desc);
create unique index activity_logs_request_action on public.activity_logs(request_id,action) where request_id is not null;

create or replace function private.current_recipient_profile_id() returns uuid language sql stable security definer set search_path='' as $$
 select ua.recipient_profile_id from private.user_access ua join public.recipient_profiles rp on rp.id=ua.recipient_profile_id
 where ua.auth_user_id=auth.uid() and ua.role='recipient' and rp.is_active;
$$;
create or replace function private.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.user_access ua where ua.auth_user_id=auth.uid() and ua.role='admin' and auth.jwt()->>'aal'='aal2');
$$;
create or replace function private.touch_updated_at() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at=now(); return new; end; $$;
create or replace function private.validate_transfer_amount() returns trigger language plpgsql set search_path='' as $$
declare units smallint; begin
 select minor_units into units from public.supported_currencies where code=new.currency_code;
 if units is null then raise exception 'currency is not supported'; end if;
 if tg_op='INSERT' and not exists(select 1 from public.supported_currencies where code=new.currency_code and is_active) then raise exception 'currency is inactive'; end if;
 if tg_op='UPDATE' and new.currency_code is distinct from old.currency_code and not exists(select 1 from public.supported_currencies where code=new.currency_code and is_active) then raise exception 'currency is inactive'; end if;
 if new.amount<>trunc(new.amount,units) or new.amount<>trunc(new.amount,4) then raise exception 'amount has more precision than selected currency permits'; end if;
 return new; end; $$;
create or replace function private.audit_row_change() returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); target text; target_type text; action_name text; row_json jsonb;
begin
 if actor is null then if session_user='authenticator' or coalesce(current_setting('request.jwt.claims',true),'')<>'' then raise exception 'an authenticated actor is required for audited mutations' using errcode='42501'; end if; return coalesce(new,old); end if;
 row_json:=coalesce(to_jsonb(new),to_jsonb(old)); target:=row_json->>'id';
 target_type:=case tg_table_name when 'recipient_profiles' then 'recipient_profile' when 'transfers' then 'transfer' when 'transfer_methods' then 'transfer_method' when 'transfer_categories' then 'transfer_category' when 'supported_currencies' then 'supported_currency' when 'transfer_attachments' then 'transfer_attachment' else tg_table_name end;
 action_name:=target_type||'.'||lower(tg_op);
 insert into public.activity_logs(actor_auth_user_id,action,target_type,target_key,summary) values(actor,action_name,target_type,target,target_type||' '||lower(tg_op));
 return coalesce(new,old); end; $$;
create or replace function private.reject_audit_change() returns trigger language plpgsql set search_path='' as $$ begin raise exception 'activity logs are append-only'; end; $$;
create or replace function private.prevent_transfer_delete() returns trigger language plpgsql set search_path='' as $$ begin raise exception 'transfers cannot be deleted'; end; $$;

create trigger recipient_profiles_touch before update on public.recipient_profiles for each row execute function private.touch_updated_at();
create trigger transfer_methods_touch before update on public.transfer_methods for each row execute function private.touch_updated_at();
create trigger transfer_categories_touch before update on public.transfer_categories for each row execute function private.touch_updated_at();
create trigger supported_currencies_touch before update on public.supported_currencies for each row execute function private.touch_updated_at();
create trigger transfers_touch before update on public.transfers for each row execute function private.touch_updated_at();
create trigger recipient_profiles_audit after insert or update on public.recipient_profiles for each row execute function private.audit_row_change();
create trigger transfer_methods_audit after insert or update on public.transfer_methods for each row execute function private.audit_row_change();
create trigger transfer_categories_audit after insert or update on public.transfer_categories for each row execute function private.audit_row_change();
create trigger supported_currencies_audit after insert or update on public.supported_currencies for each row execute function private.audit_row_change();
create trigger transfers_audit after insert or update on public.transfers for each row execute function private.audit_row_change();
create trigger transfer_attachments_audit after insert or update on public.transfer_attachments for each row execute function private.audit_row_change();
create trigger activity_logs_immutable before update or delete on public.activity_logs for each row execute function private.reject_audit_change();
create trigger transfers_no_delete before delete on public.transfers for each row execute function private.prevent_transfer_delete();
create trigger transfers_amount_validate before insert or update of amount,currency_code on public.transfers for each row execute function private.validate_transfer_amount();

alter table public.recipient_profiles enable row level security;
alter table public.recipient_profiles force row level security;
alter table public.transfer_methods enable row level security;
alter table public.transfer_methods force row level security;
alter table public.transfer_categories enable row level security;
alter table public.transfer_categories force row level security;
alter table public.supported_currencies enable row level security;
alter table public.supported_currencies force row level security;
alter table public.transfers enable row level security;
alter table public.transfers force row level security;
alter table public.transfer_attachments enable row level security;
alter table public.transfer_attachments force row level security;
alter table public.activity_logs enable row level security;
alter table public.activity_logs force row level security;

create policy recipient_profiles_admin on public.recipient_profiles for all to authenticated using(private.is_admin()) with check(private.is_admin());
create policy recipient_profiles_self on public.recipient_profiles for select to authenticated using(id=private.current_recipient_profile_id() and is_active);
create policy transfer_methods_admin on public.transfer_methods for all to authenticated using(private.is_admin()) with check(private.is_admin());
create policy transfer_categories_admin on public.transfer_categories for all to authenticated using(private.is_admin()) with check(private.is_admin());
create policy supported_currencies_admin on public.supported_currencies for all to authenticated using(private.is_admin()) with check(private.is_admin());
create policy transfers_admin on public.transfers for all to authenticated using(private.is_admin()) with check(private.is_admin());
create policy transfers_recipient_read on public.transfers for select to authenticated using(recipient_profile_id=private.current_recipient_profile_id() and archived_at is null);
create policy transfer_attachments_admin on public.transfer_attachments for all to authenticated using(private.is_admin()) with check(private.is_admin());
create policy transfer_attachments_recipient_read on public.transfer_attachments for select to authenticated using(upload_state='ready' and removed_at is null and recipient_visible and exists(select 1 from public.transfers t where t.id=transfer_id));
create policy activity_logs_admin_read on public.activity_logs for select to authenticated using(private.is_admin());

create view public.recipient_profile_self with(security_invoker=true) as select id,name from public.recipient_profiles;
create view public.recipient_transfer_history with(security_invoker=true) as select id,title,amount,currency_code,transfer_date,method_name_snapshot,category_name_snapshot,notes,reference_number,created_at,updated_at from public.transfers;

revoke all on private.user_access from public,anon,authenticated,service_role;
revoke all on function private.current_recipient_profile_id() from public;
revoke all on function private.is_admin() from public;
revoke all on function private.touch_updated_at() from public;
revoke all on function private.validate_transfer_amount() from public;
revoke all on function private.audit_row_change() from public;
revoke all on function private.reject_audit_change() from public;
revoke all on function private.prevent_transfer_delete() from public;
grant usage on schema private to authenticated;
grant execute on function private.current_recipient_profile_id() to authenticated;
grant execute on function private.is_admin() to authenticated;
revoke all on table public.recipient_profiles,public.transfer_methods,public.transfer_categories,public.supported_currencies,public.transfers,public.transfer_attachments,public.activity_logs from anon,authenticated;
revoke all on table public.recipient_profile_self,public.recipient_transfer_history from anon,authenticated;
grant select on public.recipient_profile_self,public.recipient_transfer_history to authenticated;
grant select(id,name) on public.recipient_profiles to authenticated;
grant select(id,title,amount,currency_code,transfer_date,method_name_snapshot,category_name_snapshot,notes,reference_number,created_at,updated_at) on public.transfers to authenticated;
grant select(id,transfer_id,original_filename,mime_type,size_bytes,recipient_visible,created_at,upload_state,removed_at) on public.transfer_attachments to authenticated;
grant select on public.activity_logs to authenticated;
grant select on public.transfer_methods,public.transfer_categories,public.supported_currencies to authenticated;
grant insert,update on public.recipient_profiles,public.transfer_methods,public.transfer_categories,public.supported_currencies,public.transfers to authenticated;
revoke insert,update,delete on public.activity_logs from anon,authenticated,service_role;

insert into public.transfer_methods(name) values('Cash'),('Vodafone Cash'),('InstaPay'),('Bank transfer'),('Other');
insert into public.transfer_categories(name) values('Support'),('Gift'),('Reimbursement'),('Personal'),('Other');
insert into public.supported_currencies(code,name,minor_units,is_default) values('EGP','Egyptian pound',2,true),('USD','US dollar',2,false);
