begin;
select plan(14);

select ok(not has_table_privilege('anon', 'public.request_limits', 'SELECT'), 'anonymous cannot read limiter keys');
select ok(not has_table_privilege('authenticated', 'public.request_limits', 'SELECT'), 'visitors cannot read limiter keys');
select ok(not has_function_privilege('anon', 'public.consume_request_limit(text, integer, integer)', 'EXECUTE'), 'anonymous cannot change quotas');
select ok(not has_function_privilege('authenticated', 'public.consume_request_limit(text, integer, integer)', 'EXECUTE'), 'visitors cannot change quotas');
select ok(has_function_privilege('service_role', 'public.consume_request_limit(text, integer, integer)', 'EXECUTE'), 'only server can consume quotas');
select is(public.consume_request_limit(repeat('a', 64), 2, 60), true, 'first request allowed');
select is(public.consume_request_limit(repeat('a', 64), 2, 60), true, 'last allowed request accepted');
select is(public.consume_request_limit(repeat('a', 64), 2, 60), false, 'over quota request rejected');
select is(public.consume_request_limit(repeat('b', 64), 2, 60), true, 'different subject has independent quota');
update public.request_limits set expires_at = clock_timestamp() - interval '1 second' where key_hash = repeat('a', 64);
select is(public.consume_request_limit(repeat('a', 64), 2, 60), true, 'expired window resets');
select throws_ok($$select public.consume_request_limit('email@example.com', 2, 60)$$, 'P0001', 'Invalid rate limit configuration', 'raw identifying keys rejected');

insert into auth.users (id, email) values
('f1000000-0000-0000-0000-000000000001', 'limit-admin@example.test'),
('f2000000-0000-0000-0000-000000000002', 'limit-voter@example.test');
update public.profiles set role = 'admin' where id = 'f1000000-0000-0000-0000-000000000001';
insert into public.polls (id, question, created_by) values
('f3000000-0000-0000-0000-000000000003', 'Limit test', 'f1000000-0000-0000-0000-000000000001');
insert into public.poll_options (id, poll_id, label, position) values
('f4000000-0000-0000-0000-000000000004', 'f3000000-0000-0000-0000-000000000003', 'Nara', 0),
('f5000000-0000-0000-0000-000000000005', 'f3000000-0000-0000-0000-000000000003', 'Kyoto', 1);
insert into public.request_limits (key_hash, request_count, expires_at) values
(encode(extensions.digest('vote:f2000000-0000-0000-0000-000000000002', 'sha256'), 'hex'), 30, clock_timestamp() + interval '1 minute');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'f2000000-0000-0000-0000-000000000002', true);
select throws_ok($$select public.cast_poll_vote('f3000000-0000-0000-0000-000000000003', 'f4000000-0000-0000-0000-000000000004')$$, 'P0429', 'Voting rate limit exceeded', 'direct RPC cannot bypass vote limits');
reset role;
select is((select count(*) from public.poll_votes where poll_id = 'f3000000-0000-0000-0000-000000000003'), 0::bigint, 'blocked vote does not mutate existing votes');
update public.request_limits set expires_at = clock_timestamp() - interval '1 second'
where key_hash = encode(extensions.digest('vote:f2000000-0000-0000-0000-000000000002', 'sha256'), 'hex');
set local role authenticated;
select lives_ok($$select public.cast_poll_vote('f3000000-0000-0000-0000-000000000003', 'f4000000-0000-0000-0000-000000000004')$$, 'voting resumes after quota expires');
reset role;
select * from finish();
rollback;
