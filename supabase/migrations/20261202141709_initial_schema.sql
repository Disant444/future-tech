-- ═══════════════════════════════════════════════════════════════════════
-- Future Tech · Esquema inicial
-- Tablas: profiles, clients, services, quotations, quotation_items,
--         invoices, invoice_items
-- Seguridad: Supabase Auth + Row Level Security (solo el administrador).
-- Esta migración NO inserta datos de ejemplo.
-- ═══════════════════════════════════════════════════════════════════════

-- Esquema privado para funciones internas. No está expuesto por la API REST.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ───────────────────────────────────────────────────────────────────────
-- 1. Funciones genéricas
-- ───────────────────────────────────────────────────────────────────────

-- Mantiene updated_at al día en cada UPDATE.
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ───────────────────────────────────────────────────────────────────────
-- 2. profiles  (1 a 1 con auth.users)
-- ───────────────────────────────────────────────────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  email       text not null,
  role        text not null default 'user' check (role in ('admin', 'user')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.profiles is 'Perfil de cada usuario de Supabase Auth. El rol solo se cambia desde el SQL Editor.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- ¿El usuario autenticado es administrador?
-- SECURITY DEFINER para poder leer profiles sin entrar en recursión con RLS.
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
  );
$$;

revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

-- Crea el perfil automáticamente cuando se registra un usuario en Auth.
-- Todos los usuarios nuevos nacen con rol 'user' (sin acceso a los datos).
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    nullif(new.raw_user_meta_data ->> 'full_name', '')
  );
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ───────────────────────────────────────────────────────────────────────
-- 3. clients
-- ───────────────────────────────────────────────────────────────────────
create table public.clients (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) > 0),
  company     text,
  email       text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone       text,
  address     text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on column public.clients.name is 'Nombre de la persona de contacto.';
comment on column public.clients.company is 'Empresa o razón social del cliente.';

create trigger clients_set_updated_at
  before update on public.clients
  for each row execute function private.set_updated_at();

-- ───────────────────────────────────────────────────────────────────────
-- 4. services
-- ───────────────────────────────────────────────────────────────────────
create table public.services (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) > 0),
  description text,
  category    text,
  unit        text not null default 'Proyecto',
  base_price  numeric(12, 2) not null default 0 check (base_price >= 0),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger services_set_updated_at
  before update on public.services
  for each row execute function private.set_updated_at();

-- ───────────────────────────────────────────────────────────────────────
-- 5. quotations + quotation_items
--    Un cliente → muchas cotizaciones. Una cotización → muchos servicios.
-- ───────────────────────────────────────────────────────────────────────
create sequence private.quotation_number_seq;

create table public.quotations (
  id                uuid primary key default gen_random_uuid(),
  client_id         uuid not null references public.clients (id) on delete restrict,
  quotation_number  text not null unique,
  date              date not null default current_date,
  expiration_date   date,
  tax_rate          numeric(5, 2) not null default 16 check (tax_rate >= 0 and tax_rate <= 100),
  subtotal          numeric(12, 2) not null default 0,
  tax               numeric(12, 2) not null default 0,
  total             numeric(12, 2) not null default 0,
  status            text not null default 'draft'
                    check (status in ('draft', 'sent', 'accepted', 'rejected', 'expired')),
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint quotations_expiration_after_date
    check (expiration_date is null or expiration_date >= date)
);

create index quotations_client_id_idx on public.quotations (client_id);
create index quotations_status_idx on public.quotations (status);

create table public.quotation_items (
  id            uuid primary key default gen_random_uuid(),
  quotation_id  uuid not null references public.quotations (id) on delete cascade,
  service_id    uuid references public.services (id) on delete set null,
  description   text not null check (length(trim(description)) > 0),
  quantity      numeric(12, 2) not null default 1 check (quantity > 0),
  unit_price    numeric(12, 2) not null default 0 check (unit_price >= 0),
  subtotal      numeric(12, 2) generated always as (round(quantity * unit_price, 2)) stored,
  created_at    timestamptz not null default now()
);

create index quotation_items_quotation_id_idx on public.quotation_items (quotation_id);
create index quotation_items_service_id_idx on public.quotation_items (service_id);

