-- M3: request-scoped identity resolution and audited account lifecycle operations.
-- private.user_access remains unexposed and receives no API-role table grants.

create or replace function public.resolve_user_access()
returns table(role text, recipient_profile_id uuid, is_active boolean)
language sql stable security definer set search_path = '' as $$
  select ua.role, ua.recipient_profile_id,
    case when ua.role = 'recipient' then rp.is_active else true end
  from private.user_access ua
  left join public.recipient_profiles rp on rp.id = ua.recipient_profile_id
  where ua.auth_user_id = auth.uid();
$$;

create or replace function public.get_recipient_account(p_recipient_profile_id uuid)
returns table(recipient_profile_id uuid, name text, email text, is_active boolean, auth_user_id uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'administrator access is required' using errcode = '42501'; end if;
  return query
    select rp.id, rp.name, rp.email, rp.is_active, ua.auth_user_id
    from public.recipient_profiles rp
    left join private.user_access ua on ua.recipient_profile_id = rp.id and ua.role = 'recipient'
    where rp.id = p_recipient_profile_id;
end;
$$;

create or replace function public.list_recipient_accounts()
returns table(recipient_profile_id uuid, name text, email text, is_active boolean, auth_user_id uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'administrator access is required' using errcode = '42501'; end if;
  return query
    select rp.id, rp.name, rp.email, rp.is_active, ua.auth_user_id
    from public.recipient_profiles rp
    left join private.user_access ua on ua.recipient_profile_id = rp.id and ua.role = 'recipient'
    order by rp.created_at, rp.id;
end;
$$;

create or replace function public.begin_recipient_invitation(
  p_recipient_profile_id uuid,
  p_request_id uuid
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  existing_target uuid;
begin
  if actor is null or not private.is_admin() then raise exception 'administrator access is required' using errcode = '42501'; end if;
  if p_recipient_profile_id is null or p_request_id is null then raise exception 'recipient and operation are required' using errcode = '22023'; end if;

  select target_key::uuid into existing_target from public.activity_logs
    where request_id = p_request_id and action = 'auth_operation.invite_intent';
  if existing_target is not null and existing_target <> p_recipient_profile_id then
    raise exception 'operation is already associated with another recipient' using errcode = '23505';
  end if;
  if existing_target = p_recipient_profile_id then return; end if;
  if exists(select 1 from public.activity_logs where request_id = p_request_id and action like 'auth_operation.%') then
    raise exception 'operation identifier is already in use' using errcode = '23505';
  end if;
  if exists(select 1 from private.user_access ua where ua.recipient_profile_id = p_recipient_profile_id) then
    raise exception 'recipient access is already provisioned' using errcode = '23505';
  end if;
  if not exists(
    select 1 from public.recipient_profiles rp
    where rp.id = p_recipient_profile_id and rp.is_active and nullif(trim(rp.email), '') is not null
  ) then raise exception 'an active recipient with an email address is required' using errcode = '23502'; end if;

  insert into public.activity_logs(actor_auth_user_id, action, target_type, target_key, summary, changes, request_id)
  values(
    actor, 'auth_operation.invite_intent', 'auth_operation', p_recipient_profile_id::text,
    'Recipient invitation requested', jsonb_build_object('operation', 'invite'), p_request_id
  );
end;
$$;

create or replace function public.complete_recipient_invitation(
  p_recipient_profile_id uuid,
  p_auth_user_id uuid,
  p_request_id uuid
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  provider_email text;
  recipient_email text;
begin
  if actor is null or not private.is_admin() then raise exception 'administrator access is required' using errcode = '42501'; end if;
  if p_recipient_profile_id is null or p_auth_user_id is null or p_request_id is null then
    raise exception 'recipient, provider identity, and operation are required' using errcode = '22023';
  end if;
  if not exists(
    select 1 from public.activity_logs
    where request_id = p_request_id and action = 'auth_operation.invite_intent'
      and target_key = p_recipient_profile_id::text
  ) then raise exception 'matching invitation intent was not found' using errcode = '23503'; end if;

  if exists(select 1 from public.activity_logs where request_id = p_request_id and action = 'auth_operation.invite_succeeded') then
    if exists(
      select 1 from private.user_access ua
      where ua.auth_user_id = p_auth_user_id and ua.role = 'recipient'
        and ua.recipient_profile_id = p_recipient_profile_id
    ) then return; end if;
    raise exception 'invitation outcome conflicts with the recipient mapping' using errcode = '23505';
  end if;

  select au.email into provider_email from auth.users au where au.id = p_auth_user_id;
  select rp.email into recipient_email from public.recipient_profiles rp where rp.id = p_recipient_profile_id;
  if provider_email is null or recipient_email is null or lower(provider_email) <> lower(recipient_email) then
    raise exception 'provider identity does not match the recipient invitation' using errcode = '23503';
  end if;
  if exists(
    select 1 from private.user_access ua
    where (ua.auth_user_id = p_auth_user_id or ua.recipient_profile_id = p_recipient_profile_id)
      and not (ua.auth_user_id = p_auth_user_id and ua.role = 'recipient' and ua.recipient_profile_id = p_recipient_profile_id)
  ) then raise exception 'provider identity or recipient is already linked' using errcode = '23505'; end if;

  -- Mapping, link audit, and success outcome commit or roll back together.
  insert into private.user_access(auth_user_id, role, recipient_profile_id)
  values(p_auth_user_id, 'recipient', p_recipient_profile_id)
  on conflict (auth_user_id) do nothing;

  if not exists(
    select 1 from private.user_access ua
    where ua.auth_user_id = p_auth_user_id and ua.role = 'recipient'
      and ua.recipient_profile_id = p_recipient_profile_id
  ) then raise exception 'provider identity or recipient is already linked' using errcode = '23505'; end if;

  insert into public.activity_logs(actor_auth_user_id, action, target_type, target_key, summary, changes, request_id)
  values(
    actor, 'recipient_profile.provision_link', 'recipient_profile', p_recipient_profile_id::text,
    'Recipient access linked', jsonb_build_object('operation', 'invite'), p_request_id
  );
  insert into public.activity_logs(actor_auth_user_id, action, target_type, target_key, summary, changes, request_id)
  values(
    actor, 'auth_operation.invite_succeeded', 'auth_operation', p_recipient_profile_id::text,
    'Recipient invitation linked', jsonb_build_object('operation', 'invite', 'outcome', 'succeeded'), p_request_id
  );
end;
$$;

create or replace function public.record_auth_operation_failure(
  p_request_id uuid,
  p_operation text,
  p_recipient_profile_id uuid
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  intent_action text;
  failure_action text;
  success_action text;
begin
  if actor is null or not private.is_admin() then raise exception 'administrator access is required' using errcode = '42501'; end if;
  if p_operation not in ('invite', 'ban', 'unban') or p_request_id is null or p_recipient_profile_id is null then
    raise exception 'invalid authentication operation' using errcode = '22023';
  end if;
  intent_action := 'auth_operation.' || p_operation || '_intent';
  failure_action := 'auth_operation.' || p_operation || '_failed';
  success_action := 'auth_operation.' || p_operation || '_succeeded';
  if not exists(
    select 1 from public.activity_logs
    where request_id = p_request_id and action = intent_action and target_key = p_recipient_profile_id::text
  ) then raise exception 'matching operation intent was not found' using errcode = '23503'; end if;
  if exists(select 1 from public.activity_logs where request_id = p_request_id and action = success_action) then
    raise exception 'operation already has a success outcome' using errcode = '23505';
  end if;
  if exists(select 1 from public.activity_logs where request_id = p_request_id and action = failure_action) then return; end if;

  insert into public.activity_logs(actor_auth_user_id, action, target_type, target_key, summary, changes, request_id)
  values(
    actor, failure_action, 'auth_operation', p_recipient_profile_id::text,
    'Authentication operation failed', jsonb_build_object('operation', p_operation, 'outcome', 'failed'), p_request_id
  );
end;
$$;

create or replace function public.begin_recipient_deactivation(
  p_recipient_profile_id uuid,
  p_request_id uuid
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  mapped_auth_user_id uuid;
  was_active boolean;
begin
  if actor is null or not private.is_admin() then raise exception 'administrator access is required' using errcode = '42501'; end if;
  if p_recipient_profile_id is null or p_request_id is null then raise exception 'recipient and operation are required' using errcode = '22023'; end if;

  select rp.is_active, ua.auth_user_id into was_active, mapped_auth_user_id
  from public.recipient_profiles rp
  join private.user_access ua on ua.recipient_profile_id = rp.id and ua.role = 'recipient'
  where rp.id = p_recipient_profile_id
  for update of rp;
  if mapped_auth_user_id is null then raise exception 'linked recipient access was not found' using errcode = '23503'; end if;

  if exists(select 1 from public.activity_logs where request_id = p_request_id and action = 'auth_operation.ban_intent') then
    if not exists(select 1 from public.activity_logs where request_id = p_request_id and action = 'auth_operation.ban_intent' and target_key = p_recipient_profile_id::text) then
      raise exception 'operation is already associated with another recipient' using errcode = '23505';
    end if;
    return mapped_auth_user_id;
  end if;
  if exists(select 1 from public.activity_logs where request_id = p_request_id and action like 'auth_operation.%') then
    raise exception 'operation identifier is already in use' using errcode = '23505';
  end if;

  -- The access-denying state and all its audit events commit before Auth Admin ban.
  update public.recipient_profiles set is_active = false where id = p_recipient_profile_id;
  if was_active then
    insert into public.activity_logs(actor_auth_user_id, action, target_type, target_key, summary, changes, request_id)
    values(
      actor, 'recipient_profile.deactivate', 'recipient_profile', p_recipient_profile_id::text,
      'Recipient access deactivated', jsonb_build_object('is_active', jsonb_build_object('from', true, 'to', false)), p_request_id
    );
  end if;
  insert into public.activity_logs(actor_auth_user_id, action, target_type, target_key, summary, changes, request_id)
  values(
    actor, 'auth_operation.ban_intent', 'auth_operation', p_recipient_profile_id::text,
    'Recipient sign-in ban requested', jsonb_build_object('operation', 'ban'), p_request_id
  );
  return mapped_auth_user_id;
end;
$$;

create or replace function public.complete_recipient_deactivation(
  p_recipient_profile_id uuid,
  p_request_id uuid
) returns void
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not private.is_admin() then raise exception 'administrator access is required' using errcode = '42501'; end if;
  if not exists(
    select 1 from public.activity_logs
    where request_id = p_request_id and action = 'auth_operation.ban_intent' and target_key = p_recipient_profile_id::text
  ) then raise exception 'matching ban intent was not found' using errcode = '23503'; end if;
  if not exists(select 1 from public.recipient_profiles rp where rp.id = p_recipient_profile_id and not rp.is_active) then
    raise exception 'recipient must remain inactive while banning' using errcode = '23514';
  end if;
  if exists(select 1 from public.activity_logs where request_id = p_request_id and action = 'auth_operation.ban_succeeded') then return; end if;
  insert into public.activity_logs(actor_auth_user_id, action, target_type, target_key, summary, changes, request_id)
  values(
    actor, 'auth_operation.ban_succeeded', 'auth_operation', p_recipient_profile_id::text,
    'Recipient sign-in ban completed', jsonb_build_object('operation', 'ban', 'outcome', 'succeeded'), p_request_id
  );
end;
$$;

create or replace function public.begin_recipient_reactivation(
  p_recipient_profile_id uuid,
  p_request_id uuid
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  mapped_auth_user_id uuid;
  current_active boolean;
begin
  if actor is null or not private.is_admin() then raise exception 'administrator access is required' using errcode = '42501'; end if;
  if p_recipient_profile_id is null or p_request_id is null then raise exception 'recipient and operation are required' using errcode = '22023'; end if;
  select rp.is_active, ua.auth_user_id into current_active, mapped_auth_user_id
  from public.recipient_profiles rp
  join private.user_access ua on ua.recipient_profile_id = rp.id and ua.role = 'recipient'
  where rp.id = p_recipient_profile_id
  for update of rp;
  if mapped_auth_user_id is null then raise exception 'linked recipient access was not found' using errcode = '23503'; end if;

  if exists(select 1 from public.activity_logs where request_id = p_request_id and action = 'auth_operation.unban_intent') then
    if not exists(select 1 from public.activity_logs where request_id = p_request_id and action = 'auth_operation.unban_intent' and target_key = p_recipient_profile_id::text) then
      raise exception 'operation is already associated with another recipient' using errcode = '23505';
    end if;
    return mapped_auth_user_id;
  end if;
  if current_active then raise exception 'recipient access is already active' using errcode = '23505'; end if;
  if exists(select 1 from public.activity_logs where request_id = p_request_id and action like 'auth_operation.%') then
    raise exception 'operation identifier is already in use' using errcode = '23505';
  end if;

  insert into public.activity_logs(actor_auth_user_id, action, target_type, target_key, summary, changes, request_id)
  values(
    actor, 'auth_operation.unban_intent', 'auth_operation', p_recipient_profile_id::text,
    'Recipient sign-in unban requested', jsonb_build_object('operation', 'unban'), p_request_id
  );
  return mapped_auth_user_id;
end;
$$;

create or replace function public.complete_recipient_reactivation(
  p_recipient_profile_id uuid,
  p_request_id uuid
) returns void
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not private.is_admin() then raise exception 'administrator access is required' using errcode = '42501'; end if;
  if not exists(
    select 1 from public.activity_logs
    where request_id = p_request_id and action = 'auth_operation.unban_intent' and target_key = p_recipient_profile_id::text
  ) then raise exception 'matching unban intent was not found' using errcode = '23503'; end if;
  if exists(select 1 from public.activity_logs where request_id = p_request_id and action = 'auth_operation.unban_succeeded') then
    if exists(select 1 from public.recipient_profiles rp where rp.id = p_recipient_profile_id and rp.is_active) then return; end if;
    raise exception 'reactivation outcome conflicts with recipient status' using errcode = '23505';
  end if;

  -- Activation, its audit events, and the provider outcome commit atomically.
  update public.recipient_profiles set is_active = true where id = p_recipient_profile_id;
  insert into public.activity_logs(actor_auth_user_id, action, target_type, target_key, summary, changes, request_id)
  values(
    actor, 'recipient_profile.reactivate', 'recipient_profile', p_recipient_profile_id::text,
    'Recipient access reactivated', jsonb_build_object('is_active', jsonb_build_object('from', false, 'to', true)), p_request_id
  );
  insert into public.activity_logs(actor_auth_user_id, action, target_type, target_key, summary, changes, request_id)
  values(
    actor, 'auth_operation.unban_succeeded', 'auth_operation', p_recipient_profile_id::text,
    'Recipient sign-in unban completed', jsonb_build_object('operation', 'unban', 'outcome', 'succeeded'), p_request_id
  );
end;
$$;

create or replace function public.list_auth_operations()
returns table(
  request_id uuid,
  operation text,
  recipient_profile_id uuid,
  auth_user_id uuid,
  contact_email text,
  is_active boolean,
  outcome text,
  created_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'administrator access is required' using errcode = '42501'; end if;
  return query
    with intents as (
      select al.id, al.request_id, al.target_key::uuid as recipient_profile_id, al.occurred_at,
        case al.action
          when 'auth_operation.invite_intent' then 'invite'
          when 'auth_operation.ban_intent' then 'ban'
          when 'auth_operation.unban_intent' then 'unban'
        end as operation
      from public.activity_logs al
      where al.action in ('auth_operation.invite_intent', 'auth_operation.ban_intent', 'auth_operation.unban_intent')
    )
    select i.request_id, i.operation, i.recipient_profile_id, ua.auth_user_id, rp.email, rp.is_active,
      coalesce((
        select case o.action when 'auth_operation.' || i.operation || '_succeeded' then 'succeeded' else 'failed' end
        from public.activity_logs o
        where o.request_id = i.request_id
          and o.action in ('auth_operation.' || i.operation || '_succeeded', 'auth_operation.' || i.operation || '_failed')
        order by o.id desc limit 1
      ), 'pending') as outcome,
      i.occurred_at
    from intents i
    join public.recipient_profiles rp on rp.id = i.recipient_profile_id
    left join private.user_access ua on ua.recipient_profile_id = rp.id and ua.role = 'recipient'
    order by i.id desc;
end;
$$;

create or replace function public.record_admin_auth_event(
  p_event text,
  p_request_id uuid
) returns void
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not private.is_admin() then raise exception 'administrator access is required' using errcode = '42501'; end if;
  if p_event not in ('sign_in', 'mfa_verified', 'sign_out') or p_request_id is null then
    raise exception 'invalid administrator authentication event' using errcode = '22023';
  end if;
  if exists(select 1 from public.activity_logs where request_id = p_request_id and action = 'auth_operation.admin_' || p_event) then return; end if;
  insert into public.activity_logs(actor_auth_user_id, action, target_type, target_key, summary, changes, request_id)
  values(
    actor, 'auth_operation.admin_' || p_event, 'auth_operation', actor::text,
    'Administrator authentication event', jsonb_build_object('event', p_event), p_request_id
  );
end;
$$;

revoke all on function public.resolve_user_access() from public, anon, authenticated, service_role;
revoke all on function public.get_recipient_account(uuid) from public, anon, authenticated, service_role;
revoke all on function public.list_recipient_accounts() from public, anon, authenticated, service_role;
revoke all on function public.begin_recipient_invitation(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.complete_recipient_invitation(uuid, uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.record_auth_operation_failure(uuid, text, uuid) from public, anon, authenticated, service_role;
revoke all on function public.begin_recipient_deactivation(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.complete_recipient_deactivation(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.begin_recipient_reactivation(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.complete_recipient_reactivation(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.list_auth_operations() from public, anon, authenticated, service_role;
revoke all on function public.record_admin_auth_event(text, uuid) from public, anon, authenticated, service_role;

grant execute on function public.resolve_user_access() to authenticated;
grant execute on function public.get_recipient_account(uuid) to authenticated;
grant execute on function public.list_recipient_accounts() to authenticated;
grant execute on function public.begin_recipient_invitation(uuid, uuid) to authenticated;
grant execute on function public.complete_recipient_invitation(uuid, uuid, uuid) to authenticated;
grant execute on function public.record_auth_operation_failure(uuid, text, uuid) to authenticated;
grant execute on function public.begin_recipient_deactivation(uuid, uuid) to authenticated;
grant execute on function public.complete_recipient_deactivation(uuid, uuid) to authenticated;
grant execute on function public.begin_recipient_reactivation(uuid, uuid) to authenticated;
grant execute on function public.complete_recipient_reactivation(uuid, uuid) to authenticated;
grant execute on function public.list_auth_operations() to authenticated;
grant execute on function public.record_admin_auth_event(text, uuid) to authenticated;
