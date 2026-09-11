-- ============================================================================
-- AhorroApp · Esquema inicial
-- Finanzas personales y en pareja · Supabase (PostgreSQL + Auth + RLS + Realtime)
-- ============================================================================
-- Convención: la tabla de usuarios de la aplicación se llama `profiles` y es
-- una relación 1:1 con `auth.users` (gestionada por Supabase Auth). Esto es la
-- práctica recomendada: nunca se modifica `auth.users` directamente. En el
-- brief figuraba como `users`; `profiles` cumple ese rol.
-- ============================================================================

-- Extensiones ----------------------------------------------------------------
create extension if not exists "pgcrypto";      -- gen_random_uuid()

-- ============================================================================
-- ENUMS
-- ============================================================================
create type public.transaction_type as enum ('expense', 'income');
create type public.currency_code    as enum ('ARS', 'USD', 'EUR');
create type public.member_role      as enum ('owner', 'member');
create type public.tx_source        as enum ('whatsapp', 'web', 'api');
create type public.budget_period    as enum ('weekly', 'monthly', 'yearly');

-- ============================================================================
-- TABLAS
-- ============================================================================

-- Hogar (unidad multitenant: modo personal = 1 miembro, modo pareja = 2+) -----
create table public.households (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  base_currency public.currency_code not null default 'ARS',
  created_at    timestamptz not null default now()
);

-- Perfil de usuario (1:1 con auth.users) -------------------------------------
create table public.profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  full_name      text,
  -- Teléfono en formato E.164 (ej. +5491122334455). Clave para enrutar el
  -- mensaje de WhatsApp entrante al usuario/hogar correcto.
  whatsapp_phone text unique,
  avatar_url     text,
  created_at     timestamptz not null default now()
);

-- Miembros del hogar (join N:M entre profiles y households) -------------------
create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id      uuid not null references public.profiles(id)   on delete cascade,
  role         public.member_role not null default 'member',
  joined_at    timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- Categorías (globales cuando household_id es NULL; o propias del hogar) ------
create table public.categories (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid references public.households(id) on delete cascade,
  name         text not null,
  type         public.transaction_type not null,
  icon         text,
  color        text,
  created_at   timestamptz not null default now()
);
-- Nombre único por hogar+tipo (y para las globales household_id IS NULL)
create unique index categories_unique_name
  on public.categories (coalesce(household_id, '00000000-0000-0000-0000-000000000000'), type, lower(name));

-- Transacciones (corazón de la app) ------------------------------------------
create table public.transactions (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id      uuid not null references public.profiles(id),          -- quién la registró/pagó
  type         public.transaction_type not null,
  amount       numeric(14,2) not null check (amount > 0),             -- monto en moneda original
  currency     public.currency_code not null,
  -- Monto convertido a la moneda base del hogar (se rellena al insertar).
  amount_base  numeric(14,2),
  fx_rate      numeric(18,8),                                         -- tasa usada currency->base
  category_id  uuid references public.categories(id) on delete set null,
  description  text,
  source       public.tx_source not null default 'web',
  raw_message  text,                                                  -- texto original de WhatsApp (auditoría)
  occurred_at  timestamptz not null default now(),
  created_at   timestamptz not null default now()
);
create index transactions_household_idx  on public.transactions (household_id, occurred_at desc);
create index transactions_user_idx       on public.transactions (user_id);
create index transactions_category_idx   on public.transactions (category_id);

-- Límites de presupuesto por categoría ---------------------------------------
create table public.budget_limits (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  category_id  uuid not null references public.categories(id) on delete cascade,
  amount_limit numeric(14,2) not null check (amount_limit > 0),
  currency     public.currency_code not null,
  period       public.budget_period not null default 'monthly',
  created_at   timestamptz not null default now(),
  unique (household_id, category_id, period)
);

-- Metas de ahorro ------------------------------------------------------------
create table public.savings_goals (
  id             uuid primary key default gen_random_uuid(),
  household_id   uuid not null references public.households(id) on delete cascade,
  name           text not null,
  target_amount  numeric(14,2) not null check (target_amount > 0),
  current_amount numeric(14,2) not null default 0 check (current_amount >= 0),
  currency       public.currency_code not null,
  due_date       date,
  created_at     timestamptz not null default now()
);

-- ============================================================================
-- FUNCIÓN HELPER (SECURITY DEFINER) para RLS sin recursión
-- ============================================================================
-- Al ser SECURITY DEFINER, la consulta a household_members se ejecuta con los
-- privilegios del owner y NO vuelve a disparar RLS -> evita recursión infinita
-- en las políticas de la propia tabla household_members.
create or replace function public.is_household_member(hid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.household_members
    where household_id = hid and user_id = auth.uid()
  );
$$;

