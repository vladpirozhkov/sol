-- Only counters for feature usage from this release onward. No identity joins,
-- user content, individual events, timestamps, profile keys or Telegram IDs.
create table sol_private.usage_people (
  subject text primary key check (subject ~ '^[0-9a-f]{64}$'),
  code text not null unique check (code ~ '^[0-9A-F]{8}$'),
  first_day date not null
);
create table sol_private.usage_daily (
  subject text references sol_private.usage_people on delete cascade,
  day date not null,
  counts jsonb not null check (jsonb_typeof(counts)='object'),
  batches integer not null default 1,
  primary key(subject,day)
);
create index sol_usage_days on sol_private.usage_daily(day);
-- Batch UUIDs are for retry protection only. They are never tied to a subject.
create table sol_private.usage_batches (batch uuid primary key, day date not null);
create index sol_usage_retry_expiry on sol_private.usage_batches(day);
alter table sol_private.usage_people enable row level security;
alter table sol_private.usage_daily enable row level security;
alter table sol_private.usage_batches enable row level security;
revoke all on sol_private.usage_people,sol_private.usage_daily,sol_private.usage_batches
 from public,anon,authenticated,service_role;

create function public.sol_usage_v1(p_subject text,p_batch uuid,p_counts jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  today date:=(now() at time zone 'Asia/Yekaterinburg')::date;
  accepted boolean;
begin
  if p_subject is null or p_subject !~ '^[0-9a-f]{64}$' or p_batch is null
    or jsonb_typeof(p_counts) is distinct from 'object' or p_counts='{}'::jsonb then return false; end if;
  if exists(select from jsonb_each(p_counts) e where e.key not in (
       'launch','session','course','lesson_start','lesson_finish','loop_start','loop_card',
       'dictionary','add_word','phrase_start','phrase_finish','hint','quiz_start','quiz_finish',
       'placement_start','placement_finish','word_open','word_save','audio','examples','awards')
     or jsonb_typeof(e.value)<>'number' or e.value::text !~ '^([1-9][0-9]?|100)$') then return false; end if;

  insert into sol_private.usage_batches values(p_batch,today) on conflict do nothing;
  if not found then return false; end if;
  -- Concurrent first launches use the same record. Retry a random display-code collision.
  loop
    exit when exists(select from sol_private.usage_people where subject=p_subject);
    insert into sol_private.usage_people(subject,code,first_day)
      values(p_subject,upper(left(gen_random_uuid()::text,8)),today) on conflict do nothing;
    exit when found;
  end loop;
  insert into sol_private.usage_daily as d(subject,day,counts) values(p_subject,today,p_counts)
    on conflict(subject,day) do update set batches=d.batches+1,counts=(
      select jsonb_object_agg(k,n) from (
        select key as k,sum(value::integer) as n from (
          select * from jsonb_each_text(d.counts)
          union all select * from jsonb_each_text(excluded.counts)
        ) c group by key
      ) merged
    ) where d.batches<3000;
  accepted:=found;
  if not accepted then delete from sol_private.usage_batches where batch=p_batch; end if;
  return accepted;
end
$$;

-- Internal report only. The entire profile table contributes one count.
-- All per-code metrics come exclusively from the daily usage counters.
create function sol_private.usage_report(p_days integer,p_page integer,p_today date)
returns jsonb language sql stable security invoker set search_path='' as $$
 with month_days as materialized (
    select subject,day,counts from sol_private.usage_daily where day between p_today-29 and p_today
 ), selected as materialized (
    select * from month_days where day>p_today-p_days
 ), people as (
    select u.subject,u.code,u.first_day,count(*) as active_days
    from selected s join sol_private.usage_people u using(subject)
    group by u.subject
 ), page as (
    select * from people order by code limit 5 offset ((p_page-1)*5)
 ), totals as (
    select e.key,sum(e.value::int) as n from selected s cross join lateral jsonb_each_text(s.counts) e
    group by e.key
 ), items as (
    select p.code,p.active_days,(
      select jsonb_object_agg(k,n) from (
        select e.key as k,sum(e.value::int) as n from selected s
          cross join lateral jsonb_each_text(s.counts) e
          where s.subject=p.subject group by e.key
      ) t
    ) as counts from page p
 )
 select jsonb_build_object(
   'registered',(select count(*) from sol_private.profiles),
   'days',p_days,'page',p_page,
   'active',(select count(*) from people),
   'today',count(distinct subject) filter(where day=p_today),
   'week',count(distinct subject) filter(where day>p_today-7),
   'month',count(distinct subject),
   'newUsers',(select count(*) from people where first_day>p_today-p_days),
   'totals',coalesce((select jsonb_object_agg(key,n) from totals),'{}'::jsonb),
   'rows',coalesce((select jsonb_agg(jsonb_build_object('code',code,'activeDays',active_days,
       'counts',counts) order by code) from items),'[]'::jsonb)
 ) from month_days
$$;

create function public.sol_stats_v1(p_key text,p_days integer,p_page integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if p_days is null or p_days not in (1,7,30) or p_page is null or p_page not between 1 and 999999
    or not exists(select from sol_private.preview_owner where singleton and profile_key=p_key)
  then return null; end if;
  return sol_private.usage_report(p_days,p_page,(now() at time zone 'Asia/Yekaterinburg')::date);
end
$$;

create function sol_private.clean_usage()
returns void language plpgsql security invoker set search_path='' as $$
declare
  today date:=(now() at time zone 'Asia/Yekaterinburg')::date;
begin
  delete from sol_private.usage_batches where day<today-1;
  delete from sol_private.usage_daily where day<today-89;
  delete from sol_private.usage_people u where first_day<today-89
    and not exists(select from sol_private.usage_daily d where d.subject=u.subject);
  update sol_private.usage_people set first_day=today-89 where first_day<today-89;
end
$$;
revoke all on function public.sol_usage_v1(text,uuid,jsonb),public.sol_stats_v1(text,integer,integer),
 sol_private.usage_report(integer,integer,date),sol_private.clean_usage() from public,anon,authenticated,service_role;
grant execute on function public.sol_usage_v1(text,uuid,jsonb),public.sol_stats_v1(text,integer,integer) to service_role;
-- 00:05 in Perm. No outgoing requests or separate workers.
select cron.schedule('sol-usage-retention','5 19 * * *','select sol_private.clean_usage();');
notify pgrst,'reload schema';
