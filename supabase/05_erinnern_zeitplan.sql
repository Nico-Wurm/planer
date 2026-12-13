-- Schritt 7: Jede Minute bei Supabase nachsehen lassen, ob eine Erinnerung fällig ist.
-- ERST ausführen, wenn die Edge Function "erinnern" angelegt ist (siehe Anleitung im Chat).

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- Falls schon vorhanden: erst entfernen, damit nichts doppelt läuft
select cron.unschedule('erinnern') where exists (select 1 from cron.job where jobname = 'erinnern');

select cron.schedule(
  'erinnern',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://dtiystdndbqtamyozkbv.supabase.co/functions/v1/erinnern',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
