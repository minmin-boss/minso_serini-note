import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, search } from '../api'
import { PageViewer } from '../editor/Editor'
import { StatusBadge, fmt, useAuth, useCatalog, useMe } from '../state'

export function Home() {
  const me = useMe()
  const { categories, pages, loading } = useCatalog()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const recent = [...pages].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6)
  const waiting = pages.filter((p) => p.status === 'review_requested')
  const counts = { draft: 0, review_requested: 0, reviewed: 0 }
  pages.forEach((p) => { counts[p.status] = (counts[p.status] ?? 0) + 1 })
  const catName = (id) => categories.find((c) => c.id === id)?.name ?? ''
  return (
    <div className="content wide home">
      <section className="hero">
        <h1>{me.name ? `${me.name}님, 안녕하세요 👋` : '안녕하세요 👋'}</h1>
        <p>사무소 업무 매뉴얼입니다. 찾는 업무를 검색하거나 아래 분류에서 골라 보세요.</p>
        <form className="hero-search" onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`) }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="예: 수임등록, 두루누리, 중간예납" aria-label="매뉴얼 검색" />
          <button type="submit" className="btn primary">검색</button>
        </form>
        <div className="stats">
          <span><b>{pages.length}</b> 페이지</span>
          <span><i className="dot status-review_requested" /> 검토요청 <b>{counts.review_requested}</b></span>
          <span><i className="dot status-reviewed" /> 검토완료 <b>{counts.reviewed}</b></span>
          <span><i className="dot status-draft" /> 작성중 <b>{counts.draft}</b></span>
        </div>
      </section>
      {loading ? <p className="muted">불러오는 중…</p> : (
        <>
          <h2 className="section-title">업무 분류</h2>
          <div className="cards">
            {categories.map((c) => {
              const list = pages.filter((p) => p.categoryId === c.id).sort((a, b) => a.order - b.order)
              return (
                <div className="card" key={c.id}>
                  <div className="card-head"><h3>{c.name}</h3><span className="count">{list.length}</span></div>
                  <ul>
                    {list.slice(0, 4).map((p) => <li key={p.id}><Link to={`/p/${p.id}`}><i className={`dot status-${p.status}`} />{p.title}</Link></li>)}
                    {list.length > 4 && <li className="muted small">외 {list.length - 4}개 — 왼쪽 목차에서 보기</li>}
                    {list.length === 0 && <li className="muted small">아직 페이지가 없습니다</li>}
                  </ul>
                  <Link className="card-add" to={`/new?categoryId=${c.id}`}>+ 새 페이지</Link>
                </div>
              )
            })}
          </div>
          <div className="two-col">
            <section>
              <h2 className="section-title">🕒 최근 수정</h2>
              <ul className="list">
                {recent.map((p) => (
                  <li key={p.id}><Link to={`/p/${p.id}`}><span className="muted small">{catName(p.categoryId)} ›</span> {p.title}</Link><span className="muted small">{fmt(p.updatedAt)}</span></li>
                ))}
              </ul>
            </section>
            <section>
              <h2 className="section-title">📝 검토 대기 <span className="count">{waiting.length}</span></h2>
              {waiting.length === 0 ? <p className="muted small">검토를 기다리는 페이지가 없습니다.</p> : (
                <ul className="list">
                  {waiting.slice(0, 8).map((p) => (
                    <li key={p.id}><Link to={`/p/${p.id}`}><span className="muted small">{catName(p.categoryId)} ›</span> {p.title}</Link><StatusBadge status={p.status} /></li>
                  ))}
                  {waiting.length > 8 && <li className="muted small">외 {waiting.length - 8}개</li>}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}

export function Search() {
  const [params] = useSearchParams()
  const q = params.get('q') ?? ''
  const { pages, loading, categoryName } = useCatalog()
  const hits = useMemo(() => search(pages, q), [pages, q])
  return (
    <div className="content wide">
      <h1>‘{q}’ 검색 결과 <span className="muted small">{!loading && `${hits.length}건`}</span></h1>
      {loading && <p className="muted">찾는 중…</p>}
      {!loading && hits.length === 0 && <p className="muted">찾는 내용이 없습니다. 다른 낱말로 검색해 보세요.</p>}
      <ul className="results">
        {hits.map((h) => (
          <li key={h.id}>
            <Link to={`/p/${h.id}`} className="result-link">
              <div className="result-head"><span className="muted small">{categoryName(h.categoryId)} ›</span> <b>{h.title}</b> <StatusBadge status={h.status} /></div>
              <p className="muted small">{h.snippet}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function History() {
  const { pageId = '' } = useParams()
  const nav = useNavigate()
  const { reload } = useCatalog()
  const [page, setPage] = useState(null)
  const [list, setList] = useState(null)
  const [sel, setSel] = useState(null)
  const [err, setErr] = useState(null)
  useEffect(() => {
    Promise.all([api.page(pageId), api.history(pageId)]).then(([p, h]) => { setPage(p); setList(h); setSel(h[0] ?? null) }, (e) => setErr(e.message))
  }, [pageId])
  if (err) return <div className="content"><p className="error-text">{err}</p></div>
  if (!page || !list) return <div className="content"><p className="muted">불러오는 중…</p></div>
  const restore = async () => {
    if (!sel || !window.confirm(`${fmt(sel.savedAt)} 버전으로 되돌릴까요? 지금 내용은 이력에 남습니다.`)) return
    try { await api.restore(pageId, sel.id); await reload(); nav(`/p/${pageId}`) } catch (e) { setErr(e.message) }
  }
  return (
    <div className="content wide">
      <div className="crumb"><Link to={`/p/${pageId}`}>← {page.title}</Link></div>
      <h1>수정 이력</h1>
      {list.length === 0 ? <p className="muted">아직 이력이 없습니다. 페이지를 저장하면 이전 내용이 여기에 쌓입니다.</p> : (
        <div className="history">
          <ul className="history-list">
            {list.map((h) => (
              <li key={h.id}>
                <button type="button" className={sel?.id === h.id ? 'active' : ''} onClick={() => setSel(h)}>
                  <b>{fmt(h.savedAt)}</b><span className="muted small">{h.savedByName || h.savedBy}</span>
                </button>
              </li>
            ))}
          </ul>
          {sel && (
            <div className="history-view">
              <div className="row between">
                <div><b>{sel.title}</b> <StatusBadge status={sel.status} /></div>
                <button type="button" className="btn primary" onClick={() => void restore()}>이 버전으로 되돌리기</button>
              </div>
              <div className="history-doc"><PageViewer content={sel.content} /></div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function Login({ message }) {
  const { signIn } = useAuth()
  const [err, setErr] = useState(null)
  return (
    <div className="center-card">
      <img src="/favicon.svg" alt="" width="48" height="48" />
      <h1>세린이 공유 노트</h1>
      <p className="muted">사무소 업무 매뉴얼입니다. 관리자가 승인한 계정만 사용할 수 있습니다.</p>
      <button type="button" className="btn primary big" onClick={() => signIn().catch((e) => e.code !== 'auth/popup-closed-by-user' && setErr('로그인하지 못했습니다. 다시 시도해 주세요'))}>Google 계정으로 로그인</button>
      {(err || message) && <p className="error-text">{err || message}</p>}
    </div>
  )
}

export function Pending({ user }) {
  const { refresh, signOut } = useAuth()
  const rejected = user.status === 'rejected'
  return (
    <div className="center-card">
      <h1>{rejected ? '사용이 승인되지 않은 계정입니다' : '관리자 승인을 기다리고 있습니다'}</h1>
      <p><strong>{user.email}</strong></p>
      <p className="muted">{rejected ? '사용이 필요하면 관리자에게 문의해 주세요.' : '관리자가 승인하면 바로 사용할 수 있습니다. 승인 후 아래 버튼을 눌러 주세요.'}</p>
      <div className="row center">
        {!rejected && <button type="button" className="btn primary" onClick={() => void refresh()}>승인 확인</button>}
        <button type="button" className="btn" onClick={() => void signOut()}>다른 계정으로 로그인</button>
      </div>
    </div>
  )
}
