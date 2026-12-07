# M2 Manual Testing Guide

**Milestone:** M2 — Database Schema, RLS, and Audit Foundation  
**Status:** Implementation complete; awaiting manual verification  
**Date:** 2026-12-04 (revised 2026-12-04 for M2.1 security fixes)

## Overview

This guide provides manual verification procedures for the M2 database implementation.
Automated tests (pgTAP + Auth fixtures + unit) are the **authoritative security proof**.
Manual testing exists only to inspect schema/constraint details and to let a reviewer
re-run the authorization checks interactively.

> **Critical rule — how RLS can be proven.**
> Anything you run in the Supabase Studio SQL editor or `psql` connects as a
> **database owner/superuser** (`postgres`). Owners bypass RLS, so a plain `SELECT`
> there is **not** evidence of RLS enforcement. To exercise RLS you must run the query
> **as the intended role** (`anon` / `authenticated`) **with valid JWT claims**, inside
> **one transaction** that sets the claims and the role together. The examples below do
> exactly that. When in doubt, use the disposable harness in
> [Automated Test Execution](#automated-test-execution) instead.

## Prerequisites

1. ✅ Docker Desktop is running
2. ✅ Project dependencies installed (`npm install`)
3. ✅ Unit tests pass (`npm run test:unit`)
4. ✅ Lint, typecheck, and build complete successfully

## Test Environment Setup

### 1. Start the local Supabase stack

```powershell
npm run supabase:start
```

**Expected:** API at `http://127.0.0.1:54321`, PostgreSQL at `127.0.0.1:54322`,
Studio at `http://127.0.0.1:54323`.

### 2. Verify the migration applied

```powershell
npm run supabase:status
```

Open Studio (`http://127.0.0.1:54323`) and confirm the tables exist in `public`, that
`private.user_access` exists but is not exposed through PostgREST, and that seed data
(methods, categories, currencies) is present.

### 3. Prefer the disposable harness for security proof

The harness runs the full migration set on a throwaway project, executes the pgTAP
authorization suite as `anon`/`authenticated` with JWT claims, runs the Auth fixture
integration tests, and removes only its own resources:

```powershell
npm run test:supabase
```

---

## Test Group 1: Schema and Constraints (owner inspection)

These tests run as the database owner. They verify structure and constraints only —
they are **not** RLS evidence. Run each block in **one** Studio execution.

### Test 1.1: Recipient profiles structure and name constraint

```sql
begin;
select column_name, data_type, is_nullable
from information_schema.columns
where table_schema='public' and table_name='recipient_profiles'
order by ordinal_position;

insert into public.recipient_profiles(name) values ('Manual Test Profile');
insert into public.recipient_profiles(name) values ('   ');        -- must fail (empty after trim)
rollback;
```

**Expected:** columns `id, name, email, phone, internal_notes, is_active, created_at,
updated_at`; the whitespace-only name is rejected. Everything is rolled back.

### Test 1.2: Private identity mapping is not exposed

```sql
select has_schema_privilege('anon','private','USAGE')            as anon_usage,        -- false
       has_schema_privilege('authenticated','private','USAGE')   as auth_usage,        -- true
       has_table_privilege('authenticated','private.user_access','SELECT') as auth_can_read; -- false
```

**Expected:** `anon_usage=false`, `auth_usage=true`, `auth_can_read=false`. The private
table has no API-role privileges; only the two identity helper functions are executable.

### Test 1.3: Lookup seed data and case-insensitive uniqueness

```sql
begin;
select name from public.transfer_methods order by name;
select name from public.transfer_categories order by name;
insert into public.transfer_methods(name) values ('cash');  -- must fail (case-insensitive duplicate)
rollback;
```

**Expected:** methods Cash, Vodafone Cash, InstaPay, Bank transfer, Other; categories
Support, Gift, Reimbursement, Personal, Other; the duplicate insert fails.

### Test 1.4: Currency constraints

```sql
begin;
select code, name, minor_units, is_active, is_default from public.supported_currencies order by code;
update public.supported_currencies set is_default=true where code='USD';  -- must fail (second default)
rollback;

begin;
insert into public.supported_currencies(code,name,minor_units) values ('eur','Euro',2);  -- must fail (lowercase)
rollback;
```

**Expected:** EGP (default, 2 minor units, active) and USD (2 minor units, active); the
second default and the lowercase code are rejected.

### Test 1.5: Transfer integrity (owner transaction)

This block creates its own fixtures **inside the transaction** and rolls them back.
The `created_by` value is a real `auth.users` row created in the same transaction
(never a placeholder UUID that does not exist in the database).

```sql
begin;
insert into auth.users (id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,raw_app_meta_data,raw_user_meta_data)
values ('99999999-9999-4999-8999-999999999999','authenticated','authenticated','m2-manual-owner@fixture.invalid','x',now(),now(),now(),'{}','{}');
insert into public.recipient_profiles(id,name) values ('abababab-abab-4bab-8bab-abababababab','Manual Transfer Profile');

-- valid transfer
insert into public.transfers(recipient_profile_id,title,amount,currency_code,transfer_date,method_id,method_name_snapshot,category_id,category_name_snapshot,created_by)
select 'abababab-abab-4bab-8bab-abababababab','Valid',100.50,'EGP',date '2026-12-01',m.id,m.name,c.id,c.name,'99999999-9999-4999-8999-999999999999'
from public.transfer_methods m cross join public.transfer_categories c where m.name='Cash' and c.name='Support';

-- excess precision for EGP (must fail)
insert into public.transfers(recipient_profile_id,title,amount,currency_code,transfer_date,method_id,method_name_snapshot,category_id,category_name_snapshot,created_by)
select 'abababab-abab-4bab-8bab-abababababab','Bad precision',100.555,'EGP',date '2026-12-01',m.id,m.name,c.id,c.name,'99999999-9999-4999-8999-999999999999'
from public.transfer_methods m cross join public.transfer_categories c where m.name='Cash' and c.name='Support';

-- zero amount (must fail)
insert into public.transfers(recipient_profile_id,title,amount,currency_code,transfer_date,method_id,method_name_snapshot,category_id,category_name_snapshot,created_by)
select 'abababab-abab-4bab-8bab-abababababab','Zero',0,'EGP',date '2026-12-01',m.id,m.name,c.id,c.name,'99999999-9999-4999-8999-999999999999'
from public.transfer_methods m cross join public.transfer_categories c where m.name='Cash' and c.name='Support';
rollback;
```

**Expected:** the valid transfer succeeds; the precision and zero-amount rows are
rejected with the amount-precision/positive-amount errors.

### Test 1.6: Archive consistency and no hard delete

```sql
-- Archive metadata consistency is enforced by a CHECK constraint.
begin;
insert into auth.users (id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,raw_app_meta_data,raw_user_meta_data)
values ('99999999-9999-4999-8999-999999999999','authenticated','authenticated','m2-manual-owner@fixture.invalid','x',now(),now(),now(),'{}','{}');
insert into public.recipient_profiles(id,name) values ('abababab-abab-4bab-8bab-abababababab','Manual Transfer Profile');
insert into public.transfers(id,recipient_profile_id,title,amount,currency_code,transfer_date,method_id,method_name_snapshot,category_id,category_name_snapshot,created_by)
select 'cdcdcdcd-cdcd-4cdc-8cdc-cdcdcdcdcdcd','abababab-abab-4bab-8bab-abababababab','Archive me',1,'EGP',date '2026-12-01',m.id,m.name,c.id,c.name,'99999999-9999-4999-8999-999999999999'
from public.transfer_methods m cross join public.transfer_categories c where m.name='Cash' and c.name='Support';

update public.transfers set archived_at=now() where id='cdcdcdcd-cdcd-4cdc-8cdc-cdcdcdcdcdcd';   -- must fail (archived_by missing)
update public.transfers set archived_at=now(), archived_by='99999999-9999-4999-8999-999999999999' where id='cdcdcdcd-cdcd-4cdc-8cdc-cdcdcdcdcdcd'; -- ok
delete from public.transfers where id='cdcdcdcd-cdcd-4cdc-8cdc-cdcdcdcdcdcd';                    -- must fail (trigger)
rollback;
```

**Expected:** the inconsistent archive update and the delete are rejected; the consistent
archive update succeeds. All rolled back.

### Test 1.7: Attachment metadata constraints

```sql
begin;
insert into auth.users (id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,raw_app_meta_data,raw_user_meta_data)
values ('99999999-9999-4999-8999-999999999999','authenticated','authenticated','m2-manual-owner@fixture.invalid','x',now(),now(),now(),'{}','{}');
insert into public.recipient_profiles(id,name) values ('abababab-abab-4bab-8bab-abababababab','Manual Transfer Profile');
insert into public.transfers(id,recipient_profile_id,title,amount,currency_code,transfer_date,method_id,method_name_snapshot,category_id,category_name_snapshot,created_by)
select 'cdcdcdcd-cdcd-4cdc-8cdc-cdcdcdcdcdcd','abababab-abab-4bab-8bab-abababababab','Attachment parent',1,'EGP',date '2026-12-01',m.id,m.name,c.id,c.name,'99999999-9999-4999-8999-999999999999'
from public.transfer_methods m cross join public.transfer_categories c where m.name='Cash' and c.name='Support';

insert into public.transfer_attachments(transfer_id,object_key,original_filename,recipient_visible,created_by,upload_state)
values ('cdcdcdcd-cdcd-4cdc-8cdc-cdcdcdcdcdcd','transfers/manual/a.pdf','a.pdf',false,'99999999-9999-4999-8999-999999999999','pending');

update public.transfer_attachments set upload_state='ready', mime_type='application/pdf', size_bytes=1000
where object_key='transfers/manual/a.pdf';                                                       -- ok

update public.transfer_attachments set mime_type='text/html' where object_key='transfers/manual/a.pdf';  -- must fail
update public.transfer_attachments set size_bytes=10000001 where object_key='transfers/manual/a.pdf';    -- must fail
rollback;
```

**Expected:** the pending row and the `ready` transition succeed; invalid MIME for
`ready` and an oversize value are rejected. All rolled back.

---

## Test Group 2: Authorization (as role, in one transaction)

These are the manual RLS checks. Each block sets the JWT claims **and** the role in the
**same transaction**, runs the check, then `reset role` and `rollback`. A `postgres`
`SELECT` is never used as evidence.

The fixture UUIDs below exist only inside each transaction, which is why every block
creates them and rolls back.

### Test 2.1: Anonymous is denied at the privilege level

```sql
select has_table_privilege('anon','public.transfers','SELECT')                  as anon_transfers,   -- false
       has_table_privilege('anon','public.recipient_profiles','SELECT')         as anon_profiles,    -- false
       has_table_privilege('anon','public.recipient_profile_self','SELECT')     as anon_view,        -- false
       has_table_privilege('anon','public.recipient_transfer_history','SELECT') as anon_history;     -- false

begin;
set local role anon;
select count(*) from public.transfers;   -- errors: permission denied (not 0)
reset role;
rollback;
```

**Expected:** all four privileges are `false`, and the `anon` query raises
`permission denied` rather than returning zero rows.

### Test 2.2: Authenticated column grants are recipient-safe

```sql
select has_column_privilege('authenticated','public.recipient_profiles','name','SELECT')           as read_name,        -- true
       has_column_privilege('authenticated','public.recipient_profiles','email','SELECT')          as read_email,       -- false
       has_column_privilege('authenticated','public.recipient_profiles','phone','SELECT')          as read_phone,       -- false
       has_column_privilege('authenticated','public.recipient_profiles','internal_notes','SELECT') as read_notes,       -- false
       has_column_privilege('authenticated','public.transfers','recipient_profile_id','SELECT')    as read_recipient,   -- false
       has_column_privilege('authenticated','public.transfers','archived_at','SELECT')             as read_archived,    -- false
       has_column_privilege('authenticated','public.transfer_attachments','object_key','SELECT')   as read_object_key;  -- false
```

**Expected:** `name=true`; everything else `false`. Recipients cannot read contact
fields, internal notes, transfer owner/archive metadata, or private object keys.

### Test 2.3: Recipient isolation and safe views

```sql
begin;
insert into auth.users (id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,raw_app_meta_data,raw_user_meta_data)
values ('11111111-1111-4111-8111-111111111111','authenticated','authenticated','m2-admin@fixture.invalid','x',now(),now(),now(),'{}','{}'),
       ('22222222-2222-4222-8222-222222222222','authenticated','authenticated','m2-a@fixture.invalid','x',now(),now(),now(),'{}','{}'),
       ('33333333-3333-4333-8333-333333333333','authenticated','authenticated','m2-b@fixture.invalid','x',now(),now(),now(),'{}','{}');
insert into public.recipient_profiles(id,name,is_active) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Recipient A',true),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','Recipient B',true);
insert into private.user_access(auth_user_id,role,recipient_profile_id) values
 ('11111111-1111-4111-8111-111111111111','admin',null),
 ('22222222-2222-4222-8222-222222222222','recipient','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
 ('33333333-3333-4333-8333-333333333333','recipient','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
insert into public.transfers(id,recipient_profile_id,title,amount,currency_code,transfer_date,method_id,method_name_snapshot,category_id,category_name_snapshot,created_by)
select 'dddddddd-dddd-4ddd-8ddd-dddddddddddd','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','A transfer',10,'EGP',date '2026-01-01',m.id,m.name,c.id,c.name,'11111111-1111-4111-8111-111111111111' from public.transfer_methods m cross join public.transfer_categories c where m.name='Cash' and c.name='Support';
insert into public.transfers(id,recipient_profile_id,title,amount,currency_code,transfer_date,method_id,method_name_snapshot,category_id,category_name_snapshot,created_by)
select 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','B transfer',11,'EGP',date '2026-01-02',m.id,m.name,c.id,c.name,'11111111-1111-4111-8111-111111111111' from public.transfer_methods m cross join public.transfer_categories c where m.name='Cash' and c.name='Support';

-- act as recipient A
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select count(*) as own_transfers from public.transfers;                                   -- 1
select count(*) as other_transfers from public.transfers where title='B transfer';         -- 0
select count(*) as profile_view from public.recipient_profile_self;                        -- 1
select count(*) as history_view from public.recipient_transfer_history;                    -- 1
select count(*) as lookups from public.transfer_methods;                                   -- 0 (RLS)
select internal_notes from public.recipient_profiles;                                      -- errors: permission denied
reset role;
rollback;
```

**Expected:** `own_transfers=1`, `other_transfers=0`, `profile_view=1`,
`history_view=1`, `lookups=0`, and the `internal_notes` select raises `permission denied`.

### Test 2.4: Admin requires AAL2

```sql
begin;
insert into auth.users (id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,raw_app_meta_data,raw_user_meta_data)
values ('11111111-1111-4111-8111-111111111111','authenticated','authenticated','m2-admin@fixture.invalid','x',now(),now(),now(),'{}','{}');
insert into private.user_access(auth_user_id,role,recipient_profile_id) values ('11111111-1111-4111-8111-111111111111','admin',null);

-- password-only (aal1) admin is denied
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select private.is_admin() as aal1_is_admin;   -- false
reset role;

-- MFA (aal2) admin is accepted
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal2"}',true);
set local role authenticated;
select private.is_admin() as aal2_is_admin;   -- true
reset role;
rollback;
```

**Expected:** `aal1_is_admin=false`, `aal2_is_admin=true`.

### Test 2.5: Inactive and unmapped users are denied

```sql
begin;
insert into auth.users (id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,raw_app_meta_data,raw_user_meta_data)
values ('44444444-4444-4444-8444-444444444444','authenticated','authenticated','m2-inactive@fixture.invalid','x',now(),now(),now(),'{}','{}'),
       ('55555555-5555-4555-8555-555555555555','authenticated','authenticated','m2-unmapped@fixture.invalid','x',now(),now(),now(),'{}','{}');
insert into public.recipient_profiles(id,name,is_active) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','Inactive',false);
insert into private.user_access(auth_user_id,role,recipient_profile_id) values ('44444444-4444-4444-8444-444444444444','recipient','cccccccc-cccc-4ccc-8ccc-cccccccccccc');

-- inactive recipient
select set_config('request.jwt.claims','{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select private.current_recipient_profile_id() as inactive_profile;   -- NULL
reset role;

-- unmapped user (Auth exists, no user_access row)
select set_config('request.jwt.claims','{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select count(*) as unmapped_transfers from public.transfers;         -- 0
reset role;
rollback;
```

**Expected:** `inactive_profile` is NULL and `unmapped_transfers=0`.

---

## Test Group 3: Audit and Triggers

### Test 3.1: Audit append-only (as owner is fine — the trigger blocks everyone)

```sql
begin;
insert into public.activity_logs(actor_auth_user_id,action,target_type,target_key,summary)
values (null,'setting.manual','setting','m2','manual');
update public.activity_logs set summary='tamper' where action='setting.manual';  -- must fail
delete from public.activity_logs where action='setting.manual';                  -- must fail
rollback;
```

**Expected:** both the update and delete raise `activity logs are append-only`.

### Test 3.2: updated_at trigger

```sql
begin;
insert into public.recipient_profiles(id,name) values ('abababab-abab-4bab-8bab-abababababab','Timestamp')
returning created_at, updated_at;
select pg_sleep(0.1);
update public.recipient_profiles set name='Timestamp 2' where id='abababab-abab-4bab-8bab-abababababab';
select updated_at from public.recipient_profiles where id='abababab-abab-4bab-8bab-abababababab';  -- greater than created_at
rollback;
```

**Expected:** `updated_at` advances after the update.

### Test 3.3: Delete paths

```sql
delete from public.transfers where false;         -- must fail: transfer delete blocked by trigger
select has_table_privilege('authenticated','public.activity_logs','DELETE') as audit_delete;  -- false
```

**Expected:** no hard-delete path for transfers; audit has no delete privilege.

---

## Clean Up

```powershell
npm run supabase:db:reset
```

This resets the local development database and reapplies migrations. It does **not**
touch any hosted project.

## Automated Test Execution

```powershell
npm run test:unit        # disposable-config unit tests
npm run test:supabase    # disposable reset + pgTAP + Auth integration (security proof)
npm run lint
npm run typecheck
npm run build
npm run supabase:config:validate
```

**Expected:** all pass. The pgTAP suite in `supabase/tests/rls-harness.test.sql`
asserts anonymous privilege denial, column-level denial, lookup access, write
boundaries, and the RLS role matrix.

## Validation Checklist

- [ ] Schema/tables match the approved design
- [ ] `private.user_access` is not API-exposed; anon has no privileges
- [ ] Seed data present (5 methods, 5 categories, 2 currencies)
- [ ] Constraints enforce name length, amount bounds/precision, archive and attachment rules
- [ ] Anonymous has no table/view privilege (checked with `has_table_privilege`)
- [ ] Recipient SELECT grants exclude email, phone, internal_notes, is_active, recipient_profile_id, archived_at, object_key
- [ ] Lookup tables are admin-readable, recipient-denied, anonymous-denied
- [ ] Recipients are read-only; no direct attachment or audit writes for `authenticated`
- [ ] Admin requires AAL2; inactive and unmapped users are denied
- [ ] Audit log is append-only; no transfer delete path

## Success Criteria

1. ✅ All automated tests pass (pgTAP, Auth integration, unit)
2. ✅ All validation checklist items confirmed
3. ✅ No security vulnerabilities identified
4. ✅ Documentation matches implementation
5. ✅ No unrelated changes introduced

## Next Steps

After successful manual testing and owner approval:

1. Update project-state.md to mark M2 as approved
2. Update current-task.md for M3
3. Update backlog.md to check M2 complete
4. Begin M3 — Authentication, provisioning, and session gates
