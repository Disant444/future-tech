import { createClient } from '@supabase/supabase-js'

/**
 * Cliente único de Supabase para el frontend.
 *
 * Solo usa la clave PÚBLICA (publishable / anon). Esa clave está pensada para
 * vivir en el navegador: la protección real de los datos la hacen las políticas
 * RLS de la base de datos. La clave secreta (service_role / sb_secret_…) NUNCA
 * debe aparecer en este proyecto.
 */
const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const isSupabaseConfigured = Boolean(url && publishableKey)

/** Detecta si por error se pegó una clave secreta en el .env del frontend. */
function looksLikeSecretKey(key = '') {
  if (key.startsWith('sb_secret_')) return true
  // Claves "legacy" en formato JWT: revisamos el rol dentro del token.
  const parts = key.split('.')
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')))
      return payload.role === 'service_role'
    } catch {
      return false
    }
  }
  return false
}

if (looksLikeSecretKey(publishableKey)) {
  throw new Error(
    'VITE_SUPABASE_PUBLISHABLE_KEY contiene una clave SECRETA. Reemplázala por la clave pública (publishable o anon) y rota la clave secreta en el panel de Supabase.',
  )
}

export const supabase = isSupabaseConfigured
  ? createClient(url, publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null
