// Prueba las migraciones en un Postgres local (PGlite) que simula Supabase:
// esquema auth, roles anon/authenticated y privilegios por defecto.
// Uso: npm run db:test   (no se conecta a tu proyecto real)
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const dir = join(import.meta.dirname, '..', 'supabase', 'migrations')
const migrations = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
const db = new PGlite()

const ADMIN = '11111111-1111-1111-1111-111111111111'
const USER = '22222222-2222-2222-2222-222222222222'

let pass = 0
let fail = 0
const ok = (name) => { pass++; console.log('  ✔', name) }
const bad = (name, detail) => { fail++; console.log('  ✘', name, '→', detail) }

async function expectOk(name, fn) {
  try { const r = await fn(); ok(name); return r } catch (e) { bad(name, e.message) }
}
async function expectError(name, fn, match) {
  try { await fn(); bad(name, 'no lanzó error') } catch (e) {
    if (!match || e.message.match(match)) ok(`${name} (${e.message.split('\n')[0]})`)
    else bad(name, e.message)
  }
}

// ── Entorno tipo Supabase ──
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated, service_role;
  -- Supabase concede por defecto todos los privilegios de tablas nuevas a anon/authenticated
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`)

console.log('\n1. Migración')
for (const file of migrations) {
  const done = await expectOk(`aplica ${file}`, () => db.exec(readFileSync(join(dir, file), 'utf8')))
  if (!done) process.exit(1)
}

const tables = (await db.query(`select table_name from information_schema.tables where table_schema='public' order by 1`)).rows.map((r) => r.table_name)
console.log('   tablas:', tables.join(', '))
for (const t of ['profiles', 'clients', 'services', 'quotations', 'quotation_items', 'invoices', 'invoice_items'])
  tables.includes(t) ? ok(`existe ${t}`) : bad(`existe ${t}`, 'falta')

const rls = (await db.query(`select relname, relrowsecurity from pg_class where relnamespace='public'::regnamespace and relkind='r'`)).rows
rls.every((r) => r.relrowsecurity) ? ok('RLS activado en todas las tablas') : bad('RLS', JSON.stringify(rls))

const fks = (await db.query(`
  select tc.table_name, kcu.column_name, ccu.table_name as ref
  from information_schema.table_constraints tc
  join information_schema.key_column_usage kcu on kcu.constraint_name = tc.constraint_name
  join information_schema.constraint_column_usage ccu on ccu.constraint_name = tc.constraint_name
  where tc.constraint_type='FOREIGN KEY' and tc.table_schema='public' order by 1,2`)).rows
console.log('   relaciones:', fks.map((f) => `${f.table_name}.${f.column_name}→${f.ref}`).join(', '))

console.log('\n2. Auth y perfiles')
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values
  ('${ADMIN}', 'admin@futuretech.test', '{"full_name":"Admin"}'),
  ('${USER}', 'otro@futuretech.test', '{}')`)
const profs = (await db.query(`select email, role from public.profiles order by email`)).rows
profs.length === 2 && profs.every((p) => p.role === 'user') ? ok('el trigger crea perfiles con rol user') : bad('perfiles', JSON.stringify(profs))
await db.exec(`update public.profiles set role = 'admin' where id = '${ADMIN}'`) // como lo harás en el SQL Editor

const as = async (role, sub, sql) => {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${sub ?? ''}', false); set role ${role};`)
  try { return (await db.query(sql)).rows } finally { await db.exec('reset role') }
}

console.log('\n3. Visitante sin sesión (anon)')
await expectError('anon no puede leer clients', () => as('anon', null, 'select * from public.clients'), /permission denied/)
await expectError('anon no puede leer profiles', () => as('anon', null, 'select * from public.profiles'), /permission denied/)
await expectError('anon no puede ejecutar create_invoice_from_quotation', () => as('anon', null, `select public.create_invoice_from_quotation(gen_random_uuid())`), /permission denied/)

console.log('\n4. Usuario autenticado que NO es admin')
await expectError('no puede crear clientes', () => as('authenticated', USER, `insert into public.clients (name) values ('X')`), /row-level security/)
const own = await as('authenticated', USER, 'select email from public.profiles')
own.length === 1 && own[0].email === 'otro@futuretech.test' ? ok('solo ve su propio perfil') : bad('perfil propio', JSON.stringify(own))
await expectError('no puede ascenderse a admin', () => as('authenticated', USER, `update public.profiles set role='admin' where id='${USER}'`), /permission denied/)

console.log('\n5. Administrador')
const [client] = await expectOk('crea un cliente', () => as('authenticated', ADMIN, `insert into public.clients (name, company, email) values ('Laura', 'Andrómeda', 'laura@a.mx') returning id`)) ?? [{}]
const [client2] = await as('authenticated', ADMIN, `insert into public.clients (name) values ('Otro') returning id`)
const [service] = await as('authenticated', ADMIN, `insert into public.services (name, base_price) values ('Web', 1000) returning id`)
const [quote] = await expectOk('crea una cotización (folio automático)', () => as('authenticated', ADMIN, `insert into public.quotations (client_id) values ('${client.id}') returning id, quotation_number`)) ?? [{}]
console.log('   folio:', quote.quotation_number)
await as('authenticated', ADMIN, `insert into public.quotation_items (quotation_id, service_id, description, quantity, unit_price) values
  ('${quote.id}', '${service.id}', 'Web', 2, 1000), ('${quote.id}', null, 'Hosting', 3, 50.5)`)
