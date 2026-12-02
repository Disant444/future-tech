import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

const AuthContext = createContext(null)

/**
 * Sesión de Supabase Auth + perfil (tabla public.profiles).
 * status: 'loading' | 'signed-out' | 'not-admin' | 'admin' | 'unconfigured'
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [status, setStatus] = useState(isSupabaseConfigured ? 'loading' : 'unconfigured')

  const loadProfile = useCallback(async (currentSession) => {
    if (!currentSession) {
      setProfile(null)
      setStatus('signed-out')
      return
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, email, role')
      .eq('id', currentSession.user.id)
      .single()

    if (error || !data) {
      setProfile(null)
      setStatus('not-admin')
      return
    }
    setProfile(data)
    setStatus(data.role === 'admin' ? 'admin' : 'not-admin')
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) return

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      loadProfile(data.session)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      // Se difiere para no llamar a Supabase dentro del callback de Auth.
      setTimeout(() => loadProfile(newSession), 0)
    })

    return () => listener.subscription.unsubscribe()
  }, [loadProfile])

  const signIn = useCallback(async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }, [])

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut()
  }, [])

  const refreshProfile = useCallback(() => loadProfile(session), [loadProfile, session])

  const value = useMemo(
    () => ({ session, user: session?.user ?? null, profile, status, signIn, signOut, refreshProfile }),
    [session, profile, status, signIn, signOut, refreshProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return ctx
}
