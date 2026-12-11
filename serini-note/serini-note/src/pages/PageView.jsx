import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { PageViewer } from '../editor/Editor'
import Toc from '../components/Toc'
import { DISCLAIMER, REF_KIND, StatusBadge, fmt, fmtDate, useCatalog, useMe } from '../state'

export function References({ refs }) {
  if (!refs?.length) return null
  return (
    <section className="refs">
      <h2 className="refs-title">📚 근거·참고</h2>
      <ul>
        {refs.map((r, i) => (
          <li key={i}>
            <span className={`badge ${r.official ? 'official' : 'unofficial'}`}>{r.official ? '공식' : '비공식'} · {REF_KIND[r.kind]}</span>{' '}
            {r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer">{r.title || r.url}</a> : <span>{r.title}</span>}
            {r.detail && <span className="muted"> — {r.detail}</span>}
            {r.effectiveDate && <span className="muted small"> (시행 {r.effectiveDate})</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function PageView() {
  const { pageId = '' } = useParams()
  const me = useMe()
  const { categoryName, reload } = useCatalog()
  const nav = useNavigate()
  const [page, setPage] = useState(null)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const queue = useRef(Promise.resolve())

  useEffect(() => { setPage(null); setErr(null); api.page(pageId).then(setPage, (e) => setErr(e.message)) }, [pageId])
  if (err) return <div className="content"><p className="error-text">{err}</p></div>
  if (!page) return <div className="content"><p className="muted">불러오는 중…</p></div>

  const canReview = me.role === 'reviewer' || me.role === 'admin'
  const setStatus = async (s) => {
    setBusy(true)
    try { setPage(await api.setStatus(page.id, s)); await reload() } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  // 읽기 화면의 '캡처 자리'에 사진을 올리면 바로 저장
  const onDocChange = (content) => {
    setNotice({ ok: true, text: '사진을 저장하는 중…' })
    queue.current = queue.current.then(async () => {
      try {
        const saved = await api.updatePage(page.id, { categoryId: page.categoryId, title: page.title, content, references: page.references, lastVerifiedAt: page.lastVerifiedAt })
        setPage((p) => (p ? { ...saved, content: p.content } : saved))
        setNotice({ ok: true, text: '사진을 올리고 저장했습니다' })
        await reload()
      } catch (e) { setNotice({ ok: false, text: e.message || '저장하지 못했습니다. 새로고침 후 다시 올려 주세요' }) }
    })
  }
  const remove = async () => {
    if (!window.confirm(`'${page.title}' 페이지를 삭제할까요? 이력까지 모두 지워지고 되돌릴 수 없습니다.`)) return
    await api.deletePage(page.id); await reload(); nav('/')
  }

  return (
    <div className="with-toc">
      <article className="content">
        <div className="crumb"><Link to="/">홈</Link><span>›</span>{categoryName(page.categoryId)}</div>
        <div className="page-head">
          <h1>{page.title}</h1>
          <StatusBadge status={page.status} />
        </div>
        <div className="meta">
          <span>✏️ {page.updatedByName || page.updatedBy} · {fmt(page.updatedAt)}</span>
          {page.reviewedAt && <span>✅ 검토 {page.reviewedByName || page.reviewedBy} · {fmtDate(page.reviewedAt)}</span>}
          <span className={page.lastVerifiedAt ? '' : 'warn'}>⚖️ 법령 확인 {page.lastVerifiedAt ?? '미확인'}</span>
          {page.source && <span>📄 원본 {page.source.sheet} 시트 {page.source.columns}열</span>}
        </div>
        <div className="actions">
          <Link to={`/p/${page.id}/edit`} className="btn primary">편집</Link>
          <Link to={`/p/${page.id}/history`} className="btn">이력</Link>
          {page.status === 'draft' && <button type="button" className="btn" disabled={busy} onClick={() => void setStatus('review_requested')}>검토요청</button>}
          {canReview && page.status !== 'reviewed' && <button type="button" className="btn ok" disabled={busy} onClick={() => void setStatus('reviewed')}>검토완료로 표시</button>}
          {canReview && page.status === 'reviewed' && <button type="button" className="btn" disabled={busy} onClick={() => void setStatus('review_requested')}>재검토 필요</button>}
          {me.role === 'admin' && <button type="button" className="btn danger ghost" onClick={() => void remove()}>삭제</button>}
        </div>
        {notice && <p className={notice.ok ? 'notice ok' : 'error-text'}>{notice.text}</p>}
        <PageViewer content={page.content} onDocChange={onDocChange} />
        <References refs={page.references} />
        <p className="disclaimer">{DISCLAIMER}</p>
      </article>
      <Toc doc={page.content} />
    </div>
  )
}
