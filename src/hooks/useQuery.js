import { useCallback, useEffect, useRef, useState } from 'react'
import { toUserMessage } from '../lib/errors'

/**
 * Carga datos desde Supabase y expone { data, loading, error, reload, setData }.
 * `fetcher` debe ser estable (useCallback) o depender de `deps`.
 */
export default function useQuery(fetcher, deps = []) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const requestId = useRef(0)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fetcher, deps)

  const reload = useCallback(
    async ({ silent = false } = {}) => {
      const id = ++requestId.current
      if (!silent) setLoading(true)
      setError(null)
      try {
        const result = await run()
        if (id === requestId.current) setData(result)
      } catch (err) {
        if (id === requestId.current) setError(toUserMessage(err))
      } finally {
        if (id === requestId.current) setLoading(false)
      }
    },
    [run],
  )

  useEffect(() => {
    reload()
  }, [reload])

  return { data, loading, error, reload, setData }
}
