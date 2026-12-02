-- STUDYFLOW: ejecutar completo en Supabase > SQL Editor.
-- Cada usuario solo puede leer/escribir sus propios registros.
create table if not exists public.studyflow_records (
  user_id uuid not null references auth.users(id) on delete cascade,
  entity text not null check (entity in ('tasks','subjects','events','notes','profile')),
  local_id text not null check (length(local_id) between 1 and 100),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, entity, local_id)
);

alter table public.studyflow_records add column if not exists deleted boolean not null default false;
alter table public.studyflow_records enable row level security;
revoke all on public.studyflow_records from anon;
grant select, insert, update, delete on public.studyflow_records to authenticated;

drop policy if exists "Users read own STUDYFLOW records" on public.studyflow_records;
create policy "Users read own STUDYFLOW records" on public.studyflow_records
 for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users insert own STUDYFLOW records" on public.studyflow_records;
create policy "Users insert own STUDYFLOW records" on public.studyflow_records
 for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users update own STUDYFLOW records" on public.studyflow_records;
create policy "Users update own STUDYFLOW records" on public.studyflow_records
 for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users delete own STUDYFLOW records" on public.studyflow_records;
create policy "Users delete own STUDYFLOW records" on public.studyflow_records
 for delete to authenticated using (auth.uid() = user_id);
create index if not exists studyflow_records_user_entity_idx on public.studyflow_records(user_id, entity);


-- Habilitar cambios en tiempo real para STUDYFLOW (puede ejecutarse varias veces).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'studyflow_records'
     ) then
    alter publication supabase_realtime add table public.studyflow_records;
  end if;
end $$;
