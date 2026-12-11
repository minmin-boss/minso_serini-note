import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import { auth, googleProvider } from './firebase'
import { api, setMe } from './api'

export const ROLE = { staff: '사무원', reviewer: '세무사', admin: '관리자' }
export const STATUS = { draft: '작성중', review_requested: '검토요청', reviewed: '검토완료' }
export const REF_KIND = { law: '법령', ruling: '예규·심판례', link: '링크' }
export const DISCLAIMER = '본 내용은 참고용이며, 실제 업무 적용 전 반드시 담당 세무사의 최종 검토를 거쳐야 합니다.'

export function fmt(v) {
  if (!v) return '-'
  const d = new Date(v), p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
export const fmtDate = (v) => (v ? fmt(v).slice(0, 10) : '-')
export const today = () => fmtDate(new Date().toISOString())

const AuthCtx = createContext(null)
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading' })
  const load = useCallback(async (u) => {
    if (!u) { setMe(null); setState({ status: 'signedOut' }); return }
    try {
      const me = await api.ensureMe(u)
      setMe(me)
      setState({ status: 'signedIn', user: me })
    } catch (e) {
      setMe(null)
      setState({ status: 'error', message: e.message || '로그인 정보를 확인하지 못했습니다' })
    }
  }, [])
  useEffect(() => onAuthStateChanged(auth, (u) => void load(u)), [load])
  const value = {
    state,
    signIn: () => signInWithPopup(auth, googleProvider),
    signOut: () => signOut(auth),
    refresh: async () => { setState({ status: 'loading' }); await load(auth.currentUser) },
  }
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}
export const useAuth = () => useContext(AuthCtx)
export function useMe() {
  const { state } = useAuth()
  if (state.status !== 'signedIn') throw new Error('로그인 전입니다')
  return state.user
}

const CatalogCtx = createContext(null)
export function CatalogProvider({ children }) {
  const [categories, setCategories] = useState([])
  const [pages, setPages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const reload = useCallback(async () => {
    try {
      const [c, p] = await Promise.all([api.categories(), api.pages()])
      setCategories(c); setPages(p); setError(null)
    } catch (e) { setError(e.message || '목차를 불러오지 못했습니다') } finally { setLoading(false) }
  }, [])
  useEffect(() => { reload() }, [reload])
  const categoryName = (id) => categories.find((c) => c.id === id)?.name ?? '분류 없음'
  return <CatalogCtx.Provider value={{ categories, pages, loading, error, reload, categoryName }}>{children}</CatalogCtx.Provider>
}
export const useCatalog = () => useContext(CatalogCtx)

export function StatusBadge({ status }) {
  return <span className={`badge status-${status}`}>{STATUS[status]}</span>
}
