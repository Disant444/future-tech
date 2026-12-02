# Desplegar Future Tech en Vercel

Vercel se conecta al repositorio de GitHub: cada `git push` a `main` publica una nueva
versión automáticamente. El archivo `vercel.json` ya configura la compilación, las rutas
de la app y cabeceras de seguridad.

## 1. Crear la cuenta e importar el proyecto

1. Entra en **https://vercel.com/signup** y elige **Continue with GitHub** (cuenta Disant444).
   Plan **Hobby** (gratuito).
2. En el panel, pulsa **Add New… → Project**.
3. En **Import Git Repository**, si no aparece `future-tech` (el repositorio es privado):
   pulsa **Adjust GitHub App Permissions**, elige **Only select repositories**, marca
   `future-tech` y guarda.
4. Pulsa **Import** junto a `future-tech`.

## 2. Configurar el proyecto

En la pantalla **Configure Project**:

- **Framework Preset:** Vite (se detecta solo).
- **Root Directory:** `./` (déjalo como está).
- **Build Command / Output Directory:** no cambies nada (vienen de `vercel.json`).
- Despliega **Environment Variables** y agrega las dos, copiando los valores de tu archivo
  `.env` local:

  | Key | Value |
  | --- | --- |
  | `VITE_SUPABASE_URL` | `https://TU_PROYECTO.supabase.co` |
  | `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` |

  > Solo la clave **publishable**. Nunca pongas la clave secreta (`sb_secret_…` / `service_role`).

Pulsa **Deploy** y espera 1–2 minutos. Al terminar verás la dirección pública,
por ejemplo `https://future-tech-xxxx.vercel.app`.

## 3. Autorizar la dirección en Supabase

Sin este paso, el inicio de sesión funciona pero los enlaces de correo de Supabase
(restablecer contraseña, confirmaciones) apuntarían a `localhost`.

1. Supabase → tu proyecto → **Authentication → URL Configuration**.
2. **Site URL:** pega la dirección de Vercel (`https://future-tech-xxxx.vercel.app`).
3. **Redirect URLs → Add URL:**
   - `https://future-tech-xxxx.vercel.app/**`
   - `http://localhost:5173/**` (para seguir trabajando en local)
4. Pulsa **Save**.

## 4. Comprobar

1. Abre la dirección de Vercel e inicia sesión con tu administrador.
2. Navega por Clientes, Cotizaciones y Facturas y **recarga la página** en cada una:
   no debe aparecer error 404.
3. Genera el PDF de una cotización.

## Actualizaciones posteriores

```powershell
git add -A
git commit -m "Describe el cambio"
git push
```

Vercel publica la nueva versión sola. Si el cambio incluye una migración nueva en
`supabase/migrations`, aplícala **antes** con `npm run db:push`: el despliegue no
modifica la base de datos.

## Problemas frecuentes

| Síntoma | Solución |
| --- | --- |
| La app muestra “Falta conectar Supabase” | Faltan las variables de entorno: Vercel → Settings → Environment Variables. Agrégalas y vuelve a desplegar (Deployments → ⋯ → Redeploy). |
| Error 404 al recargar una página | Comprueba que `vercel.json` esté en la raíz del repositorio. |
| “La base de datos no está actualizada” | Ejecuta `npm run db:push` en tu equipo. |
| No aparece el repositorio al importar | Da acceso a `future-tech` en la GitHub App de Vercel (paso 1.3). |
