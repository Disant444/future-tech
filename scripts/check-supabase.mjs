// ─────────────────────────────────────────────────────────────
// Verifica la conexión con Supabase y que el esquema esté listo.
// Uso:  npm run db:check
//
// 1. Comprueba que .env tiene la URL y la clave PÚBLICA.
// 2. Comprueba que el proyecto responde.
// 3. Comprueba que las tablas existen y que un visitante SIN sesión
//    no puede leerlas.
// 4. (Opcional) Inicia sesión como administrador y comprueba que puede
//    leer todas las tablas. La contraseña se pide oculta y no se guarda.
//
// No inserta, modifica ni borra ningún dato.
// ─────────────────────────────────────────────────────────────
import { createClient } from '@supabase/supabase-js'
import readline from 'node:readline'

const TABLES = ['profiles', 'clients', 'services', 'quotations', 'quotation_items', 'invoices', 'invoice_items', 'company_settings']

const green = (s) => `\x1b[32m${s}\x1b[0m`
const red = (s) => `\x1b[31m${s}\x1b[0m`
const yellow = (s) => `\x1b[33m${s}\x1b[0m`
const bold = (s) => `\x1b[1m${s}\x1b[0m`

let failures = 0
const ok = (msg) => console.log(`  ${green('✔')} ${msg}`)
const fail = (msg, hint) => {
  failures++
  console.log(`  ${red('✘')} ${msg}`)
  if (hint) console.log(`    ${yellow('→')} ${hint}`)
}

function ask(question, { hidden = false } = {}) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true })
  if (hidden) {
    rl._writeToOutput = (str) => {
      if (str.includes(question)) rl.output.write(str)
      else rl.output.write('*'.repeat(str.length ? 1 : 0))
    }
  }
  return new Promise((resolve) =>
    rl.question(question, (answer) => {
      rl.close()
      if (hidden) process.stdout.write('\n')
      resolve(answer.trim())
    }),
  )
}

function isSecretKey(key) {
  if (key.startsWith('sb_secret_')) return true
  const parts = key.split('.')
  if (parts.length === 3) {
    try {
      return JSON.parse(Buffer.from(parts[1], 'base64url').toString()).role === 'service_role'
    } catch {
      return false
    }
  }
  return false
}

const isMissingTable = (error) =>
  error && (error.code === 'PGRST205' || error.code === '42P01' || /could not find the table|does not exist/i.test(error.message))

async function main() {
  console.log(bold('\nFuture Tech · verificación de Supabase\n'))

  // ── 1. Variables de entorno ──
  console.log(bold('1. Variables de entorno'))
  const url = process.env.VITE_SUPABASE_URL?.trim()
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

  if (!url) return fail('Falta VITE_SUPABASE_URL en .env', 'Cópiala desde el botón "Connect" del panel de Supabase.')
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url))
    fail(`La URL no tiene el formato esperado: ${url}`, 'Debe verse como https://abcdefghijkl.supabase.co (sin /rest/v1 al final).')
  else ok(`URL del proyecto: ${url}`)

  if (!key) return fail('Falta VITE_SUPABASE_PUBLISHABLE_KEY en .env', 'Usa la clave "Publishable" (sb_publishable_…) o la "anon" legacy.')
  if (isSecretKey(key))
    return fail(
      'La clave en .env es SECRETA (service_role / sb_secret_). No debe usarse en el frontend.',
      'Cámbiala por la clave publishable y, por seguridad, rota la clave secreta en Project Settings → API Keys.',
    )
  ok(`Clave pública detectada (${key.slice(0, 16)}…)`)

  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

  // ── 2. El proyecto responde ──
  console.log(bold('\n2. Conexión'))
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/auth/v1/health`, { headers: { apikey: key } })
    if (res.ok) ok('El proyecto responde (Auth activo)')
    else if (res.status === 401)
      return fail('El proyecto rechaza la clave (401)', 'Revisa que la clave pública corresponda a ESTE proyecto.')
    else fail(`Respuesta inesperada del proyecto: HTTP ${res.status}`, 'Si el proyecto está pausado, reactívalo desde el panel.')
  } catch (e) {
    return fail(`No se pudo conectar: ${e.message}`, 'Revisa la URL y tu conexión a internet.')
  }

  // ── 3. Tablas y protección para visitantes sin sesión ──
  console.log(bold('\n3. Tablas (como visitante sin sesión)'))
  for (const table of TABLES) {
    const { error, count } = await supabase.from(table).select('*', { count: 'exact' }).limit(0)
    if (isMissingTable(error)) {
      fail(`${table}: no existe`, 'Aplica la migración con "npm run db:push" (ver SUPABASE_SETUP.md, paso 4).')
    } else if (error && (error.code === '42501' || /permission denied/i.test(error.message))) {
      ok(`${table}: existe y está bloqueada para visitantes`)
    } else if (error) {
      fail(`${table}: error inesperado (${error.code ?? ''}) ${error.message}`)
    } else if (count === 0) {
      fail(`${table}: un visitante sin sesión tiene acceso de lectura (aunque RLS no le muestra filas)`, 'La migración revoca este permiso; vuelve a aplicarla.')
    } else {
      fail(`${table}: ¡un visitante sin sesión puede leer ${count} filas!`, 'Revisa RLS en Database → Tables. No la desactives.')
    }
  }

  // ── 4. Administrador ──
  console.log(bold('\n4. Acceso del administrador'))
  if (!process.stdin.isTTY) {
    console.log('  (omitido: ejecuta el script en una terminal interactiva para probar el inicio de sesión)')
    return
  }
  const email = await ask('  Correo del administrador (Enter para omitir): ')
  if (!email) {
    console.log('  (omitido)')
    return
  }
  const password = await ask('  Contraseña: ', { hidden: true })

  const { data: auth, error: authError } = await supabase.auth.signInWithPassword({ email, password })
  if (authError) {
    return fail(
      `No se pudo iniciar sesión: ${authError.message}`,
      /confirm/i.test(authError.message)
        ? 'Marca "Auto Confirm User" al crear el usuario, o confírmalo desde Authentication → Users.'
        : 'Revisa el correo y la contraseña del usuario creado en Authentication → Users.',
    )
  }
  ok(`Sesión iniciada como ${auth.user.email}`)

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('email, role')
    .eq('id', auth.user.id)
    .single()

  if (profileError || !profile) {
    fail('No se encontró el perfil del usuario', 'El usuario se creó antes de aplicar la migración. Ver SUPABASE_SETUP.md, paso 5.')
  } else if (profile.role !== 'admin') {
    fail(`El perfil tiene rol "${profile.role}", no "admin"`, 'Ejecuta el UPDATE del paso 5 en el SQL Editor.')
  } else {
    ok('El perfil tiene rol admin')
    for (const table of TABLES) {
      const { error, count } = await supabase.from(table).select('*', { count: 'exact' }).limit(0)
      if (error) fail(`${table}: el admin no puede leer (${error.message})`)
      else ok(`${table}: el admin puede leer (${count} filas)`)
    }
  }

  await supabase.auth.signOut()
}

main()
  .catch((e) => fail(`Error inesperado: ${e.message}`))
  .finally(() => {
    console.log(
      failures
        ? red(bold(`\n✘ ${failures} comprobación(es) fallida(s). Corrige lo indicado y vuelve a ejecutar npm run db:check\n`))
        : green(bold('\n✔ Todo listo: conexión, tablas y seguridad verificadas.\n')),
    )
    process.exit(failures ? 1 : 0)
  })
