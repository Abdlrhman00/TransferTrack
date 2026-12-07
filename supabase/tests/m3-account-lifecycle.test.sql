begin;
select plan(40);

insert into auth.users (id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,raw_app_meta_data,raw_user_meta_data) values
 ('66666666-6666-4666-8666-666666666666','authenticated','authenticated','m3-admin@fixture.invalid','x',now(),now(),now(),'{}','{}'),
 ('77777777-7777-4777-8777-777777777777','authenticated','authenticated','m3-invited@fixture.invalid','x',now(),now(),now(),'{}','{}'),
 ('88888888-8888-4888-8888-888888888888','authenticated','authenticated','m3-other@fixture.invalid','x',now(),now(),now(),'{}','{}'),
 ('99999999-9999-4999-8999-999999999999','authenticated','authenticated','m3-unmapped@fixture.invalid','x',now(),now(),now(),'{}','{}');
insert into public.recipient_profiles(id,name,email,is_active) values
 ('10000000-0000-4000-8000-000000000001','M3 Recipient','m3-invited@fixture.invalid',true),
 ('10000000-0000-4000-8000-000000000002','M3 Duplicate','m3-invited@fixture.invalid',true),
 ('10000000-0000-4000-8000-000000000003','M3 Rollback','m3-other@fixture.invalid',true);
insert into private.user_access(auth_user_id,role,recipient_profile_id) values
 ('66666666-6666-4666-8666-666666666666','admin',null),
 ('77777777-7777-4777-8777-777777777777','recipient','10000000-0000-4000-8000-000000000001');
delete from private.user_access where auth_user_id='77777777-7777-4777-8777-777777777777';

