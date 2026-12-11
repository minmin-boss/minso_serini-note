import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { ROLE, fmt, useCatalog, useMe } from '../state'

const USER_STATUS = { pending: '승인 대기', approved: '승인됨', rejected: '거절됨' }

function UserRow({ user, self, onSaved }) {
  const [role, setRole] = useState(user.role ?? '')
  const [err, setErr] = useState(null)
  const save = async (patch) => { setErr(null); try { onSaved(await api.updateUser(user.uid, patch)) } catch (e) { setErr(e.message || '바꾸지 못했습니다') } }
  return (
    <tr className={user.status === 'pending' ? 'pending' : ''}>
      <td><div>{user.name || '-'}</div><div className="muted small">{user.email}</div></td>
      <td><span className={`badge user-${user.status}`}>{USER_STATUS[user.status]}</span></td>
      <td>
        {self ? (user.role && ROLE[user.role]) : (
          <select value={role} onChange={(e) => { setRole(e.target.value); setErr(null) }} aria-label="권한">
            <option value="">권한 선택</option><option value="staff">사무원</option><option value="reviewer">세무사</option><option value="admin">관리자</option>
          </select>
        )}
      </td>
      <td className="small muted">{fmt(user.createdAt)}</td>
      <td>
        {self ? <span className="muted small">본인</span> : (
          <div className="row">
            {user.status !== 'approved' && <button type="button" className="btn small primary" onClick={() => (role ? save({ status: 'approved', role }) : setErr('권한을 먼저 골라 주세요'))}>승인</button>}
            {user.status === 'approved' && role && role !== user.role && <button type="button" className="btn small" onClick={() => void save({ role })}>권한 저장</button>}
            {user.status !== 'rejected' && <button type="button" className="btn small danger ghost" onClick={() => void save({ status: 'rejected' })}>{user.status === 'approved' ? '사용 중지' : '거절'}</button>}
          </div>
        )}
        {err && <div className="error-text small">{err}</div>}
      </td>
    </tr>
  )
}

export function Users() {
  const me = useMe()
  const [list, setList] = useState(null)
  const [err, setErr] = useState(null)
  useEffect(() => { api.users().then(setList, (e) => setErr(e.message)) }, [])
  if (err) return <div className="content"><p className="error-text">{err}</p></div>
  if (!list) return <div className="content"><p className="muted">불러오는 중…</p></div>
  const order = { pending: 0, approved: 1, rejected: 2 }
  const sorted = [...list].sort((a, b) => order[a.status] - order[b.status] || a.email.localeCompare(b.email))
  return (
    <div className="content wide">
      <h1>사용자 관리</h1>
      <p className="muted">처음 Google 로그인한 사람은 '승인 대기'로 올라옵니다. 권한을 고르고 승인해 주세요. 사무원은 작성·수정, 세무사는 검토완료 표시, 관리자는 사용자·분류 관리까지 할 수 있습니다.</p>
      <div className="table-wrap">
        <table className="grid">
          <thead><tr><th>이름 / 이메일</th><th>상태</th><th>권한</th><th>가입 요청</th><th>처리</th></tr></thead>
          <tbody>{sorted.map((u) => <UserRow key={u.uid} user={u} self={u.uid === me.uid} onSaved={(n) => setList((l) => l.map((x) => (x.uid === n.uid ? n : x)))} />)}</tbody>
        </table>
      </div>
    </div>
  )
}

function CatRow({ cat, pageCount, onDone }) {
  const [name, setName] = useState(cat.name)
  const [order, setOrder] = useState(String(cat.order))
  const [err, setErr] = useState(null)
  const changed = name.trim() !== cat.name || Number(order) !== cat.order
  const save = async () => {
    if (!name.trim()) return setErr('이름을 입력해 주세요')
    try { await api.updateCategory(cat.id, name.trim(), Number(order) || 0); await onDone() } catch (e) { setErr(e.message) }
  }
  const remove = async () => {
    if (!window.confirm(`'${cat.name}' 분류를 지울까요?`)) return
    try { await api.deleteCategory(cat.id); await onDone() } catch (e) { setErr(e.message) }
  }
  return (
    <tr>
      <td><input value={name} onChange={(e) => setName(e.target.value)} aria-label="분류 이름" /></td>
      <td><input type="number" className="num" value={order} onChange={(e) => setOrder(e.target.value)} aria-label="순서" /></td>
      <td>{pageCount}</td>
      <td>
        <div className="row">
          <button type="button" className="btn small primary" disabled={!changed} onClick={() => void save()}>저장</button>
          <button type="button" className="btn small danger ghost" onClick={() => void remove()}>삭제</button>
        </div>
        {err && <div className="error-text small">{err}</div>}
      </td>
    </tr>
  )
}

