import { useEffect, useRef, useState } from 'react'
import { Node, mergeAttributes } from '@tiptap/core'
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react'
import { api, imageUrl } from '../api'

export function StoredImg({ imageId, alt, onClick }) {
  const [src, setSrc] = useState(null)
  const [err, setErr] = useState(null)
  useEffect(() => {
    let alive = true
    imageUrl(imageId).then((u) => alive && setSrc(u), (e) => alive && setErr(e.message))
    return () => { alive = false }
  }, [imageId])
  if (err) return <div className="img-placeholder">{err}</div>
  if (!src) return <div className="img-placeholder">이미지 불러오는 중…</div>
  return <img src={src} alt={alt ?? ''} onClick={onClick} />
}

function StoredImageView({ node, editor }) {
  const [big, setBig] = useState(false)
  const id = node.attrs.imageId
  return (
    <NodeViewWrapper className="stored-image" data-drag-handle>
      {id ? <StoredImg imageId={id} alt={node.attrs.alt} onClick={() => !editor.isEditable && setBig(true)} /> : <div className="img-placeholder">이미지 없음</div>}
      {big && id && (
        <div className="lightbox" role="dialog" aria-label="이미지 크게 보기" onClick={() => setBig(false)}>
          <StoredImg imageId={id} alt={node.attrs.alt} />
        </div>
      )}
    </NodeViewWrapper>
  )
}

export const StoredImage = Node.create({
  name: 'storedImage',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      imageId: { default: null, parseHTML: (el) => el.getAttribute('data-image-id'), renderHTML: (a) => ({ 'data-image-id': a.imageId }) },
      alt: { default: null },
    }
  },
  parseHTML() { return [{ tag: 'img[data-image-id]' }] },
  renderHTML({ HTMLAttributes }) { return ['img', HTMLAttributes] },
  addNodeView() { return ReactNodeViewRenderer(StoredImageView) },
})

function ImageSlotView({ node, editor, getPos, extension }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [over, setOver] = useState(false)
  const input = useRef(null)
  const can = !!extension.options.uploadable
  const upload = async (file) => {
    if (!file || busy) return
    setBusy(true); setErr(null)
    try {
      const { imageId } = await api.uploadImage(file)
      const pos = getPos()
      if (typeof pos !== 'number') return
      editor.chain().insertContentAt({ from: pos, to: pos + node.nodeSize }, { type: 'storedImage', attrs: { imageId } }).run()
    } catch (e) { setErr(e.message || '사진을 올리지 못했습니다'); setBusy(false) }
  }
  return (
    <NodeViewWrapper
      className={`image-slot${over ? ' over' : ''}`} contentEditable={false}
      onDragOver={(e) => { if (can) { e.preventDefault(); e.stopPropagation(); setOver(true) } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { if (can) { e.preventDefault(); e.stopPropagation(); setOver(false); upload([...e.dataTransfer.files].find((f) => f.type.startsWith('image/'))) } }}
    >
      <div className="image-slot-label">📷 캡처 자리 — {node.attrs.label}</div>
      {can && (
        <div className="image-slot-actions">
          <button type="button" className="btn small primary" disabled={busy} onClick={() => input.current?.click()}>{busy ? '올리는 중…' : '사진 올리기'}</button>
          <span className="muted small">또는 사진을 여기로 끌어다 놓기 · 장당 900KB 이하</span>
          <input ref={input} type="file" hidden accept="image/png,image/jpeg,image/gif,image/webp" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
        </div>
      )}
      {err && <div className="error-text small">{err}</div>}
    </NodeViewWrapper>
  )
}

export const ImageSlot = Node.create({
  name: 'imageSlot',
  group: 'block',
  atom: true,
  selectable: true,
  addOptions() { return { uploadable: false } },
  addAttributes() { return { label: { default: '' } } },
  parseHTML() { return [{ tag: 'div[data-image-slot]' }] },
  renderHTML({ HTMLAttributes }) { return ['div', mergeAttributes(HTMLAttributes, { 'data-image-slot': '' })] },
  addNodeView() { return ReactNodeViewRenderer(ImageSlotView) },
})

function CopyBlockView({ node }) {
  const [done, setDone] = useState(false)
  const copy = async () => {
    const lines = []
    node.forEach((c) => lines.push(c.textContent))
    await navigator.clipboard.writeText(lines.join('\n'))
    setDone(true); setTimeout(() => setDone(false), 1500)
  }
  return (
    <NodeViewWrapper className="copy-block">
      <div className="copy-block-head" contentEditable={false}>
        <span>💬 {node.attrs.label}</span>
        <button type="button" className="btn small" onClick={copy}>{done ? '복사됨 ✓' : '복사'}</button>
      </div>
      <NodeViewContent className="copy-block-body" />
    </NodeViewWrapper>
  )
}

export const CopyBlock = Node.create({
  name: 'copyBlock',
  group: 'block',
  content: 'paragraph+',
  defining: true,
  addAttributes() { return { label: { default: '거래처 안내 문구' } } },
  parseHTML() { return [{ tag: 'div[data-copy-block]' }] },
  renderHTML({ HTMLAttributes }) { return ['div', mergeAttributes(HTMLAttributes, { 'data-copy-block': '' }), 0] },
  addNodeView() { return ReactNodeViewRenderer(CopyBlockView) },
})
