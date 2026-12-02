-- ═══════════════════════════════════════════════════════════════════════
-- Future Tech · Módulos de negocio
-- · Configuración de la empresa (ITBIS 18 %, moneda, plazos)
-- · Estados definitivos de cotizaciones y facturas
-- · Prevención de registros duplicados
-- · Bloqueo de cotizaciones ya facturadas
-- · Guardado atómico de cotización + líneas (RPC save_quotation)
-- No inserta datos de ejemplo. La única fila que crea es la configuración
-- de la empresa, con valores por defecto editables desde la app.
-- ═══════════════════════════════════════════════════════════════════════

-- ───────────────────────────────────────────────────────────────────────
-- 1. Configuración de la empresa (una sola fila, id = 1)
-- ───────────────────────────────────────────────────────────────────────
create table public.company_settings (
  id                   smallint primary key default 1 check (id = 1),
  company_name         text not null default 'Future Tech' check (length(trim(company_name)) > 0),
  tax_id               text,
  email                text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone                text,
  address              text,
  website              text,
  currency             text not null default 'DOP' check (currency ~ '^[A-Z]{3}$'),
  tax_rate             numeric(5, 2) not null default 18 check (tax_rate >= 0 and tax_rate <= 100),
  payment_terms_days   integer not null default 30 check (payment_terms_days between 0 and 365),
  quote_validity_days  integer not null default 30 check (quote_validity_days between 1 and 365),
  updated_at           timestamptz not null default now()
);

comment on table public.company_settings is 'Datos fiscales y preferencias de facturación. Siempre una única fila (id = 1).';
comment on column public.company_settings.tax_id is 'RNC de la empresa.';
comment on column public.company_settings.tax_rate is 'ITBIS aplicado por defecto a nuevas cotizaciones (%).';

insert into public.company_settings (id) values (1) on conflict (id) do nothing;

create trigger company_settings_set_updated_at
  before update on public.company_settings
  for each row execute function private.set_updated_at();

revoke all on table public.company_settings from anon;
revoke all on table public.company_settings from authenticated;
grant select, update on table public.company_settings to authenticated;

alter table public.company_settings enable row level security;

create policy "company_settings: admin puede leer"
  on public.company_settings for select to authenticated
  using ((select private.is_admin()));

create policy "company_settings: admin puede editar"
  on public.company_settings for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- ITBIS por defecto tomado de la configuración (18 % si no existe).
create or replace function private.default_tax_rate()
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select tax_rate from public.company_settings where id = 1), 18);
$$;

revoke all on function private.default_tax_rate() from public, anon;
grant execute on function private.default_tax_rate() to authenticated;

alter table public.quotations alter column tax_rate set default private.default_tax_rate();
alter table public.invoices   alter column tax_rate set default private.default_tax_rate();

-- ───────────────────────────────────────────────────────────────────────
-- 2. Estados de cotizaciones: Pendiente, Enviada, Aceptada, Rechazada
-- ───────────────────────────────────────────────────────────────────────
alter table public.quotations drop constraint if exists quotations_status_check;

update public.quotations set status = 'pending'  where status = 'draft';
update public.quotations set status = 'rejected' where status = 'expired';

alter table public.quotations
  alter column status set default 'pending',
  add constraint quotations_status_check
    check (status in ('pending', 'sent', 'accepted', 'rejected'));

-- ───────────────────────────────────────────────────────────────────────
-- 3. Estados de facturas: Pendiente, Pagada (+ fecha de pago)
-- ───────────────────────────────────────────────────────────────────────
alter table public.invoices drop constraint if exists invoices_status_check;

update public.invoices set status = 'pending' where status in ('overdue', 'cancelled');

alter table public.invoices add column paid_at timestamptz;
update public.invoices set paid_at = updated_at where status = 'paid' and paid_at is null;

alter table public.invoices
  add constraint invoices_status_check check (status in ('pending', 'paid')),
  add constraint invoices_paid_at_matches_status check ((status = 'paid') = (paid_at is not null));

-- Registra (o limpia) la fecha de pago al cambiar el estado.
create or replace function private.set_invoice_paid_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'paid' and (tg_op = 'INSERT' or old.status is distinct from 'paid') then
    new.paid_at := coalesce(new.paid_at, now());
  elsif new.status <> 'paid' then
    new.paid_at := null;
  end if;
  return new;
end;
$$;

revoke all on function private.set_invoice_paid_at() from public, anon, authenticated;

create trigger invoices_set_paid_at
  before insert or update on public.invoices
  for each row execute function private.set_invoice_paid_at();

create index invoices_issue_date_idx on public.invoices (issue_date);

-- ───────────────────────────────────────────────────────────────────────
-- 4. Evitar registros duplicados (sin distinguir mayúsculas)
-- ───────────────────────────────────────────────────────────────────────
create unique index clients_email_unique
  on public.clients (lower(email)) where email is not null;

create unique index clients_name_company_unique
  on public.clients (lower(trim(name)), lower(trim(coalesce(company, ''))));

create unique index services_name_unique
  on public.services (lower(trim(name)));