-- AAL1 and non-admin callers cannot use account lifecycle RPCs.
select set_config('request.jwt.claims','{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select throws_ok($$select public.begin_recipient_invitation('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001')$$,'42501',null,'AAL1 admin cannot begin an invitation'); -- 1
reset role;
select set_config('request.jwt.claims','{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select throws_ok($$select * from public.get_recipient_account('10000000-0000-4000-8000-000000000001')$$,'42501',null,'unmapped caller cannot read recipient account administration'); -- 2
reset role;

select set_config('request.jwt.claims','{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated","aal":"aal2"}',true);
set local role authenticated;
select is((select role from public.resolve_user_access()),'admin','request identity resolves the protected admin mapping'); -- 3
select lives_ok($$select public.begin_recipient_invitation('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001')$$,'AAL2 admin records invitation intent'); -- 4
select is((select actor_auth_user_id from public.activity_logs where request_id='20000000-0000-4000-8000-000000000001' and action='auth_operation.invite_intent'),'66666666-6666-4666-8666-666666666666','invitation intent derives the admin actor'); -- 5
select throws_ok($$select public.complete_recipient_invitation('10000000-0000-4000-8000-000000000001','88888888-8888-4888-8888-888888888888','20000000-0000-4000-8000-000000000001')$$,'23503',null,'incorrect provider identity is rejected'); -- 6
reset role;
select is((select count(*)::int from private.user_access where recipient_profile_id='10000000-0000-4000-8000-000000000001'),0,'incorrect provider identity leaves no mapping'); -- 7
set local role authenticated;
select lives_ok($$select public.complete_recipient_invitation('10000000-0000-4000-8000-000000000001','77777777-7777-4777-8777-777777777777','20000000-0000-4000-8000-000000000001')$$,'exact provider identity links successfully'); -- 8
reset role;
select is((select recipient_profile_id from private.user_access where auth_user_id='77777777-7777-4777-8777-777777777777'),'10000000-0000-4000-8000-000000000001','mapping uses the exact provider Auth UUID'); -- 9
set local role authenticated;
select is((select actor_auth_user_id from public.activity_logs where request_id='20000000-0000-4000-8000-000000000001' and action='recipient_profile.provision_link'),'66666666-6666-4666-8666-666666666666','provision-link audit derives the admin actor'); -- 10
select is((select count(*)::int from public.activity_logs where request_id='20000000-0000-4000-8000-000000000001' and action='auth_operation.invite_succeeded'),1,'invitation success outcome is correlated'); -- 11
select lives_ok($$select public.complete_recipient_invitation('10000000-0000-4000-8000-000000000001','77777777-7777-4777-8777-777777777777','20000000-0000-4000-8000-000000000001')$$,'exact mapping retry is idempotent'); -- 12
reset role;
select is((select count(*)::int from private.user_access where auth_user_id='77777777-7777-4777-8777-777777777777'),1,'retry preserves one Auth mapping'); -- 13
set local role authenticated;
select is((select count(*)::int from public.activity_logs where request_id='20000000-0000-4000-8000-000000000001' and action in ('recipient_profile.provision_link','auth_operation.invite_succeeded')),2,'retry does not duplicate link or outcome events'); -- 14

select lives_ok($$select public.begin_recipient_invitation('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002')$$,'second invitation intent can be recorded'); -- 15
select throws_ok($$select public.complete_recipient_invitation('10000000-0000-4000-8000-000000000002','77777777-7777-4777-8777-777777777777','20000000-0000-4000-8000-000000000002')$$,'23505',null,'an Auth UUID cannot map to two recipients'); -- 16
reset role;
select is((select count(*)::int from private.user_access where recipient_profile_id='10000000-0000-4000-8000-000000000002'),0,'duplicate mapping rejection leaves second recipient unmapped'); -- 17
set local role authenticated;
select lives_ok($$select public.record_auth_operation_failure('20000000-0000-4000-8000-000000000002','invite','10000000-0000-4000-8000-000000000002')$$,'known provider failure is recorded safely'); -- 18
select is((select actor_auth_user_id from public.activity_logs where request_id='20000000-0000-4000-8000-000000000002' and action='auth_operation.invite_failed'),'66666666-6666-4666-8666-666666666666','failure outcome has derived actor and matching request UUID'); -- 19

select is(public.begin_recipient_deactivation('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000003'),'77777777-7777-4777-8777-777777777777','deactivation returns the existing mapped identity to the server'); -- 20
select is((select is_active from public.get_recipient_account('10000000-0000-4000-8000-000000000001')),false,'database denial commits before provider ban'); -- 21
select set_config('request.jwt.claims','{"sub":"77777777-7777-4777-8777-777777777777","role":"authenticated","aal":"aal1"}',true);
select is((select count(*)::int from public.recipient_profile_self),0,'existing recipient JWT is denied immediately after deactivation'); -- 22
select set_config('request.jwt.claims','{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$select public.complete_recipient_deactivation('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000003')$$,'ban success outcome can be recorded'); -- 23
select is((select actor_auth_user_id from public.activity_logs where request_id='20000000-0000-4000-8000-000000000003' and action='auth_operation.ban_succeeded'),'66666666-6666-4666-8666-666666666666','ban outcome derives the admin actor'); -- 24
select is(public.begin_recipient_reactivation('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000004'),'77777777-7777-4777-8777-777777777777','reactivation uses only the existing mapping'); -- 25
select is((select is_active from public.get_recipient_account('10000000-0000-4000-8000-000000000001')),false,'unban intent leaves profile inactive until completion'); -- 26
select lives_ok($$select public.complete_recipient_reactivation('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000004')$$,'reactivation completion is atomic'); -- 27
select is((select is_active from public.get_recipient_account('10000000-0000-4000-8000-000000000001')),true,'reactivation restores the existing recipient profile'); -- 28
select is((select actor_auth_user_id from public.activity_logs where request_id='20000000-0000-4000-8000-000000000004' and action='recipient_profile.reactivate'),'66666666-6666-4666-8666-666666666666','reactivation audit derives the admin actor'); -- 29
reset role;

select is(has_table_privilege('authenticated','private.user_access','SELECT'),false,'M3 preserves private identity table denial'); -- 30
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('resolve_user_access','get_recipient_account','list_recipient_accounts','begin_recipient_invitation','complete_recipient_invitation','record_auth_operation_failure','begin_recipient_deactivation','complete_recipient_deactivation','begin_recipient_reactivation','complete_recipient_reactivation','list_auth_operations','record_admin_auth_event') and (not p.prosecdef or array_to_string(p.proconfig,',')<>'search_path=""')),0,'all M3 RPCs are security definer with empty search_path'); -- 31
select set_config('request.jwt.claims','{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select is((select count(*)::int from public.resolve_user_access()),0,'unmapped Auth user resolves no application access'); -- 32
reset role;
select set_config('request.jwt.claims','{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated","aal":"aal2"}',true);
set local role authenticated;
select is((select outcome from public.list_auth_operations() where request_id='20000000-0000-4000-8000-000000000002'),'failed','failed provider outcome remains visible for reconciliation'); -- 33
select is((select count(*)::int from public.activity_logs where request_id::text like '20000000-%' and (summary||changes::text) ~* '(password|token|secret|https?://)'),0,'lifecycle audit contains no passwords tokens secrets or URLs'); -- 34

-- Force the outcome insert to fail after the mapping statement. The complete RPC
-- must roll back both its mapping and link event.
select lives_ok($$select public.begin_recipient_invitation('10000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000005')$$,'rollback probe intent is recorded'); -- 35
reset role;
create or replace function private.m3_test_fail_invite_outcome() returns trigger language plpgsql set search_path='' as $$ begin if new.action='auth_operation.invite_succeeded' then raise exception 'injected outcome failure'; end if; return new; end; $$;
create trigger m3_test_fail_invite_outcome before insert on public.activity_logs for each row execute function private.m3_test_fail_invite_outcome();
set local role authenticated;
select throws_ok($$select public.complete_recipient_invitation('10000000-0000-4000-8000-000000000003','88888888-8888-4888-8888-888888888888','20000000-0000-4000-8000-000000000005')$$,'P0001',null,'injected outcome failure aborts invitation completion'); -- 36
reset role;
select is((select count(*)::int from private.user_access where recipient_profile_id='10000000-0000-4000-8000-000000000003'),0,'outcome failure rolls back recipient mapping'); -- 37
set local role authenticated;
select is((select count(*)::int from public.activity_logs where request_id='20000000-0000-4000-8000-000000000005' and action='recipient_profile.provision_link'),0,'outcome failure rolls back provision-link audit'); -- 38
reset role;
drop trigger m3_test_fail_invite_outcome on public.activity_logs;
reset role;
select set_config('request.jwt.claims','{"role":"authenticated"}',true);
set local role authenticated;
select throws_ok($$select public.begin_recipient_invitation('10000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000006')$$,'42501',null,'null actor cannot begin account lifecycle operation'); -- 39
reset role;
select is(has_function_privilege('service_role','public.complete_recipient_invitation(uuid,uuid,uuid)','EXECUTE'),false,'service role cannot use user-JWT lifecycle RPC as ordinary SQL'); -- 40

select * from finish();
rollback;