const [totals] = await as('authenticated', ADMIN, `select subtotal, tax, total from public.quotations where id='${quote.id}'`)
Number(totals.subtotal) === 2151.5 && Number(totals.tax) === 387.27 && Number(totals.total) === 2538.77
  ? ok(`totales calculados: ${totals.subtotal} + ${totals.tax} = ${totals.total}`)
  : bad('totales', JSON.stringify(totals))
await as('authenticated', ADMIN, `delete from public.quotation_items where quotation_id='${quote.id}' and description='Hosting'`)
const [t2] = await as('authenticated', ADMIN, `select total from public.quotations where id='${quote.id}'`)
Number(t2.total) === 2360 ? ok('los totales se recalculan al borrar una línea') : bad('recalculo', t2.total)

await expectError('no factura una cotización en borrador', () => as('authenticated', ADMIN, `select * from public.create_invoice_from_quotation('${quote.id}')`), /aceptada/)
await as('authenticated', ADMIN, `update public.quotations set status='accepted' where id='${quote.id}'`)
const [inv] = await expectOk('convierte la cotización aceptada en factura', () => as('authenticated', ADMIN, `select * from public.create_invoice_from_quotation('${quote.id}')`)) ?? [{}]
Number(inv.total) === 2360 && inv.client_id === client.id ? ok(`factura ${inv.invoice_number} con total ${inv.total}`) : bad('factura', JSON.stringify(inv))
const items = await as('authenticated', ADMIN, `select count(*)::int n from public.invoice_items where invoice_id='${inv.id}'`)
items[0].n === 1 ? ok('copia los conceptos a invoice_items') : bad('conceptos', items[0].n)
await expectError('no permite dos facturas de la misma cotización', () => as('authenticated', ADMIN, `select * from public.create_invoice_from_quotation('${quote.id}')`), /duplicate key|ya tiene una factura/)
await expectError('rechaza factura con cliente distinto al de la cotización', () => as('authenticated', ADMIN, `insert into public.invoices (quotation_id, client_id) values ('${quote.id}', '${client2.id}')`), /no coincide|duplicate/)
await expectOk('crea factura directa sin cotización', () => as('authenticated', ADMIN, `insert into public.invoices (client_id) values ('${client2.id}') returning invoice_number`))
await expectError('no borra un cliente con cotizaciones', () => as('authenticated', ADMIN, `delete from public.clients where id='${client.id}'`), /foreign key/)
await expectError('valida vencimiento >= emisión', () => as('authenticated', ADMIN, `insert into public.invoices (client_id, issue_date, due_date) values ('${client2.id}', '2026-12-10', '2026-12-01')`), /invoices_due_after_issue/)
await expectError('el admin tampoco cambia roles desde la app', () => as('authenticated', ADMIN, `update public.profiles set role='user' where id='${ADMIN}'`), /permission denied/)
await expectOk('el admin edita su nombre', () => as('authenticated', ADMIN, `update public.profiles set full_name='Daniela' where id='${ADMIN}'`))

console.log('\n6. Módulos de negocio (segunda migración)')
const [settings] = await as('authenticated', ADMIN, 'select tax_rate, currency from public.company_settings')
Number(settings.tax_rate) === 18 && settings.currency === 'DOP' ? ok('configuración por defecto: ITBIS 18 %, DOP') : bad('settings', JSON.stringify(settings))
const noSettings = await as('authenticated', USER, 'select * from public.company_settings')
noSettings.length === 0 ? ok('un no-admin no ve la configuración') : bad('settings rls', noSettings.length)
await expectError('anon no lee la configuración', () => as('anon', null, 'select * from public.company_settings'), /permission denied/)

await expectError('rechaza cliente duplicado (mismo correo, otra capitalización)', () => as('authenticated', ADMIN, `insert into public.clients (name, email) values ('Otra', 'LAURA@a.mx')`), /clients_email_unique/)
await expectError('rechaza cliente duplicado (mismo nombre y empresa)', () => as('authenticated', ADMIN, `insert into public.clients (name, company) values (' laura ', 'ANDRÓMEDA')`), /clients_name_company_unique/)
await expectError('rechaza servicio duplicado', () => as('authenticated', ADMIN, `insert into public.services (name) values ('web')`), /services_name_unique/)
await expectError('rechaza estado de cotización inválido', () => as('authenticated', ADMIN, `insert into public.quotations (client_id, status) values ('${client.id}', 'draft')`), /quotations_status_check/)