-- ───────────────────────────────────────────────────────────────────────
-- 5. Una cotización facturada ya no se puede modificar
-- ───────────────────────────────────────────────────────────────────────
create or replace function private.raise_if_quotation_invoiced(p_quotation_id uuid)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if exists (select 1 from public.invoices i where i.quotation_id = p_quotation_id) then
    raise exception 'Esta cotización ya fue facturada y no se puede modificar'
      using errcode = 'check_violation', hint = 'quotation_invoiced';
  end if;
end;
$$;

create or replace function private.lock_invoiced_quotation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform private.raise_if_quotation_invoiced(old.id);
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create or replace function private.lock_invoiced_quotation_items()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform private.raise_if_quotation_invoiced(old.quotation_id);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform private.raise_if_quotation_invoiced(new.quotation_id);
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke all on function private.raise_if_quotation_invoiced(uuid) from public, anon;
grant execute on function private.raise_if_quotation_invoiced(uuid) to authenticated;
revoke all on function private.lock_invoiced_quotation() from public, anon, authenticated;
revoke all on function private.lock_invoiced_quotation_items() from public, anon, authenticated;

create trigger quotations_lock_if_invoiced
  before update or delete on public.quotations
  for each row execute function private.lock_invoiced_quotation();

create trigger quotation_items_lock_if_invoiced
  before insert or update or delete on public.quotation_items
  for each row execute function private.lock_invoiced_quotation_items();

-- Las líneas guardan el orden en que se agregaron (clock_timestamp avanza fila a fila).
alter table public.quotation_items alter column created_at set default clock_timestamp();
alter table public.invoice_items   alter column created_at set default clock_timestamp();

-- ───────────────────────────────────────────────────────────────────────
-- 6. Guardar cotización + líneas en una sola transacción
--    supabase.rpc('save_quotation', { p_quotation: {...}, p_items: [...] })
--    SECURITY INVOKER: RLS se aplica igual que en cualquier consulta.
-- ───────────────────────────────────────────────────────────────────────
create or replace function public.save_quotation(p_quotation jsonb, p_items jsonb)
returns public.quotations
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id        uuid := nullif(p_quotation ->> 'id', '')::uuid;
  v_quotation public.quotations;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Agrega al menos un servicio a la cotización'
      using errcode = 'check_violation', hint = 'quotation_without_items';
  end if;

  if v_id is null then
    insert into public.quotations (client_id, date, expiration_date, status, notes)
    values (
      (p_quotation ->> 'client_id')::uuid,
      coalesce((p_quotation ->> 'date')::date, current_date),
      nullif(p_quotation ->> 'expiration_date', '')::date,
      coalesce(nullif(p_quotation ->> 'status', ''), 'pending'),
      nullif(trim(p_quotation ->> 'notes'), '')
    )
    returning * into v_quotation;
  else
    update public.quotations
       set client_id       = (p_quotation ->> 'client_id')::uuid,
           date            = coalesce((p_quotation ->> 'date')::date, date),
           expiration_date = nullif(p_quotation ->> 'expiration_date', '')::date,
           status          = coalesce(nullif(p_quotation ->> 'status', ''), status),
           notes           = nullif(trim(p_quotation ->> 'notes'), '')
     where id = v_id
    returning * into v_quotation;

    if not found then
      raise exception 'Cotización no encontrada';
    end if;

    delete from public.quotation_items where quotation_id = v_id;
  end if;

  insert into public.quotation_items (quotation_id, service_id, description, quantity, unit_price)
  select v_quotation.id,
         nullif(item ->> 'service_id', '')::uuid,
         trim(item ->> 'description'),
         (item ->> 'quantity')::numeric,
         (item ->> 'unit_price')::numeric
    from jsonb_array_elements(p_items) with ordinality as t(item, position)
   order by position;

  select * into v_quotation from public.quotations where id = v_quotation.id;
  return v_quotation;
end;
$$;

revoke all on function public.save_quotation(jsonb, jsonb) from public, anon;
grant execute on function public.save_quotation(jsonb, jsonb) to authenticated;

-- La factura generada usa el plazo de pago de la configuración.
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
  v_terms     integer;
begin
  select * into v_quotation from public.quotations where id = p_quotation_id;
  if not found then
    raise exception 'Cotización no encontrada';
  end if;

  if exists (select 1 from public.invoices where quotation_id = p_quotation_id) then
    raise exception 'Esta cotización ya tiene una factura'
      using errcode = 'unique_violation', hint = 'quotation_already_invoiced';
  end if;

  select payment_terms_days into v_terms from public.company_settings where id = 1;

  insert into public.invoices (quotation_id, client_id, issue_date, due_date, tax_rate)
  values (
    v_quotation.id,
    v_quotation.client_id,
    current_date,
    coalesce(p_due_date, current_date + coalesce(v_terms, 30)),
    v_quotation.tax_rate
  )
  returning * into v_invoice;

  insert into public.invoice_items (invoice_id, description, quantity, unit_price)
  select v_invoice.id, qi.description, qi.quantity, qi.unit_price
    from public.quotation_items qi
   where qi.quotation_id = v_quotation.id
   order by qi.created_at, qi.id;

  select * into v_invoice from public.invoices where id = v_invoice.id;
  return v_invoice;
end;
$$;

revoke all on function public.create_invoice_from_quotation(uuid, date) from public, anon;
grant execute on function public.create_invoice_from_quotation(uuid, date) to authenticated;
