# Conectar Future Tech con Supabase · guía paso a paso

Tiempo estimado: 20–30 minutos. Haz los pasos **en orden**: el paso 5 (crear el
administrador) debe ir **después** del paso 4 (crear las tablas).

> Los nombres de botones corresponden al panel de Supabase a diciembre de 2026.
> Si alguno cambió de lugar, busca el mismo texto en el menú lateral.

---

## Paso 1 · Crear el proyecto en Supabase

1. Entra en **https://supabase.com** y haz clic en **Start your project** (o **Sign in**).
   Puedes registrarte con GitHub o con correo.
2. Si te lo pide, crea una **organización** (por ejemplo “Future Tech”), plan **Free**.
3. Haz clic en **New project** y completa:
   - **Project name:** `future-tech`
   - **Database Password:** pulsa **Generate a password** y **guárdala en tu gestor de
     contraseñas**. La necesitarás en el paso 4. No la pongas en ningún archivo del proyecto.
   - **Region:** la más cercana a ti y a tus clientes.
4. Pulsa **Create new project** y espera 1–2 minutos a que termine de prepararse.

## Paso 2 · Copiar las credenciales públicas

Necesitas **dos** valores: la URL del proyecto y la clave **pública**.

1. En la parte superior del proyecto pulsa el botón **Connect**.
2. Abre la pestaña **App Frameworks** y elige **React** + **Vite**.
3. Verás algo como:
   ```
   VITE_SUPABASE_URL=https://abcdefghijkl.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
   ```

Alternativa: icono de engranaje **Project Settings** (abajo a la izquierda) →
**Data API** (URL del proyecto) y **API Keys** (clave **Publishable**).

> ⚠️ **Nunca copies** las claves de la sección **Secret keys** (`sb_secret_…`) ni la
> clave legacy **service_role**. Esas claves saltan toda la seguridad y jamás deben estar
> en React. Si en tu panel solo ves claves “legacy”, usa la **anon public**.

## Paso 3 · Configurar el archivo `.env`

1. Abre el archivo `future-tech/.env` (ya existe, vacío; está excluido de git).
2. Pega los dos valores del paso 2:
   ```
   VITE_SUPABASE_URL=https://abcdefghijkl.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
   ```
3. Si `npm run dev` estaba abierto, ciérralo (Ctrl + C) y vuelve a iniciarlo:
   Vite solo lee `.env` al arrancar.

`.env.example` es la plantilla sin credenciales que sí se sube al repositorio.

## Paso 4 · Crear las tablas (migración)

La migración está en `supabase/migrations/20261202141709_initial_schema.sql`.
Crea las 7 tablas, sus relaciones, los cálculos automáticos y la seguridad RLS.
**No inserta datos de ejemplo.**

Desde la carpeta `future-tech`, en PowerShell:

```powershell
npm run db:login
```
Se abre el navegador para autorizar la CLI de Supabase. Acepta y vuelve a la terminal.

```powershell
npm run db:link -- --project-ref TU_PROJECT_REF
```
`TU_PROJECT_REF` es la parte de la URL antes de `.supabase.co`
(en `https://abcdefghijkl.supabase.co` es `abcdefghijkl`).
Te pedirá la **Database Password** del paso 1.

Primero, sin aplicar nada, mira qué se va a ejecutar:

```powershell
npm run db:push:preview
```

Debe listar `20261202141709_initial_schema.sql`. Después aplícala:

```powershell
npm run db:push
```
Confirma con **Y** si te lo pide.

> Los scripts usan `--remote`: en la CLI v3, `supabase db push` sin esa opción apunta a una
> base de datos local en Docker y falla con `ECONNREFUSED 127.0.0.1:54322`.

**Comprobación visual:** en el menú lateral abre **Table Editor**. Deben aparecer
`clients`, `invoice_items`, `invoices`, `profiles`, `quotation_items`, `quotations` y
`services`. Ninguna debe tener la etiqueta roja **Unrestricted** (eso significaría RLS
desactivado).

<details>
<summary>Alternativa sin terminal (SQL Editor)</summary>

Menú lateral → **SQL Editor** → **New query** → pega el contenido completo del archivo de
migración → **Run**. Si usas esta vía y más adelante quieres usar la CLI, ejecuta una vez
`npx supabase migration repair --status applied 20261202141709` para que la CLI sepa que
ya está aplicada.
</details>

## Paso 5 · Crear el primer administrador de forma segura

