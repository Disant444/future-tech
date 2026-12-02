import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getSettings } from '../api/settings'
import { setCurrency } from '../utils/format'
import { useAuth } from './AuthContext'

const DEFAULTS = {
  company_name: 'Future Tech',
  currency: 'DOP',
  tax_rate: 18,
  payment_terms_days: 30,
  quote_validity_days: 30,
}

const SettingsContext = createContext(null)

/** Configuración de la empresa (ITBIS, moneda, plazos) disponible en toda la app. */
export function SettingsProvider({ children }) {
  const { status } = useAuth()
  const [settings, setSettings] = useState(DEFAULTS)
  const [loaded, setLoaded] = useState(false)

  const apply = useCallback((next) => {
    setSettings(next)
    setCurrency(next.currency)
    setLoaded(true)
  }, [])

  const reload = useCallback(async () => {
    try {
      apply(await getSettings())
    } catch {
      // Si falla, la app sigue con los valores por defecto (ITBIS 18 %).
      setLoaded(true)
    }
  }, [apply])

  useEffect(() => {
    if (status === 'admin') reload()
  }, [status, reload])

  const value = useMemo(() => ({ settings, loaded, reload, apply }), [settings, loaded, reload, apply])
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export const useSettings = () => {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings debe usarse dentro de <SettingsProvider>')
  return ctx
}
