-- Cron runs in UTC. Indexed next_at stores each user's next local 19:00.
-- No HTTP request is made when the queue is empty.
select cron.schedule(
  'sol-daily-reminders',
  '* * * * *',
  $job$select sol_private.reminder_tick('https://ysknwyqhnbvfsrzqryry.supabase.co/functions/v1/sol-api/reminder-job');$job$
);