const lines = JSON.stringify([
  { service_id: service.id, description: 'Desarrollo web', quantity: 1, unit_price: 1000 },
  { service_id: null, description: 'Chatbot con IA', quantity: 2, unit_price: 250 },
])
const [saved] = (await expectOk('save_quotation crea cabecera + líneas en una transacción', () =>
  as('authenticated', ADMIN, `select * from public.save_quotation('{"client_id":"${client2.id}","status":"pending","notes":"  "}'::jsonb, '${lines}'::jsonb)`))) ?? [{}]
Number(saved.subtotal) === 1500 && Number(saved.tax) === 270 && Number(saved.total) === 1770 && saved.status === 'pending' && saved.notes === null
  ? ok(`totales con ITBIS 18 %: ${saved.subtotal} + ${saved.tax} = ${saved.total}`)
  : bad('save totals', JSON.stringify(saved))
await expectError('save_quotation sin líneas se rechaza', () => as('authenticated', ADMIN, `select public.save_quotation('{"client_id":"${client2.id}"}'::jsonb, '[]'::jsonb)`), /al menos un servicio/)
await expectError('save_quotation con cantidad 0 se rechaza', () => as('authenticated', ADMIN, `select public.save_quotation('{"client_id":"${client2.id}"}'::jsonb, '[{"description":"X","quantity":0,"unit_price":1}]'::jsonb)`), /quantity_check/)
const [{ n: qcount }] = await as('authenticated', ADMIN, `select count(*)::int n from public.quotations where client_id='${client2.id}'`)
qcount === 1 ? ok('el intento fallido no dejó una cotización a medias') : bad('atomicidad', qcount)

const one = JSON.stringify([{ service_id: service.id, description: 'Web v2', quantity: 3, unit_price: 100 }])
const [edited] = await as('authenticated', ADMIN, `select * from public.save_quotation('{"id":"${saved.id}","client_id":"${client2.id}","status":"accepted"}'::jsonb, '${one}'::jsonb)`)
Number(edited.total) === 354 && edited.quotation_number === saved.quotation_number
  ? ok('save_quotation edita y reemplaza líneas conservando el folio')
  : bad('edit', JSON.stringify(edited))

const [inv2] = await as('authenticated', ADMIN, `select * from public.create_invoice_from_quotation('${saved.id}')`)
Number(inv2.total) === 354 && Number(inv2.tax_rate) === 18 && inv2.status === 'pending' && inv2.paid_at === null
  ? ok(`factura ${inv2.invoice_number} pendiente con ITBIS 18 %`)
  : bad('inv2', JSON.stringify(inv2))
await expectError('una cotización facturada no se puede editar', () => as('authenticated', ADMIN, `select public.save_quotation('{"id":"${saved.id}","client_id":"${client2.id}"}'::jsonb, '${one}'::jsonb)`), /ya fue facturada/)
await expectError('una cotización facturada no cambia de estado', () => as('authenticated', ADMIN, `update public.quotations set status='rejected' where id='${saved.id}'`), /ya fue facturada/)
await expectError('una cotización facturada no se elimina', () => as('authenticated', ADMIN, `delete from public.quotations where id='${saved.id}'`), /ya fue facturada/)
await expectError('no se agregan líneas a una cotización facturada', () => as('authenticated', ADMIN, `insert into public.quotation_items (quotation_id, description) values ('${saved.id}', 'x')`), /ya fue facturada/)
await expectError('segunda factura de la misma cotización', () => as('authenticated', ADMIN, `select public.create_invoice_from_quotation('${saved.id}')`), /ya tiene una factura/)
const [paid] = await as('authenticated', ADMIN, `update public.invoices set status='paid' where id='${inv2.id}' returning status, paid_at`)
paid.status === 'paid' && paid.paid_at ? ok('marcar como pagada registra la fecha de pago') : bad('paid', JSON.stringify(paid))
await expectError('rechaza estado de factura inválido', () => as('authenticated', ADMIN, `update public.invoices set status='overdue' where id='${inv2.id}'`), /invoices_status_check/)
await expectOk('se puede eliminar una cotización no facturada', () => as('authenticated', ADMIN, `delete from public.quotations where status = 'pending' and client_id='${client2.id}' and id <> '${saved.id}' returning id`))
await expectOk('el admin edita la configuración (ITBIS)', () => as('authenticated', ADMIN, 'update public.company_settings set tax_rate = 16 where id = 1'))
const [q16] = await as('authenticated', ADMIN, `insert into public.quotations (client_id) values ('${client2.id}') returning tax_rate`)
Number(q16.tax_rate) === 16 ? ok('las nuevas cotizaciones usan el ITBIS configurado') : bad('tax default', q16.tax_rate)

console.log('\n7. Usuario no admin tras crear datos')
const seen = await as('authenticated', USER, 'select count(*)::int n from public.clients')
seen[0].n === 0 ? ok('no ve ningún cliente (RLS filtra)') : bad('RLS', seen[0].n)

console.log(`\nResultado: ${pass} correctas, ${fail} fallidas`)
process.exit(fail ? 1 : 0)