export function Categories() {
  const { categories, pages, reload } = useCatalog()
  const [name, setName] = useState('')
  const [err, setErr] = useState(null)
  const add = async () => {
    if (!name.trim()) return
    try { await api.createCategory(name.trim(), categories.length ? Math.max(...categories.map((c) => c.order)) + 1 : 0); setName(''); await reload() } catch (e) { setErr(e.message) }
  }
  return (
    <div className="content wide">
      <h1>분류 관리</h1>
      <p className="muted">왼쪽 목차에 보이는 업무 분류입니다. 순서는 숫자가 작을수록 위에 보입니다.</p>
      <div className="table-wrap">
        <table className="grid">
          <thead><tr><th>이름</th><th>순서</th><th>페이지 수</th><th>처리</th></tr></thead>
          <tbody>{categories.map((c) => <CatRow key={`${c.id}-${c.name}-${c.order}`} cat={c} pageCount={pages.filter((p) => p.categoryId === c.id).length} onDone={reload} />)}</tbody>
        </table>
      </div>
      <div className="row">
        <input value={name} onChange={(e) => { setName(e.target.value); setErr(null) }} placeholder="새 분류 이름" aria-label="새 분류 이름" onKeyDown={(e) => e.key === 'Enter' && void add()} />
        <button type="button" className="btn primary" onClick={() => void add()}>추가</button>
      </div>
      {err && <p className="error-text">{err}</p>}
    </div>
  )
}

async function readImport(file) {
  const data = JSON.parse(await file.text())
  if (data?.format !== 'tax-notes-import' || !Array.isArray(data.pages) || !Array.isArray(data.categories))
    throw new Error('가져오기 파일이 아닙니다. importer/output/import.json 을 골라 주세요')
  return data
}

export function Import() {
  const { categories, pages, reload } = useCatalog()
  const [file, setFile] = useState(null)
  const [err, setErr] = useState(null)
  const [progress, setProgress] = useState(null)
  const [result, setResult] = useState(null)
  const pick = async (f) => {
    setErr(null); setResult(null); setFile(null)
    if (!f) return
    try { setFile(await readImport(f)) } catch (e) { setErr(e instanceof SyntaxError ? '파일을 읽지 못했습니다. import.json 이 맞는지 확인해 주세요' : e.message) }
  }
  const have = new Set(pages.map((p) => `${categories.find((c) => c.id === p.categoryId)?.name}\0${p.title}`))
  const dup = file ? file.pages.filter((p) => have.has(`${p.category}\0${p.title}`)).length : 0
  const newCats = file ? file.categories.filter((n) => !categories.some((c) => c.name === n)) : []
  const go = async () => {
    setErr(null); setProgress([0, file.pages.length])
    try { setResult(await api.importFile(file, (a, b) => setProgress([a, b]))); await reload() } catch (e) { setErr(e.message || '가져오지 못했습니다') } finally { setProgress(null) }
  }
  return (
    <div className="content wide">
      <h1>엑셀 가져오기</h1>
      <ol className="steps">
        <li>PC에서 <code>python -m importer.run_import</code> 를 실행합니다.</li>
        <li><code>importer\output\preview.html</code> 로 변환 결과를 확인합니다.</li>
        <li>아래에서 <code>importer\output\import.json</code> 을 골라 올립니다.</li>
      </ol>
      <p className="muted small">가져온 페이지는 모두 '검토요청' 상태가 됩니다. 같은 분류·같은 제목의 페이지가 이미 있으면 건너뛰므로 여러 번 올려도 중복되지 않습니다.</p>
      <input type="file" accept=".json,application/json" onChange={(e) => void pick(e.target.files?.[0])} />
      {file && !result && (
        <div className="panel">
          <p>분류 {file.categories.length}개 (새로 만들 분류 {newCats.length}개) · 페이지 {file.pages.length}개 중 <strong>{file.pages.length - dup}개 추가</strong>{dup > 0 && `, ${dup}개는 이미 있어서 건너뜀`}</p>
          {newCats.length > 0 && <p className="muted small">새 분류: {newCats.join(', ')}</p>}
          <button type="button" className="btn primary" disabled={!!progress} onClick={() => void go()}>{progress ? `올리는 중… ${progress[0]}/${progress[1]}` : '가져오기'}</button>
        </div>
      )}
      {result && <p className="notice ok">페이지 {result.created}개를 추가했습니다{result.skipped > 0 && ` (${result.skipped}개 건너뜀)`}. <Link to="/">홈으로</Link></p>}
      {err && <p className="error-text">{err}</p>}
    </div>
  )
}