-- ¿El usuario actual comparte algún hogar con `target`? (para ver el perfil
-- de la pareja en el Modo Pareja). SECURITY DEFINER => sin recursión de RLS.
create or replace function public.shares_household(target uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.household_members m1
    join public.household_members m2 on m1.household_id = m2.household_id
    where m1.user_id = auth.uid() and m2.user_id = target
  );
$$;

-- ============================================================================
-- TRIGGER: crear profile automáticamente al registrarse un usuario
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, whatsapp_phone)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.phone
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
alter table public.households        enable row level security;
alter table public.profiles          enable row level security;
alter table public.household_members enable row level security;
alter table public.categories        enable row level security;
alter table public.transactions      enable row level security;
alter table public.budget_limits     enable row level security;
alter table public.savings_goals     enable row level security;

-- profiles: cada quien ve/edita su propio perfil ------------------------------
-- Ver el perfil propio y el de quienes comparten un hogar (Modo Pareja).
create policy "profiles: ver propio y del hogar" on public.profiles
  for select using (id = auth.uid() or public.shares_household(id));
create policy "profiles: actualizar propio" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles: insertar propio" on public.profiles
  for insert with check (id = auth.uid());

-- households: solo miembros ---------------------------------------------------
create policy "households: ver si es miembro" on public.households
  for select using (public.is_household_member(id));
create policy "households: crear" on public.households
  for insert with check (true);  -- la app añade al creador como owner acto seguido
create policy "households: owner actualiza" on public.households
  for update using (
    exists (select 1 from public.household_members m
            where m.household_id = id and m.user_id = auth.uid() and m.role = 'owner')
  );

-- household_members: ver miembros de mis hogares ------------------------------
create policy "members: ver de mi hogar" on public.household_members
  for select using (public.is_household_member(household_id));
-- Un usuario puede unirse a sí mismo; un owner puede gestionar (simplificado)
create policy "members: insertar propio" on public.household_members
  for insert with check (user_id = auth.uid() or public.is_household_member(household_id));
create policy "members: salir del hogar" on public.household_members
  for delete using (user_id = auth.uid());

-- categories: globales visibles por todos; propias solo del hogar ------------
create policy "categories: ver" on public.categories
  for select using (household_id is null or public.is_household_member(household_id));
create policy "categories: gestionar" on public.categories
  for all using (household_id is not null and public.is_household_member(household_id))
  with check (household_id is not null and public.is_household_member(household_id));

-- transactions: núcleo del Modo Pareja ---------------------------------------
create policy "transactions: ver del hogar" on public.transactions
  for select using (public.is_household_member(household_id));
create policy "transactions: insertar en mi hogar" on public.transactions
  for insert with check (public.is_household_member(household_id));
create policy "transactions: actualizar del hogar" on public.transactions
  for update using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
create policy "transactions: borrar propias" on public.transactions
  for delete using (public.is_household_member(household_id) and user_id = auth.uid());

-- budget_limits --------------------------------------------------------------
create policy "budgets: ver del hogar" on public.budget_limits
  for select using (public.is_household_member(household_id));
create policy "budgets: gestionar del hogar" on public.budget_limits
  for all using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- savings_goals --------------------------------------------------------------
create policy "goals: ver del hogar" on public.savings_goals
  for select using (public.is_household_member(household_id));
create policy "goals: gestionar del hogar" on public.savings_goals
  for all using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- ============================================================================
-- REALTIME: publicar cambios de transactions (y presupuestos/metas)
-- ============================================================================
alter publication supabase_realtime add table public.transactions;
alter publication supabase_realtime add table public.budget_limits;
alter publication supabase_realtime add table public.savings_goals;

-- ============================================================================
-- SEED: categorías globales por defecto (household_id NULL)
-- ============================================================================
insert into public.categories (household_id, name, type, icon, color) values
  (null, 'Comida',         'expense', '🍔', '#ef4444'),
  (null, 'Supermercado',   'expense', '🛒', '#f97316'),
  (null, 'Transporte',     'expense', '🚗', '#eab308'),
  (null, 'Servicios',      'expense', '💡', '#84cc16'),
  (null, 'Alquiler',       'expense', '🏠', '#22c55e'),
  (null, 'Salud',          'expense', '💊', '#14b8a6'),
  (null, 'Ocio',           'expense', '🎉', '#3b82f6'),
  (null, 'Ropa',           'expense', '👕', '#8b5cf6'),
  (null, 'Educación',      'expense', '📚', '#ec4899'),
  (null, 'Otros gastos',   'expense', '📦', '#64748b'),
  (null, 'Sueldo',         'income',  '💼', '#22c55e'),
  (null, 'Freelance',      'income',  '💻', '#3b82f6'),
  (null, 'Inversiones',    'income',  '📈', '#8b5cf6'),
  (null, 'Otros ingresos', 'income',  '💰', '#64748b');
