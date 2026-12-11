import { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import { extensions } from './extensions'
import { api } from '../api'
import { HIGHLIGHT_COLORS } from '../content'

const imagesOf = (list) => [...(list ?? [])].filter((f) => f.type.startsWith('image/'))

function Btn({ label, title, onClick, active, disabled, className = '' }) {
  return (
    <button type="button" className={`tb-btn${active ? ' active' : ''} ${className}`} title={title ?? label} aria-label={title ?? label}
      aria-pressed={active ? 'true' : undefined} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      {label}
    </button>
  )
}

function HighlightPicker({ editor }) {
  const [open, setOpen] = useState(false)
  const [last, setLast] = useState(() => localStorageGet('hl-color') ?? HIGHLIGHT_COLORS[0].value)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])
  const apply = (color) => {
    setLast(color); localStorageSet('hl-color', color)
    editor.chain().focus().setHighlight({ color }).run()
    setOpen(false)
  }
  return (
    <div className="hl-picker" ref={ref}>
      <button type="button" className={`tb-btn hl-main${editor.isActive('highlight') ? ' active' : ''}`} title="형광펜 칠하기"
        onMouseDown={(e) => e.preventDefault()} onClick={() => apply(last)}>
        <span className="hl-swatch" style={{ background: last }}>가</span> 형광펜
      </button>
      <button type="button" className="tb-btn hl-caret" title="형광펜 색 고르기" aria-label="형광펜 색 고르기" aria-expanded={open}
        onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen(!open)}>▾</button>
      {open && (
        <div className="hl-menu" role="menu">
          {HIGHLIGHT_COLORS.map((c) => (
            <button key={c.value} type="button" role="menuitem" className="hl-color" title={c.name} onMouseDown={(e) => e.preventDefault()} onClick={() => apply(c.value)}>
              <span style={{ background: c.value }} />{c.name}
            </button>
          ))}
          <button type="button" role="menuitem" className="hl-color clear" onMouseDown={(e) => e.preventDefault()}
            onClick={() => { editor.chain().focus().unsetHighlight().run(); setOpen(false) }}>
            <span />지우기
          </button>
        </div>
      )}
    </div>
  )
}

function localStorageGet(k) { try { return localStorage.getItem(k) } catch { return null } }
function localStorageSet(k, v) { try { localStorage.setItem(k, v) } catch { /* 무시 */ } }

function Toolbar({ editor, onImages, uploading }) {
  const file = useRef(null)
  const block = editor.isActive('heading', { level: 2 }) ? 'h2' : editor.isActive('heading', { level: 3 }) ? 'h3' : 'p'
  const setBlock = (v) => {
    const c = editor.chain().focus()
    if (v === 'p') c.setParagraph().run()
    else c.setHeading({ level: v === 'h2' ? 2 : 3 }).run()
  }
  const link = () => {
    const prev = editor.getAttributes('link').href ?? ''
    const url = window.prompt('링크 주소 (https://…)', prev)
    if (url === null) return
    if (!url) return void editor.chain().focus().unsetLink().run()
    if (!/^(https?:|mailto:)/i.test(url)) return void window.alert('http:// 또는 https:// 로 시작하는 주소를 넣어 주세요')
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
  }
  const inTable = editor.isActive('table')
  return (
    <div className="toolbar" role="toolbar" aria-label="편집 도구">
      <div className="tb-group">
        <select className="tb-select" value={block} onChange={(e) => setBlock(e.target.value)} aria-label="문단 모양">
          <option value="p">본문</option>
          <option value="h2">큰 제목</option>
          <option value="h3">작은 제목</option>
        </select>
      </div>
      <div className="tb-group">
        <Btn label={<b>굵게</b>} title="굵게 (Ctrl+B)" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} />
        <HighlightPicker editor={editor} />
        <Btn label={<s>취소선</s>} title="취소선" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()} />
      </div>
      <div className="tb-group">
        <Btn label="• 목록" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} />
        <Btn label="1. 목록" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
        <Btn label="❝ 강조 상자" title="주의·참고 내용을 상자로 감싸기" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
      </div>
      <div className="tb-group">
        <Btn label="🔗 링크" active={editor.isActive('link')} onClick={link} />
        <Btn label={uploading ? '올리는 중…' : '🖼 이미지'} title="캡처 이미지 올리기 (장당 900KB 이하)" disabled={uploading} onClick={() => file.current?.click()} />
        <Btn label="💬 안내 문구" title="거래처에 보낼 문구를 복사 버튼이 있는 상자로 만듭니다" active={editor.isActive('copyBlock')}
          onClick={() => (editor.isActive('copyBlock') ? editor.chain().focus().lift('copyBlock').run() : editor.chain().focus().wrapIn('copyBlock').run())} />
        <Btn label="▦ 표" onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
        <Btn label="― 구분선" onClick={() => editor.chain().focus().setHorizontalRule().run()} />
      </div>
      {inTable && (
        <div className="tb-group">
          <Btn label="행+" title="아래에 행 추가" onClick={() => editor.chain().focus().addRowAfter().run()} />
          <Btn label="행−" title="행 삭제" onClick={() => editor.chain().focus().deleteRow().run()} />
          <Btn label="열+" title="오른쪽에 열 추가" onClick={() => editor.chain().focus().addColumnAfter().run()} />
          <Btn label="열−" title="열 삭제" onClick={() => editor.chain().focus().deleteColumn().run()} />
          <Btn label="표 삭제" className="danger" onClick={() => editor.chain().focus().deleteTable().run()} />
        </div>
      )}
      <div className="tb-group">
        <Btn label="↶" title="실행 취소 (Ctrl+Z)" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()} />
        <Btn label="↷" title="다시 실행 (Ctrl+Y)" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()} />
      </div>
      <input ref={file} type="file" hidden multiple accept="image/png,image/jpeg,image/gif,image/webp"
        onChange={(e) => { onImages(imagesOf(e.target.files)); e.target.value = '' }} />
    </div>
  )
}

