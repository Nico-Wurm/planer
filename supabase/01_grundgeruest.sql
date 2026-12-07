-- Schritt 1: Test-Tabelle
-- In Supabase: SQL Editor -> "New query" -> alles hier einfügen -> "Run"
-- Wird in Schritt 2 durch die echte Eintrags-Tabelle ersetzt.

create table if not exists public.test_eintraege (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text        text not null,
  erstellt_am timestamptz not null default now()
);

-- Nur angemeldete Personen dürfen die Tabelle überhaupt benutzen
-- (neuere Supabase-Projekte geben das nicht mehr automatisch frei)
grant select, insert, update, delete on public.test_eintraege to authenticated;

-- Row Level Security: jede Zeile gehört einer Person,
-- nur diese darf sie sehen, anlegen, ändern und löschen.
alter table public.test_eintraege enable row level security;

create policy "eigene lesen" on public.test_eintraege
  for select to authenticated using (user_id = auth.uid());

create policy "eigene anlegen" on public.test_eintraege
  for insert to authenticated with check (user_id = auth.uid());

create policy "eigene aendern" on public.test_eintraege
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "eigene loeschen" on public.test_eintraege
  for delete to authenticated using (user_id = auth.uid());
