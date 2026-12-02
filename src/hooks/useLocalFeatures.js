import { useEffect, useState } from 'react'
import { accountApi } from '../data/accountApi'
import { FEATURE_KEY, loadFeatures, normalizeFeatures } from '../data/localAdmin'

export function useLocalFeatures() {
  const online = import.meta.env.VITE_REAL_ACCOUNTS === '1'
  const [features, setFeatures] = useState(() => online ? normalizeFeatures() : loadFeatures())
  useEffect(() => {
    if (online) {
      let active = true
      const fetchFeatures = () => accountApi('config').then(({ features }) => {
        if (active) setFeatures(normalizeFeatures(features))
      }).catch(() => {})
      fetchFeatures()
      window.addEventListener('focus', fetchFeatures)
      return () => {
        active = false
        window.removeEventListener('focus', fetchFeatures)
      }
    }
    const refresh = (event) => {
      if (event.key === null || event.key === FEATURE_KEY) setFeatures(loadFeatures())
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [online])
  return features
}