La aplicación no tiene formulario de registro. El administrador se crea **desde el
panel**, y el rol solo se puede asignar desde el **SQL Editor**: ni la app ni la clave
pública pueden cambiar roles.

**5.1 Crear el usuario**

1. Menú lateral → **Authentication** → **Users**.
2. Botón **Add user** → **Create new user**.
3. Escribe tu correo y una contraseña **fuerte** (12+ caracteres, generada por tu gestor
   de contraseñas).
4. Marca **Auto Confirm User** y pulsa **Create user**.

Al crearse, la base de datos le genera automáticamente un perfil con rol `user`, que
**todavía no tiene acceso a ningún dato**.

**5.2 Cerrar el registro público**

1. **Authentication** → **Sign In / Providers** (sección *Configuration*).
2. Desactiva **Allow new users to sign up** y pulsa **Save**.

Aunque un desconocido no vería nada gracias a RLS, así evitas que alguien cree cuentas.

**5.3 Darle el rol de administrador**

Menú lateral → **SQL Editor** → **New query**, pega esto con **tu** correo y pulsa **Run**:

```sql
update public.profiles
set role = 'admin', full_name = 'Tu nombre'
where email = 'tu-correo@empresa.com';

select email, role from public.profiles;
```

El resultado debe mostrar tu correo con rol `admin`.

<details>
<summary>¿El SELECT no devuelve tu usuario?</summary>

Pasa si creaste el usuario **antes** de aplicar la migración. Créale el perfil así:

```sql
insert into public.profiles (id, email, full_name, role)
select id, email, 'Tu nombre', 'admin'
from auth.users
where email = 'tu-correo@empresa.com';
```
</details>

## Paso 6 · Verificar que todo funciona

```powershell
npm run db:check
```

El script comprueba, **sin escribir ningún dato**:

1. Que `.env` tiene la URL y una clave **pública** (rechaza claves secretas).
2. Que el proyecto responde.
3. Que las 7 tablas existen y que un visitante **sin sesión no puede leerlas**.
4. Te pide el correo y la contraseña del administrador (la contraseña no se muestra ni se
   guarda), inicia sesión y comprueba que el rol es `admin` y que puede leer las 7 tablas.

Todo correcto termina con **✔ Todo listo: conexión, tablas y seguridad verificadas.**

Después abre la app con `npm run dev`, entra con tu usuario administrador y comprueba
que llegas al Resumen.

---

## Qué protege la seguridad (RLS)

| Quién | Qué puede hacer |
| --- | --- |
| Visitante sin sesión | Nada. No puede leer ninguna tabla. |
| Usuario con sesión pero rol `user` | Solo ver su propio perfil. Ningún cliente, servicio, cotización ni factura. |
| Administrador | Leer, crear, editar y eliminar en todas las tablas de negocio. Editar su nombre. |
| Nadie desde la app | Cambiar roles. Solo desde el SQL Editor. |

Reglas que aplica la base de datos por sí sola:

- `subtotal`, `tax` y `total` se calculan a partir de las líneas: no se pueden desincronizar.
- Los folios `COT-2026-0001` y `FAC-2026-0001` se generan automáticamente si no envías uno.
- Solo una cotización con estado `accepted` puede generar factura, y como máximo una.
  Desde React: `supabase.rpc('create_invoice_from_quotation', { p_quotation_id })`.
- No se puede borrar un cliente que tenga cotizaciones o facturas.

## Problemas frecuentes

| Mensaje | Solución |
| --- | --- |
| `Falta VITE_SUPABASE_URL` | Completa `.env` (paso 3) y reinicia `npm run dev`. |
| `Invalid login credentials` | Correo o contraseña incorrectos. Puedes restablecerla en Authentication → Users → ⋯ del usuario. |
| `Email not confirmed` | En Authentication → Users, abre el usuario y confírmalo; o créalo con **Auto Confirm User**. |
| `no tiene permisos de administrador` | Falta el paso 5.3. |
| `ECONNREFUSED 127.0.0.1:54322` al hacer push | Usa `npm run db:push` (incluye `--remote`), no `supabase db push` a secas. |
| `Failed to start inspector … port 9220` al usar `npm run db:*` | Ejecuta `Remove-Item Env:BUN_INSPECT` en esa terminal y repite. |

**Nunca desactives RLS para “arreglar” un error de permisos**: el error casi siempre es
que el usuario no tiene rol `admin` o no hay sesión iniciada.
