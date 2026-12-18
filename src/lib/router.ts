import { useEffect, useState } from 'react'

export type ModuleId = 'library' | 'calculator' | 'assistant'

export interface Route {
  module: ModuleId
  /** Chemical id on library detail pages, otherwise null. */
  id: string | null
  params: URLSearchParams
  raw: string
}

/** Minimal hash router – works on GitHub Pages without server configuration. */
export function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, '')
  const [pathPart, queryPart = ''] = clean.split('?')
  const [mod, id] = pathPart.split('/').filter(Boolean)
  const module: ModuleId = mod === 'calculator' || mod === 'assistant' ? mod : 'library'
  return {
    module,
    id: module === 'library' ? id ?? null : null,
    params: new URLSearchParams(queryPart),
    raw: clean,
  }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export function navigate(path: string): void {
  window.location.hash = path
}