-- Asigna el folio COT-AAAA-0001 si no se envía uno.
create or replace function private.set_quotation_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.quotation_number is null or trim(new.quotation_number) = '' then
    new.quotation_number := 'COT-' || to_char(coalesce(new.date, current_date), 'YYYY') || '-'
      || lpad(nextval('private.quotation_number_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

-- Recalcula subtotal, IVA y total a partir de las líneas.
-- Así los importes nunca se desincronizan de sus conceptos.
create or replace function private.compute_quotation_totals()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select coalesce(sum(qi.subtotal), 0)
    into new.subtotal
    from public.quotation_items qi
   where qi.quotation_id = new.id;

  new.tax := round(new.subtotal * new.tax_rate / 100, 2);
  new.total := new.subtotal + new.tax;
  return new;
end;
$$;

create trigger quotations_set_number
  before insert on public.quotations
  for each row execute function private.set_quotation_number();

create trigger quotations_compute_totals
  before insert or update on public.quotations
  for each row execute function private.compute_quotation_totals();

create trigger quotations_set_updated_at
  before update on public.quotations
  for each row execute function private.set_updated_at();

-- Cuando cambian las líneas, "toca" la cotización para que recalcule.
create or replace function private.touch_quotation_from_items()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.quotations set updated_at = now() where id = old.quotation_id;
  end if;
  if tg_op in ('INSERT', 'UPDATE') and (tg_op = 'INSERT' or new.quotation_id is distinct from old.quotation_id) then
    update public.quotations set updated_at = now() where id = new.quotation_id;
  end if;
  return null;
end;
$$;

create trigger quotation_items_touch_parent
  after insert or update or delete on public.quotation_items
  for each row execute function private.touch_quotation_from_items();

-- ───────────────────────────────────────────────────────────────────────
-- 6. invoices + invoice_items
--    Una cotización aceptada → (como máximo) una factura.
--    Una factura → muchos conceptos.
-- ───────────────────────────────────────────────────────────────────────
create sequence private.invoice_number_seq;

create table public.invoices (
  id              uuid primary key default gen_random_uuid(),
  quotation_id    uuid unique references public.quotations (id) on delete restrict,
  client_id       uuid not null references public.clients (id) on delete restrict,
  invoice_number  text not null unique,
  issue_date      date not null default current_date,
  due_date        date not null default (current_date + 30),
  tax_rate        numeric(5, 2) not null default 16 check (tax_rate >= 0 and tax_rate <= 100),
  subtotal        numeric(12, 2) not null default 0,
  tax             numeric(12, 2) not null default 0,
  total           numeric(12, 2) not null default 0,
  status          text not null default 'pending'
                  check (status in ('pending', 'paid', 'overdue', 'cancelled')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint invoices_due_after_issue check (due_date >= issue_date)
);

comment on column public.invoices.client_id is 'Cliente facturado. Si hay quotation_id debe coincidir con el de la cotización.';

create index invoices_client_id_idx on public.invoices (client_id);
create index invoices_status_idx on public.invoices (status);

create table public.invoice_items (
  id           uuid primary key default gen_random_uuid(),
  invoice_id   uuid not null references public.invoices (id) on delete cascade,
  description  text not null check (length(trim(description)) > 0),
  quantity     numeric(12, 2) not null default 1 check (quantity > 0),
  unit_price   numeric(12, 2) not null default 0 check (unit_price >= 0),
  subtotal     numeric(12, 2) generated always as (round(quantity * unit_price, 2)) stored,
  created_at   timestamptz not null default now()
);

create index invoice_items_invoice_id_idx on public.invoice_items (invoice_id);

create or replace function private.set_invoice_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.invoice_number is null or trim(new.invoice_number) = '' then
    new.invoice_number := 'FAC-' || to_char(coalesce(new.issue_date, current_date), 'YYYY') || '-'
      || lpad(nextval('private.invoice_number_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

-- Reglas de negocio: solo cotizaciones aceptadas generan factura,
-- y el cliente de la factura es el de la cotización.
create or replace function private.validate_invoice_quotation()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status    text;
  v_client_id uuid;
begin
  if new.quotation_id is null then
    return new;
  end if;

  select q.status, q.client_id
    into v_status, v_client_id
    from public.quotations q
   where q.id = new.quotation_id;

  if not found then
    raise exception 'La cotización % no existe', new.quotation_id;
  end if;

  if tg_op = 'INSERT' or new.quotation_id is distinct from old.quotation_id then
    if v_status <> 'accepted' then
      raise exception 'Solo una cotización aceptada puede generar una factura (estado actual: %)', v_status
        using errcode = 'check_violation';
    end if;
  end if;

  if new.client_id is null then
    new.client_id := v_client_id;
  elsif new.client_id <> v_client_id then
    raise exception 'El cliente de la factura no coincide con el de la cotización'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create or replace function private.compute_invoice_totals()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select coalesce(sum(ii.subtotal), 0)
    into new.subtotal
    from public.invoice_items ii
   where ii.invoice_id = new.id;

  new.tax := round(new.subtotal * new.tax_rate / 100, 2);
  new.total := new.subtotal + new.tax;
  return new;
end;
$$;

create trigger invoices_set_number
  before insert on public.invoices
  for each row execute function private.set_invoice_number();

create trigger invoices_validate_quotation
  before insert or update on public.invoices
  for each row execute function private.validate_invoice_quotation();

create trigger invoices_compute_totals
  before insert or update on public.invoices
  for each row execute function private.compute_invoice_totals();

create trigger invoices_set_updated_at
  before update on public.invoices
  for each row execute function private.set_updated_at();

create or replace function private.touch_invoice_from_items()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.invoices set updated_at = now() where id = old.invoice_id;
  end if;
  if tg_op in ('INSERT', 'UPDATE') and (tg_op = 'INSERT' or new.invoice_id is distinct from old.invoice_id) then
    update public.invoices set updated_at = now() where id = new.invoice_id;
  end if;
  return null;
end;
$$;

create trigger invoice_items_touch_parent
  after insert or update or delete on public.invoice_items
  for each row execute function private.touch_invoice_from_items();

-- Las funciones de triggers no se llaman directamente desde la API.
revoke all on function private.set_updated_at() from public, anon, authenticated;
revoke all on function private.set_quotation_number() from public, anon, authenticated;
revoke all on function private.set_invoice_number() from public, anon, authenticated;
revoke all on function private.compute_quotation_totals() from public, anon, authenticated;
revoke all on function private.compute_invoice_totals() from public, anon, authenticated;
revoke all on function private.touch_quotation_from_items() from public, anon, authenticated;
revoke all on function private.touch_invoice_from_items() from public, anon, authenticated;
revoke all on function private.validate_invoice_quotation() from public, anon, authenticated;

-- ───────────────────────────────────────────────────────────────────────
-- 7. Acción de negocio: convertir una cotización aceptada en factura
--    SECURITY INVOKER: se ejecuta con los permisos del usuario, así que
--    RLS se aplica igual que en cualquier consulta.
--    Uso desde React: supabase.rpc('create_invoice_from_quotation', { p_quotation_id })
-- ───────────────────────────────────────────────────────────────────────
create or replace function public.create_invoice_from_quotation(
  p_quotation_id uuid,
  p_due_date     date default null
)
returns public.invoices
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_quotation public.quotations;
  v_invoice   public.invoices;
begin
  select * into v_quotation from public.quotations where id = p_quotation_id;
  if not found then
    raise exception 'Cotización no encontrada';
  end if;

  insert into public.invoices (quotation_id, client_id, issue_date, due_date, tax_rate)
  values (
    v_quotation.id,
    v_quotation.client_id,
    current_date,
    coalesce(p_due_date, current_date + 30),
    v_quotation.tax_rate
  )
  returning * into v_invoice;

  insert into public.invoice_items (invoice_id, description, quantity, unit_price)
  select v_invoice.id, qi.description, qi.quantity, qi.unit_price
    from public.quotation_items qi
   where qi.quotation_id = v_quotation.id
   order by qi.created_at;

  select * into v_invoice from public.invoices where id = v_invoice.id;
  return v_invoice;
end;
$$;

revoke all on function public.create_invoice_from_quotation(uuid, date) from public, anon;
grant execute on function public.create_invoice_from_quotation(uuid, date) to authenticated;

-- ───────────────────────────────────────────────────────────────────────
-- 8. Privilegios de tabla
--    anon (visitantes sin sesión) no tiene ningún acceso.
--    authenticated puede operar, pero RLS decide QUÉ filas ve.
-- ───────────────────────────────────────────────────────────────────────
revoke all on table
  public.profiles, public.clients, public.services, public.quotations,
  public.quotation_items, public.invoices, public.invoice_items
from anon;

grant select, insert, update, delete on table
  public.clients, public.services, public.quotations,
  public.quotation_items, public.invoices, public.invoice_items
to authenticated;

-- En profiles el usuario solo puede leer y editar su nombre.
-- El rol NO se puede cambiar desde la aplicación.
revoke all on table public.profiles from authenticated;
grant select on table public.profiles to authenticated;
grant update (full_name) on table public.profiles to authenticated;

-- ───────────────────────────────────────────────────────────────────────
-- 9. Row Level Security
-- ───────────────────────────────────────────────────────────────────────
alter table public.profiles        enable row level security;
alter table public.clients         enable row level security;
alter table public.services        enable row level security;
alter table public.quotations      enable row level security;
alter table public.quotation_items enable row level security;
alter table public.invoices        enable row level security;
alter table public.invoice_items   enable row level security;

-- profiles: cada usuario ve su propio perfil; el administrador ve todos.
create policy "profiles: ver el propio perfil o todos si es admin"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));

create policy "profiles: editar el propio nombre"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Tablas de negocio: solo el administrador autenticado.
do $$
declare
  t text;
begin
  foreach t in array array['clients', 'services', 'quotations', 'quotation_items', 'invoices', 'invoice_items']
  loop
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select private.is_admin()))',
      t || ': admin puede leer', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select private.is_admin()))',
      t || ': admin puede crear', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))',
      t || ': admin puede editar', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select private.is_admin()))',
      t || ': admin puede eliminar', t);
  end loop;
end;
$$;
