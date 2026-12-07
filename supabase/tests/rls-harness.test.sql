begin;
select plan(82);

-- ============================================================================
-- Fixtures (created as owner/postgres; the whole file runs in one transaction
-- and is rolled back, so nothing is written to the persistent database).
-- ============================================================================
insert into auth.users (id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,raw_app_meta_data,raw_user_meta_data) values
 ('11111111-1111-4111-8111-111111111111','authenticated','authenticated','m2-admin@fixture.invalid','x',now(),now(),now(),'{}','{}'),
 ('22222222-2222-4222-8222-222222222222','authenticated','authenticated','m2-a@fixture.invalid','x',now(),now(),now(),'{}','{}'),
 ('33333333-3333-4333-8333-333333333333','authenticated','authenticated','m2-b@fixture.invalid','x',now(),now(),now(),'{}','{}'),
 ('44444444-4444-4444-8444-444444444444','authenticated','authenticated','m2-inactive@fixture.invalid','x',now(),now(),now(),'{}','{}'),
 ('55555555-5555-4555-8555-555555555555','authenticated','authenticated','m2-unmapped@fixture.invalid','x',now(),now(),now(),'{}','{}') on conflict (id) do nothing;
insert into public.recipient_profiles(id,name,email,phone,internal_notes,is_active) values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Recipient A','a@fixture.invalid','+20000000001','admin note A',true),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','Recipient B','b@fixture.invalid','+20000000002','admin note B',true),
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','Inactive Recipient','c@fixture.invalid','+20000000003','admin note C',false);
insert into private.user_access(auth_user_id,role,recipient_profile_id) values
 ('11111111-1111-4111-8111-111111111111','admin',null),
 ('22222222-2222-4222-8222-222222222222','recipient','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
 ('33333333-3333-4333-8333-333333333333','recipient','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
 ('44444444-4444-4444-8444-444444444444','recipient','cccccccc-cccc-4ccc-8ccc-cccccccccccc');
insert into public.transfers(id,recipient_profile_id,title,amount,currency_code,transfer_date,method_id,method_name_snapshot,category_id,category_name_snapshot,created_by)
select 'dddddddd-dddd-4ddd-8ddd-dddddddddddd','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','A transfer',10,'EGP',date '2026-01-01',m.id,m.name,c.id,c.name,'11111111-1111-4111-8111-111111111111' from public.transfer_methods m cross join public.transfer_categories c where m.name='Cash' and c.name='Support';
insert into public.transfers(id,recipient_profile_id,title,amount,currency_code,transfer_date,method_id,method_name_snapshot,category_id,category_name_snapshot,created_by)
select 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','B transfer',11,'EGP',date '2026-01-02',m.id,m.name,c.id,c.name,'11111111-1111-4111-8111-111111111111' from public.transfer_methods m cross join public.transfer_categories c where m.name='Cash' and c.name='Support';
insert into public.transfer_attachments(transfer_id,object_key,original_filename,mime_type,size_bytes,recipient_visible,created_by,upload_state) values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','transfers/d/a.pdf','a.pdf','application/pdf',100,true,'11111111-1111-4111-8111-111111111111','ready');
insert into public.transfer_attachments(transfer_id,object_key,original_filename,mime_type,size_bytes,recipient_visible,created_by,upload_state) values
 ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','transfers/d/hidden.pdf','hidden.pdf','application/pdf',101,false,'11111111-1111-4111-8111-111111111111','ready'),
 ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','transfers/d/pending.pdf','pending.pdf',null,null,true,'11111111-1111-4111-8111-111111111111','pending'),
 ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','transfers/e/b.pdf','b.pdf','application/pdf',103,true,'11111111-1111-4111-8111-111111111111','ready');
insert into public.transfer_attachments(transfer_id,object_key,original_filename,mime_type,size_bytes,recipient_visible,created_by,upload_state,removed_at,removed_by) values
 ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','transfers/d/removed.pdf','removed.pdf','application/pdf',102,true,'11111111-1111-4111-8111-111111111111','ready',now(),'11111111-1111-4111-8111-111111111111');
insert into public.activity_logs(actor_auth_user_id,action,target_type,target_key,summary) values ('11111111-1111-4111-8111-111111111111','setting.seeded','setting','m2','fixture setup');

-- ============================================================================
-- A. Anonymous holds no privileges (privilege-level, not merely zero RLS rows).
-- ============================================================================
select is(has_table_privilege('anon','public.recipient_profiles','SELECT'), false, 'anon lacks SELECT on recipient_profiles');            -- 1
select is(has_table_privilege('anon','public.transfers','SELECT'), false, 'anon lacks SELECT on transfers');                            -- 2
select is(has_table_privilege('anon','public.transfer_attachments','SELECT'), false, 'anon lacks SELECT on transfer_attachments');      -- 3
select is(has_table_privilege('anon','public.transfer_methods','SELECT'), false, 'anon lacks SELECT on transfer_methods');              -- 4
select is(has_table_privilege('anon','public.transfer_categories','SELECT'), false, 'anon lacks SELECT on transfer_categories');        -- 5
select is(has_table_privilege('anon','public.supported_currencies','SELECT'), false, 'anon lacks SELECT on supported_currencies');      -- 6
select is(has_table_privilege('anon','public.activity_logs','SELECT'), false, 'anon lacks SELECT on activity_logs');                     -- 7
select is(has_table_privilege('anon','public.recipient_profile_self','SELECT'), false, 'anon lacks SELECT on recipient_profile_self');  -- 8
select is(has_table_privilege('anon','public.recipient_transfer_history','SELECT'), false, 'anon lacks SELECT on recipient_transfer_history'); -- 9
select is(has_table_privilege('anon','public.transfers','INSERT'), false, 'anon lacks INSERT on transfers');                            -- 10
select is(has_schema_privilege('anon','private','USAGE'), false, 'anon lacks USAGE on private schema');                                 -- 11
select is(has_function_privilege('anon','private.is_admin()','EXECUTE'), false, 'anon cannot execute is_admin()');                       -- 12
select is(has_function_privilege('anon','private.current_recipient_profile_id()','EXECUTE'), false, 'anon cannot execute current_recipient_profile_id()'); -- 13
set local role anon;
select throws_ok($$select count(*) from public.transfers$$,'42501',NULL,'anonymous query errors instead of returning zero rows'); -- 14
reset role;

-- ============================================================================
-- B. Authenticated SELECT column grants match the recipient-safe projection.
-- ============================================================================
select is(has_column_privilege('authenticated','public.recipient_profiles','name','SELECT'), true, 'authenticated reads profile name');           -- 15
select is(has_column_privilege('authenticated','public.recipient_profiles','email','SELECT'), false, 'profile email not readable');              -- 16
select is(has_column_privilege('authenticated','public.recipient_profiles','phone','SELECT'), false, 'profile phone not readable');              -- 17
select is(has_column_privilege('authenticated','public.recipient_profiles','internal_notes','SELECT'), false, 'profile internal_notes not readable'); -- 18
select is(has_column_privilege('authenticated','public.recipient_profiles','is_active','SELECT'), false, 'profile is_active not readable');       -- 19
select is(has_column_privilege('authenticated','public.transfers','title','SELECT'), true, 'authenticated reads transfer title');                 -- 20
select is(has_column_privilege('authenticated','public.transfers','recipient_profile_id','SELECT'), false, 'transfer recipient_profile_id not readable'); -- 21
select is(has_column_privilege('authenticated','public.transfers','archived_at','SELECT'), false, 'transfer archived_at not readable');           -- 22
select is(has_column_privilege('authenticated','public.transfers','archive_reason','SELECT'), false, 'transfer archive_reason not readable');     -- 23
select is(has_column_privilege('authenticated','public.transfers','created_by','SELECT'), false, 'transfer created_by not readable');             -- 24
select is(has_column_privilege('authenticated','public.transfer_attachments','original_filename','SELECT'), true, 'attachment original_filename readable'); -- 25
select is(has_column_privilege('authenticated','public.transfer_attachments','object_key','SELECT'), false, 'attachment object_key not readable'); -- 26
select is(has_column_privilege('authenticated','public.transfer_attachments','created_by','SELECT'), false, 'attachment created_by not readable'); -- 27
select is(has_table_privilege('authenticated','public.recipient_profile_self','SELECT'), true, 'authenticated may select profile view');          -- 28
select is(has_table_privilege('authenticated','public.recipient_transfer_history','SELECT'), true, 'authenticated may select transfer view');     -- 29

-- ============================================================================
-- C. Lookup tables are admin-only (RLS-gated); no anonymous access.
-- ============================================================================
select is(has_table_privilege('authenticated','public.transfer_methods','SELECT'), true, 'authenticated can select transfer_methods for admin path'); -- 30
select is(has_table_privilege('authenticated','public.transfer_categories','SELECT'), true, 'authenticated can select transfer_categories for admin path'); -- 31
select is(has_table_privilege('authenticated','public.supported_currencies','SELECT'), true, 'authenticated can select supported_currencies for admin path'); -- 32
update public.transfer_methods set is_active=false where name='Other';
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal2"}',true);
set local role authenticated;
select is((select count(*)::int from public.transfer_methods),5,'admin reads methods including inactive values');  -- 33
select is((select count(*)::int from public.supported_currencies),2,'admin reads all currencies');                  -- 34
reset role;
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select is((select count(*)::int from public.transfer_methods),0,'recipient reads no method rows');                   -- 35
select is((select count(*)::int from public.supported_currencies),0,'recipient reads no currency rows');             -- 36
reset role;

-- ============================================================================
-- D. Write boundaries: admin path may mutate; attachments/audit do not; no delete.
-- ============================================================================
select is(has_table_privilege('authenticated','public.transfers','INSERT'), true, 'admin path can insert transfers');        -- 37
select is(has_table_privilege('authenticated','public.transfers','UPDATE'), true, 'admin path can update transfers');        -- 38
select is(has_table_privilege('authenticated','public.transfers','DELETE'), false, 'no DELETE on transfers');                 -- 39
select is(has_table_privilege('authenticated','public.recipient_profiles','INSERT'), true, 'admin path can insert profiles'); -- 40
select is(has_table_privilege('authenticated','public.transfer_attachments','INSERT'), false, 'no direct attachment INSERT'); -- 41
select is(has_table_privilege('authenticated','public.transfer_attachments','UPDATE'), false, 'no direct attachment UPDATE'); -- 42
select is(has_table_privilege('authenticated','public.activity_logs','INSERT'), false, 'no direct audit INSERT');             -- 43
select is(has_table_privilege('authenticated','public.activity_logs','UPDATE'), false, 'no audit UPDATE');                    -- 44
select is(has_table_privilege('authenticated','public.activity_logs','DELETE'), false, 'no audit DELETE');                    -- 45

-- ============================================================================
-- E. RLS behaviour executed as the intended role with JWT claims.
-- ============================================================================
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select is((select count(*)::int from public.transfers),0,'admin without AAL2 is denied'); reset role;  -- 46
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal2"}',true);
set local role authenticated;
select is((select count(*)::int from public.transfers),2,'admin with AAL2 reads all transfers');       -- 47
select ok((select count(*) from public.activity_logs)>0,'admin can read audit logs'); reset role;        -- 48
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select is((select count(*)::int from public.transfers),1,'recipient A reads own transfer');                              -- 49
select is((select count(*)::int from public.transfers where title='B transfer'),0,'recipient A cannot read recipient B'); -- 50
select is((select count(*)::int from public.recipient_transfer_history),1,'recipient A reads safe transfer view');       -- 51
select is((select count(*)::int from public.recipient_profile_self),1,'recipient A reads safe profile view');             -- 52
select is((select count(*)::int from public.transfer_attachments),1,'recipient A reads authorized attachment');          -- 53
select is((select count(*)::int from public.activity_logs),0,'recipient cannot read audit logs');                         -- 54
select throws_ok($$select internal_notes from public.recipient_profiles$$,'42501',NULL,'recipient cannot select profile internal_notes'); -- 55
select throws_ok($$select recipient_profile_id from public.transfers$$,'42501',NULL,'recipient cannot select transfer recipient_profile_id'); -- 56
select throws_ok($$select archived_at from public.transfers$$,'42501',NULL,'recipient cannot select transfer archived_at'); -- 57
select throws_ok($$select object_key from public.transfer_attachments$$,'42501',NULL,'recipient cannot select attachment object_key'); -- 58
select lives_ok($$update public.transfers set title='blocked' where id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'$$,'recipient update is safely denied'); -- 59
select is((select title from public.transfers where id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'),'A transfer','recipient write did not alter transfer'); -- 60
select throws_ok($$insert into public.recipient_profiles(name) values('recipient write')$$,'42501',NULL,'recipient insert is denied by RLS'); -- 61
reset role;
select set_config('request.jwt.claims','{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select is((select count(*)::int from public.transfers),0,'deactivated recipient cannot read transfers');  -- 62
select is((select count(*)::int from public.recipient_profile_self),0,'deactivated recipient cannot read profile'); -- 63
reset role;
select set_config('request.jwt.claims','{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select is((select count(*)::int from public.transfers),0,'unmapped user cannot read'); reset role;         -- 64

-- ============================================================================
-- F. Attachment visibility matrix (recipient A) and admin full read.
-- ============================================================================
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select is((select count(*)::int from public.transfer_attachments where transfer_id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'),0,'recipient A cannot read recipient B attachment'); -- 65
select is((select count(*)::int from public.transfer_attachments where recipient_visible=false),0,'recipient A cannot read non-visible attachment');               -- 66
select is((select count(*)::int from public.transfer_attachments where removed_at is not null),0,'recipient A cannot read removed attachment');                     -- 67
select is((select count(*)::int from public.transfer_attachments where upload_state<>'ready'),0,'recipient A cannot read non-ready attachment');                     -- 68
reset role;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal2"}',true);
set local role authenticated;
select is((select count(*)::int from public.transfer_attachments),5,'admin reads all attachments including hidden/removed/pending'); -- 69
reset role;

-- ============================================================================
-- G. SECURITY DEFINER configuration and function ACLs.
-- ============================================================================
select is((select p.prosecdef from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname='is_admin'),true,'is_admin is security definer'); -- 70
select is((select array_to_string(p.proconfig,',') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname='is_admin'),'search_path=""','is_admin pins empty search_path'); -- 71
select is((select p.prosecdef from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname='current_recipient_profile_id'),true,'current_recipient_profile_id is security definer'); -- 72
select is((select array_to_string(p.proconfig,',') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname='current_recipient_profile_id'),'search_path=""','current_recipient_profile_id pins empty search_path'); -- 73
select is((select p.prosecdef from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname='audit_row_change'),true,'audit_row_change is security definer'); -- 74
select is((select array_to_string(p.proconfig,',') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname='audit_row_change'),'search_path=""','audit_row_change pins empty search_path'); -- 75
select is(has_function_privilege('authenticated','private.audit_row_change()','EXECUTE'),false,'authenticated cannot execute audit_row_change'); -- 76
select is(has_function_privilege('authenticated','private.validate_transfer_amount()','EXECUTE'),false,'authenticated cannot execute validate_transfer_amount'); -- 77

-- ============================================================================
-- H. Audit atomicity and append-only immutability.
-- ============================================================================
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","aal":"aal2"}',true);
set local role authenticated;
insert into public.recipient_profiles(name) values('audit probe');
select is((select count(*)::int from public.activity_logs where actor_auth_user_id='11111111-1111-4111-8111-111111111111' and action='recipient_profile.insert'),1,'mutation writes atomic audit event with derived actor'); -- 78
reset role;
select throws_ok($$update public.activity_logs set summary='tamper' where id=(select min(id) from public.activity_logs)$$,'P0001',NULL,'audit rows cannot be updated'); -- 79
select throws_ok($$delete from public.activity_logs where id=(select min(id) from public.activity_logs)$$,'P0001',NULL,'audit rows cannot be deleted'); -- 80

-- ============================================================================
-- I. Null-actor enforcement: an API mutation with no authenticated subject
-- must fail even for an RLS-bypassing role, and must not bypass audit.
-- ============================================================================
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select throws_ok($$insert into public.recipient_profiles(name) values('no actor')$$,'42501',NULL,'insert without an authenticated actor is rejected'); -- 81
select set_config('request.jwt.claims','{"role":"anonymous"}',true);
select throws_ok($$update public.transfers set title='no actor' where id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'$$,'42501',NULL,'update without an authenticated actor is rejected'); -- 82

select * from finish();
rollback;