export function PageEditor({ initial, onChange }) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(null)
  const edRef = useRef(null)
  const insertImages = async (files, pos) => {
    if (!files.length) return
    setUploading(true); setError(null)
    try {
      for (const f of files) {
        const { imageId } = await api.uploadImage(f)
        const ed = edRef.current
        const node = { type: 'storedImage', attrs: { imageId } }
        if (typeof pos === 'number') ed.chain().insertContentAt(pos, node).run()
        else ed.chain().focus().insertContent(node).run()
      }
    } catch (e) { setError(e.message || '사진을 올리지 못했습니다') } finally { setUploading(false) }
  }
  const editor = useEditor({
    extensions: extensions({ editable: true }),
    content: initial,
    onUpdate: ({ editor }) => onChange(editor.getJSON()),
    editorProps: {
      handlePaste: (_view, e) => {
        const files = imagesOf(e.clipboardData?.files)
        if (!files.length) return false
        e.preventDefault(); insertImages(files); return true
      },
      handleDrop: (view, e) => {
        const files = imagesOf(e.dataTransfer?.files)
        if (!files.length) return false
        e.preventDefault()
        insertImages(files, view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos)
        return true
      },
    },
  })
  edRef.current = editor
  if (!editor) return null
  return (
    <div className="editor">
      <Toolbar editor={editor} onImages={(f) => insertImages(f)} uploading={uploading} />
      {error && <div className="error-text">{error}</div>}
      <EditorContent editor={editor} className="doc doc-edit" />
    </div>
  )
}

// 읽기 화면. onDocChange 가 있으면 '캡처 자리' 에 사진을 바로 올릴 수 있습니다.
export function PageViewer({ content, onDocChange }) {
  const cb = useRef(onDocChange)
  cb.current = onDocChange
  const editor = useEditor({
    extensions: extensions({ editable: false, uploadable: !!onDocChange }),
    content,
    editable: false,
    onUpdate: ({ editor }) => cb.current?.(editor.getJSON()),
  })
  const last = useRef(content)
  useEffect(() => {
    if (!editor || editor.isDestroyed || last.current === content) return
    last.current = content
    queueMicrotask(() => !editor.isDestroyed && editor.commands.setContent(content))
  }, [editor, content])
  // 목차 이동용으로 제목에 id 붙이기
  useEffect(() => {
    if (!editor) return
    const tag = () => editor.view.dom.querySelectorAll('h2, h3').forEach((h, i) => { h.id = `sec-${i}` })
    tag()
    editor.on('transaction', tag)
    return () => editor.off('transaction', tag)
  }, [editor, content])
  return <EditorContent editor={editor} className="doc" />
}
