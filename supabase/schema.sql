-- Ejecutar en Supabase > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.draws (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 70),
  created_at timestamptz not null default now()
);

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  draw_id uuid not null references public.draws(id) on delete cascade,
  name text not null,
  phone text not null,
  created_at timestamptz not null default now()
);

-- Esta tabla contiene las asignaciones y hashes de los enlaces. Nunca se expone al cliente.
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  draw_id uuid not null references public.draws(id) on delete cascade,
  participant_id uuid not null unique references public.participants(id) on delete cascade,
  recipient_participant_id uuid not null references public.participants(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  constraint no_self_assignment check (participant_id <> recipient_participant_id)
);

alter table public.draws enable row level security;
alter table public.participants enable row level security;
alter table public.assignments enable row level security;

-- El organizador puede ver y eliminar sus sorteos.
drop policy if exists "Owners can view own draws" on public.draws;
create policy "Owners can view own draws" on public.draws for select to authenticated using (owner_id = auth.uid());
drop policy if exists "Owners can delete own draws" on public.draws;
create policy "Owners can delete own draws" on public.draws for delete to authenticated using (owner_id = auth.uid());

-- El organizador puede ver nombres y teléfonos que él mismo cargó, pero no asignaciones.
drop policy if exists "Owners can view participants in own draws" on public.participants;
create policy "Owners can view participants in own draws" on public.participants for select to authenticated
using (exists (select 1 from public.draws d where d.id = draw_id and d.owner_id = auth.uid()));

-- No crear políticas para assignments. Solo las Edge Functions con service role pueden leer/escribir.
revoke all on public.assignments from anon, authenticated;
revoke insert, update on public.draws from anon, authenticated;
revoke insert, update, delete on public.participants from anon, authenticated;
grant select, delete on public.draws to authenticated;
grant select on public.participants to authenticated;
