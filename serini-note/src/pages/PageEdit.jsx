import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { EMPTY_DOC } from '../content'
import { PageEditor } from '../editor/Editor'
import { today, useCatalog, useMe } from '../state'

const REF_DEFAULT = {
  law: { kind: 'law', official: true, title: '', detail: '', effectiveDate: null, url: 'https://www.law.go.kr/' },
  ruling: { kind: 'ruling', official: true, title: '', detail: '', effectiveDate: null, url: 'https://taxlaw.nts.go.kr/' },
  link: { kind: 'link', official: false, title: '', detail: '', effectiveDate: null, url: '' },
}
const REF_HINT = {
  law: { title: '법령명 (예: 법인세법)', detail: '조·항·호 (예: 제27조의2 제1항)' },
  ruling: { title: '문서번호 (예: 서면-2024-법인-0000)', detail: '요지' },
  link: { title: '링크 제목', detail: '메모' },
}

function RefsEditor({ refs, onChange }) {
  const set = (i, patch) => onChange(refs.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  return (
    <section className="panel">
      <h3>📚 근거·참고</h3>
      <p className="muted small">법령은 국가법령정보센터, 예규·심판례는 국세법령정보시스템에서 확인한 내용을 적어 주세요. 블로그·카페 등은 '공식' 체크를 풀어 비공식으로 표시합니다.</p>
      {refs.map((r, i) => (
        <div className="ref-row" key={i}>
          <select value={r.kind} onChange={(e) => set(i, { kind: e.target.value })} aria-label="종류">
            <option value="law">법령</option><option value="ruling">예규·심판례</option><option value="link">링크</option>
          </select>
          <label className="check"><input type="checkbox" checked={r.official} onChange={(e) => set(i, { official: e.target.checked })} />공식</label>
          <input value={r.title} onChange={(e) => set(i, { title: e.target.value })} placeholder={REF_HINT[r.kind].title} aria-label="제목" />
          <input value={r.detail} onChange={(e) => set(i, { detail: e.target.value })} placeholder={REF_HINT[r.kind].detail} aria-label="세부" />
          {r.kind === 'law' && <input type="date" value={r.effectiveDate ?? ''} onChange={(e) => set(i, { effectiveDate: e.target.value || null })} aria-label="시행일" title="시행일" />}
          <input value={r.url ?? ''} onChange={(e) => set(i, { url: e.target.value || null })} placeholder="https://" aria-label="링크" />
          <button type="button" className="btn small ghost" onClick={() => onChange(refs.filter((_, j) => j !== i))}>삭제</button>
        </div>
      ))}
      <div className="row">
        <button type="button" className="btn small" onClick={() => onChange([...refs, { ...REF_DEFAULT.law }])}>+ 법령</button>
        <button type="button" className="btn small" onClick={() => onChange([...refs, { ...REF_DEFAULT.ruling }])}>+ 예규·심판례</button>
        <button type="button" className="btn small" onClick={() => onChange([...refs, { ...REF_DEFAULT.link }])}>+ 링크</button>
      </div>
    </section>
  )
}

function Edit() {
  const { pageId } = useParams()
  const [params] = useSearchParams()
  const me = useMe()
  const nav = useNavigate()
  const { categories, reload } = useCatalog()
  const [page, setPage] = useState(null)
  const [ready, setReady] = useState(!pageId)
  const [title, setTitle] = useState('')
  const [cat, setCat] = useState(params.get('categoryId') ?? '')
  const [refs, setRefs] = useState([])
  const [verified, setVerified] = useState(null)
  const content = useRef(EMPTY_DOC)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState(null)

  useEffect(() => {
    if (!pageId) return
    api.page(pageId).then((p) => {
      setPage(p); setTitle(p.title); setCat(p.categoryId); setRefs(p.references); setVerified(p.lastVerifiedAt)
      content.current = p.content; setReady(true)
    }, (e) => setErr(e.message))
  }, [pageId])
  useEffect(() => { if (!cat && categories.length) setCat(categories[0].id) }, [categories, cat])
  useEffect(() => {
    if (!dirty) return
    const h = (e) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const touch = () => setDirty(true)
  const save = async () => {
    if (!title.trim()) return setErr('제목을 입력해 주세요')
    if (!cat) return setErr('업무 분류를 골라 주세요')
    if (refs.find((r) => r.url && !/^https?:\/\//.test(r.url))) return setErr('근거·참고의 링크는 http:// 또는 https:// 로 시작해야 합니다')
    setSaving(true); setErr(null)
    const input = {
      categoryId: cat, title, content: content.current, references: refs.filter((r) => r.title.trim() || r.url),
      lastVerifiedAt: verified, order: page && page.categoryId === cat ? page.order : null,
    }
    try {
      const saved = pageId ? await api.updatePage(pageId, input) : await api.createPage(input)
      setDirty(false); await reload(); nav(`/p/${saved.id}`)
    } catch (e) { setErr(e.message || '저장하지 못했습니다'); setSaving(false) }
  }
  const cancel = () => { if (dirty && !window.confirm('저장하지 않은 내용이 있습니다. 나갈까요?')) return; nav(pageId ? `/p/${pageId}` : '/') }

  if (err && !ready) return <div className="content"><p className="error-text">{err}</p></div>
  if (!ready) return <div className="content"><p className="muted">불러오는 중…</p></div>
  return (
    <div className="content wide edit-page">
      <div className="edit-head">
        <input className="title-input" value={title} onChange={(e) => { setTitle(e.target.value); touch() }} placeholder="페이지 제목" aria-label="페이지 제목" />
        <select value={cat} onChange={(e) => { setCat(e.target.value); touch() }} aria-label="업무 분류">
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      {page?.status === 'reviewed' && me.role === 'staff' && (
        <p className="notice">검토완료된 페이지입니다. 저장하면 '검토요청' 상태로 바뀌어 세무사 검토를 다시 받습니다.</p>
      )}
      <PageEditor initial={content.current} onChange={(d) => { content.current = d; touch() }} />
      <RefsEditor refs={refs} onChange={(r) => { setRefs(r); touch() }} />
      <section className="panel verify-row">
        <label>⚖️ 법령 최신성 확인일 <input type="date" value={verified ?? ''} onChange={(e) => { setVerified(e.target.value || null); touch() }} /></label>
        <button type="button" className="btn small" onClick={() => { setVerified(today()); touch() }}>오늘 확인함</button>
        <span className="muted small">근거 법령의 최신 개정 여부를 원문으로 확인한 날짜입니다.</span>
      </section>
      {err && <p className="error-text">{err}</p>}
      <div className="save-bar">
        <span className="muted small">{dirty ? '● 저장하지 않은 변경 사항이 있습니다' : '변경 사항 없음'}</span>
        <div className="row">
          <button type="button" className="btn" onClick={cancel}>취소</button>
          <button type="button" className="btn primary" disabled={saving} onClick={() => void save()}>{saving ? '저장 중…' : '저장'}</button>
        </div>
      </div>
    </div>
  )
}

export default function PageEdit() {
  const { pageId } = useParams()
  return <Edit key={pageId ?? 'new'} />
}
