-- Schritt 2: die echte Eintrags-Tabelle
-- In Supabase: SQL Editor -> leeres Feld -> alles hier einfügen -> "Run"

-- Die Test-Tabelle aus Schritt 1 wird nicht mehr gebraucht
drop table if exists public.test_eintraege;

create table if not exists public.eintraege (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  datum        date not null,
  uhrzeit      time,                       -- leer = ohne Uhrzeit
  text         text not null,
  kategorie    text not null default 'privat' check (kategorie in ('privat', 'verein', 'beruf')),
  erledigt     boolean not null default false,
  erledigt_am  timestamptz,
  wichtig      boolean not null default false,
  notiz        text not null default '',
  erstellt_am  timestamptz not null default now(),
  geaendert_am timestamptz not null default now()
);

create index if not exists eintraege_user_datum on public.eintraege (user_id, datum);

-- "geaendert_am" bei jeder Änderung automatisch setzen
create or replace function public.setze_geaendert_am()
returns trigger language plpgsql as $$
begin
  new.geaendert_am = now();
  return new;
end;
$$;

drop trigger if exists eintraege_geaendert on public.eintraege;
create trigger eintraege_geaendert before update on public.eintraege
  for each row execute function public.setze_geaendert_am();

-- Nur angemeldete Personen dürfen die Tabelle benutzen ...
grant select, insert, update, delete on public.eintraege to authenticated;

-- ... und jede sieht nur ihre eigenen Zeilen (Row Level Security)
alter table public.eintraege enable row level security;

create policy "eigene lesen" on public.eintraege
  for select to authenticated using (user_id = auth.uid());
create policy "eigene anlegen" on public.eintraege
  for insert to authenticated with check (user_id = auth.uid());
create policy "eigene aendern" on public.eintraege
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "eigene loeschen" on public.eintraege
  for delete to authenticated using (user_id = auth.uid());
