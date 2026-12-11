// 페이지 본문(Tiptap JSON)을 저장 전에 정리하고, 검색용 글자를 뽑는 도구
// 기존 앱과 같은 형식을 유지합니다. 형광펜 색(color)만 새로 허용합니다.

export const HIGHLIGHT_COLORS = [
  { name: '노랑', value: '#fff1a8' },
  { name: '초록', value: '#c8f0cf' },
  { name: '파랑', value: '#cfe4ff' },
  { name: '분홍', value: '#ffd5e5' },
  { name: '주황', value: '#ffdcb5' },
  { name: '보라', value: '#e3d7ff' },
]
const COLOR_SET = new Set(HIGHLIGHT_COLORS.map((c) => c.value))

const NODE_ATTRS = {
  doc: [], paragraph: [], text: [], heading: ['level'], bulletList: [], orderedList: ['start'],
  listItem: [], blockquote: [], hardBreak: [], horizontalRule: [], table: [], tableRow: [],
  tableCell: ['colspan', 'rowspan', 'colwidth'], tableHeader: ['colspan', 'rowspan', 'colwidth'],
  storedImage: ['imageId', 'alt'], imageSlot: ['label'], copyBlock: ['label'],
}
const MARKS = new Set(['bold', 'italic', 'strike', 'code', 'highlight', 'link'])
const IMAGE_ID = /^[A-Za-z0-9]{1,40}$/
const SAFE_URL = /^(https?:|mailto:)/i

function cleanMarks(marks) {
  const out = []
  for (const m of marks ?? []) {
    if (!m?.type || !MARKS.has(m.type)) continue
    if (m.type === 'link') {
      const href = m.attrs?.href
      if (typeof href === 'string' && SAFE_URL.test(href)) out.push({ type: 'link', attrs: { href } })
    } else if (m.type === 'highlight') {
      const color = m.attrs?.color
      out.push(COLOR_SET.has(color) ? { type: 'highlight', attrs: { color } } : { type: 'highlight' })
    } else out.push({ type: m.type })
  }
  return out.length ? out : undefined
}

function cleanNode(n, depth) {
  if (depth > 50 || !n || typeof n.type !== 'string' || !(n.type in NODE_ATTRS)) return null
  const out = { type: n.type }
  if (n.type === 'text') {
    if (typeof n.text !== 'string' || !n.text) return null
    out.text = n.text
    const marks = cleanMarks(n.marks)
    if (marks) out.marks = marks
    return out
  }
  const allowed = NODE_ATTRS[n.type]
  if (n.attrs && allowed.length) {
    const attrs = {}
    for (const k of allowed) if (k in n.attrs) attrs[k] = n.attrs[k]
    if (n.type === 'heading' && ![1, 2, 3].includes(attrs.level)) attrs.level = 2
    if (n.type === 'storedImage' && !(typeof attrs.imageId === 'string' && IMAGE_ID.test(attrs.imageId))) return null
    out.attrs = attrs
  } else if (n.type === 'storedImage') return null
  if (Array.isArray(n.content)) out.content = n.content.map((c) => cleanNode(c, depth + 1)).filter(Boolean)
  return out
}

export const EMPTY_DOC = { type: 'doc', content: [{ type: 'paragraph' }] }

export function sanitizeDoc(doc) {
  const d = cleanNode(doc, 0)
  return !d || d.type !== 'doc' ? EMPTY_DOC : d
}

const BLOCKS = new Set(['paragraph', 'heading', 'listItem', 'tableRow', 'blockquote', 'copyBlock'])
export function plainText(doc) {
  const out = []
  const walk = (n) => {
    if (n.type === 'text') return void out.push(n.text ?? '')
    if (n.type === 'hardBreak') return void out.push('\n')
    for (const c of n.content ?? []) walk(c)
    if (n.type === 'tableCell' || n.type === 'tableHeader') out.push(' ')
    else if (BLOCKS.has(n.type)) out.push('\n')
  }
  walk(doc)
  return out.join('').replace(/\n{2,}/g, '\n').trim()
}

// 엑셀에서 가져온 "[캡처 자리 — …]" 문단을 사진 올리기 상자로 바꿈
const SLOT = /^\[캡처 자리 — (.+)\]$/
function slotify(n) {
  if (n.type === 'paragraph' && n.content?.length === 1) {
    const t = n.content[0]
    const m = t.type === 'text' ? SLOT.exec(t.text ?? '') : null
    if (m) return { type: 'imageSlot', attrs: { label: m[1] } }
  }
  return n.content ? { ...n, content: n.content.map(slotify) } : n
}

export function parseContent(json) {
  try {
    return slotify(sanitizeDoc(JSON.parse(json ?? '')))
  } catch {
    return EMPTY_DOC
  }
}

// 본문에서 목차(h2, h3) 뽑기
export function outline(doc) {
  const out = []
  ;(doc?.content ?? []).forEach((n) => {
    if (n.type === 'heading' && (n.attrs?.level === 2 || n.attrs?.level === 3)) {
      const text = (n.content ?? []).map((c) => c.text ?? '').join('').trim()
      if (text) out.push({ level: n.attrs.level, text })
    }
  })
  return out
}
