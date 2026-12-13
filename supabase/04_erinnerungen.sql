-- Schritt 7: Benachrichtigungen (Push) 30 Minuten vor Terminen mit Uhrzeit.
-- Nico führt diese Datei im Supabase SQL-Editor aus.

-- 1. Geräte, die Nachrichten bekommen dürfen (ein iPhone = eine Zeile)
create table if not exists public.push_geraete (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  erstellt_am timestamptz not null default now(),
  unique (user_id, endpoint)
);

-- 2. Die anstehenden Erinnerungen (die App hält sie für die nächsten 14 Tage aktuell)
create table if not exists public.erinnerungen (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  schluessel text not null,            -- derselbe Termin behält seinen Schlüssel
  zeitpunkt timestamptz not null,      -- Termin
  melden_ab timestamptz not null,      -- Termin minus 30 Minuten
  uhrzeit text not null,               -- "14:30" für den Text der Nachricht
  text text not null,
  gesendet boolean not null default false,
  unique (user_id, schluessel)
);
create index if not exists erinnerungen_faellig on public.erinnerungen (melden_ab) where not gesendet;

-- Rechte und Row Level Security: jede Person sieht und ändert nur ihre eigenen Zeilen
alter table public.push_geraete enable row level security;
alter table public.erinnerungen enable row level security;

grant select, insert, update, delete on public.push_geraete to authenticated;
grant select, insert, update, delete on public.erinnerungen to authenticated;

-- Die Edge Function (Rolle service_role) muss die Tabellen auch lesen und ändern dürfen
grant select, insert, update, delete on public.push_geraete to service_role;
grant select, insert, update, delete on public.erinnerungen to service_role;

drop policy if exists "eigene Geräte" on public.push_geraete;
create policy "eigene Geräte" on public.push_geraete
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "eigene Erinnerungen" on public.erinnerungen;
create policy "eigene Erinnerungen" on public.erinnerungen
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
