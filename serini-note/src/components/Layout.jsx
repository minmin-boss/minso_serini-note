import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom'
import { ROLE, STATUS, useAuth, useCatalog, useMe } from '../state'

function Header({ onMenu }) {
  const me = useMe()
  const { signOut } = useAuth()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const submit = (e) => { e.preventDefault(); if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`) }
  return (
    <header className="header">
      <button type="button" className="menu-btn" aria-label="목차 열기" onClick={onMenu}>☰</button>
      <Link to="/" className="brand"><img src="/favicon.svg" alt="" width="26" height="26" /><span>세린이 공유 노트</span></Link>
      <form className="search" role="search" onSubmit={submit}>
        <span className="search-icon" aria-hidden>⌕</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="검색: 두루누리, 중간예납, 수임등록…" aria-label="전체 검색" />
      </form>
      <div className="header-right">
        {me.role === 'admin' && (
          <div className="admin-links">
            <NavLink to="/admin/users">사용자</NavLink>
            <NavLink to="/admin/categories">분류</NavLink>
            <NavLink to="/admin/import">엑셀 가져오기</NavLink>
          </div>
        )}
        <div className="user-chip" title={me.email}>
          {me.photoUrl ? <img src={me.photoUrl} alt="" referrerPolicy="no-referrer" /> : <span className="avatar">{(me.name || me.email)[0]}</span>}
          <span className="user-name">{me.name || me.email}<small>{ROLE[me.role]}</small></span>
        </div>
        <button type="button" className="btn ghost small" onClick={() => void signOut()}>로그아웃</button>
      </div>
    </header>
  )
}

function Sidebar({ onNavigate }) {
  const { categories, pages, loading, error } = useCatalog()
  const pageId = useMatch('/p/:pageId/*')?.params.pageId
  const currentCat = pages.find((p) => p.id === pageId)?.categoryId
  const [open, setOpen] = useState({})
  const isOpen = (id) => open[id] ?? id === currentCat
  if (loading) return <nav className="sidebar muted">목차 불러오는 중…</nav>
  if (error) return <nav className="sidebar error-text">{error}</nav>
  return (
    <nav className="sidebar" aria-label="업무 목차">
      <NavLink to="/" end className="side-home" onClick={onNavigate}>🏠 홈</NavLink>
      <div className="side-label">업무 분류</div>
      {categories.length === 0 && <p className="muted small">아직 업무 분류가 없습니다.</p>}
      {categories.map((c) => {
        const list = pages.filter((p) => p.categoryId === c.id).sort((a, b) => a.order - b.order)
        return (
          <div className="cat" key={c.id}>
            <button type="button" className="cat-head" aria-expanded={isOpen(c.id)} onClick={() => setOpen({ ...open, [c.id]: !isOpen(c.id) })}>
              <span className={`chev${isOpen(c.id) ? ' open' : ''}`}>›</span>
              <span className="cat-name">{c.name}</span>
              <span className="count">{list.length}</span>
            </button>
            {isOpen(c.id) && (
              <ul>
                {list.map((p) => (
                  <li key={p.id}>
                    <NavLink to={`/p/${p.id}`} className="page-link" onClick={onNavigate}>
                      <span className={`dot status-${p.status}`} title={STATUS[p.status]} aria-label={STATUS[p.status]} />
                      {p.title}
                    </NavLink>
                  </li>
                ))}
                <li><Link to={`/new?categoryId=${c.id}`} className="page-link add" onClick={onNavigate}>+ 새 페이지</Link></li>
              </ul>
            )}
          </div>
        )
      })}
      <div className="side-legend">
        <span><i className="dot status-draft" />작성중</span>
        <span><i className="dot status-review_requested" />검토요청</span>
        <span><i className="dot status-reviewed" />검토완료</span>
      </div>
    </nav>
  )
}

export default function Layout() {
  const [menu, setMenu] = useState(false)
  const loc = useLocation()
  useEffect(() => { setMenu(false); document.querySelector('.main')?.scrollTo?.(0, 0); window.scrollTo(0, 0) }, [loc.pathname])
  return (
    <div className={`app${menu ? ' menu-open' : ''}`}>
      <Header onMenu={() => setMenu(!menu)} />
      <div className="body">
        <aside className="side-wrap"><Sidebar onNavigate={() => setMenu(false)} /></aside>
        {menu && <div className="scrim" onClick={() => setMenu(false)} />}
        <main className="main"><Outlet /></main>
      </div>
    </div>
  )
}
