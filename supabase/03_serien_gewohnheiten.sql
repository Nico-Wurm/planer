-- Schritt 3: Wiederholungen (Serien) und Gewohnheiten
-- In Supabase: SQL Editor -> leeres Feld -> alles hier einfügen -> "Run"
-- Bestehende Einträge bleiben unverändert.

-- ---------- Serien: eine Zeile pro wiederkehrendem Eintrag ----------
create table if not exists public.serien (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text         text not null,
  kategorie    text not null default 'privat' check (kategorie in ('privat', 'verein', 'beruf')),
  uhrzeit      time,
  wichtig      boolean not null default false,
  notiz        text not null default '',
  -- Regel, z. B. {"art":"wochentage","tage":[2,4]} oder {"art":"wochen","n":4}
  regel        jsonb not null,
  zaehlweise   text not null default 'fest' check (zaehlweise in ('fest', 'ab_erledigung')),
  start        date not null,
  erstellt_am  timestamptz not null default now(),
  geaendert_am timestamptz not null default now()
);

-- ---------- Gewohnheiten ----------
create table if not exists public.gewohnheiten (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name           text not null,
  ziel           int not null default 3 check (ziel between 1 and 7),
  rhythmus       text not null default 'selbst' check (rhythmus in ('selbst', 'werktags', 'alle_2_tage')),
  kategorie      text not null default 'privat' check (kategorie in ('privat', 'verein', 'beruf')),
  pausiert       boolean not null default false,
  fortgesetzt_am date,                      -- nach Pause: nichts davor wird rot
  geloescht      boolean not null default false, -- gelöscht, Verlauf bleibt
  erstellt_am    timestamptz not null default now(),
  geaendert_am   timestamptz not null default now()
);

-- ---------- Einträge bekommen Verweise auf Serie und Gewohnheit ----------
alter table public.eintraege
  add column if not exists serie_id      uuid references public.serien(id) on delete set null,
  add column if not exists serien_datum  date,     -- ursprünglich geplanter Tag in der Serie
  add column if not exists gewohnheit_id uuid references public.gewohnheiten(id) on delete set null,
  add column if not exists ausgelassen   boolean not null default false; -- "nur diesen löschen"

-- Jeder Serientermin höchstens einmal
create unique index if not exists eintraege_serientermin on public.eintraege (serie_id, serien_datum);
create index if not exists eintraege_gewohnheit on public.eintraege (gewohnheit_id, datum);

-- "geaendert_am" automatisch setzen (Funktion gibt es seit Schritt 2)
drop trigger if exists serien_geaendert on public.serien;
create trigger serien_geaendert before update on public.serien
  for each row execute function public.setze_geaendert_am();
drop trigger if exists gewohnheiten_geaendert on public.gewohnheiten;
create trigger gewohnheiten_geaendert before update on public.gewohnheiten
  for each row execute function public.setze_geaendert_am();

-- ---------- Zugriff: nur angemeldet, nur eigene Zeilen ----------
grant select, insert, update, delete on public.serien to authenticated;
grant select, insert, update, delete on public.gewohnheiten to authenticated;

alter table public.serien enable row level security;
alter table public.gewohnheiten enable row level security;

create policy "eigene lesen" on public.serien for select to authenticated using (user_id = auth.uid());
create policy "eigene anlegen" on public.serien for insert to authenticated with check (user_id = auth.uid());
create policy "eigene aendern" on public.serien for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "eigene loeschen" on public.serien for delete to authenticated using (user_id = auth.uid());

create policy "eigene lesen" on public.gewohnheiten for select to authenticated using (user_id = auth.uid());
create policy "eigene anlegen" on public.gewohnheiten for insert to authenticated with check (user_id = auth.uid());
create policy "eigene aendern" on public.gewohnheiten for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "eigene loeschen" on public.gewohnheiten for delete to authenticated using (user_id = auth.uid());
