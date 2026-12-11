// Firestore 읽기·쓰기. 기존 앱과 같은 컬렉션·필드를 그대로 씁니다.
// users / categories / pages (+ pages/{id}/history) / pageContents / images
import {
  addDoc, Bytes, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp,
  setDoc, Timestamp, updateDoc, where, writeBatch, FirestoreError,
} from 'firebase/firestore'
import { auth, db, FIRST_ADMINS } from './firebase'
import { parseContent, plainText, sanitizeDoc } from './content'

export class AppError extends Error {}
export const MAX_IMAGE = 900 * 1024
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

async function run(fn) {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof AppError) throw e
    if (e instanceof FirestoreError) {
      if (e.code === 'permission-denied') throw new AppError('이 작업을 할 권한이 없습니다')
      if (e.code === 'unavailable') throw new AppError('인터넷 연결을 확인해 주세요')
      if (e.code === 'resource-exhausted') throw new AppError('오늘 사용할 수 있는 양을 넘었습니다. 내일 다시 시도해 주세요')
    }
    console.error(e)
    throw new AppError('요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요')
  }
}

let me = null
export const setMe = (u) => { me = u }
function actor() {
  const email = auth.currentUser?.email
  if (!me || !email) throw new AppError('로그인이 필요합니다')
  return { email, name: me.name || email, role: me.role }
}

const iso = (v) => (v instanceof Timestamp ? v.toDate().toISOString() : null)
const now = () => serverTimestamp()

function toUser(uid, d) {
  return {
    uid, email: d.email, name: d.name ?? '', photoUrl: d.photoUrl ?? null, role: d.role ?? null,
    status: d.status ?? 'pending', createdAt: iso(d.createdAt) ?? new Date().toISOString(),
    approvedBy: d.approvedBy ?? null, approvedAt: iso(d.approvedAt),
  }
}
function toPageSummary(id, d) {
  return {
    id, categoryId: d.categoryId, title: d.title, order: d.order ?? 0, status: d.status ?? 'draft',
    updatedAt: iso(d.updatedAt) ?? new Date().toISOString(), updatedByName: d.updatedByName ?? '',
    plainText: d.plainText ?? '',
  }
}

async function ensureMe(fbUser) {
  const ref = doc(db, 'users', fbUser.uid)
  const snap = await getDoc(ref)
  const email = fbUser.email ?? ''
  const first = fbUser.emailVerified && FIRST_ADMINS.includes(email.toLowerCase())
  if (!snap.exists()) {
    await setDoc(ref, {
      email, name: (fbUser.displayName ?? '').slice(0, 100), photoUrl: fbUser.photoURL ?? null,
      role: first ? 'admin' : null, status: first ? 'approved' : 'pending', createdAt: now(),
      approvedBy: first ? '첫 관리자 설정' : null, approvedAt: null,
    })
  } else if (first) {
    const d = snap.data()
    if (d.status !== 'approved' || d.role !== 'admin') await updateDoc(ref, { status: 'approved', role: 'admin' })
  }
  return toUser(fbUser.uid, (await getDoc(ref)).data())
}

async function getPage(id) {
  const [p, c] = await Promise.all([getDoc(doc(db, 'pages', id)), getDoc(doc(db, 'pageContents', id))])
  if (!p.exists()) throw new AppError('페이지를 찾을 수 없습니다')
  const d = p.data()
  return {
    ...toPageSummary(id, d), content: parseContent(c.data()?.contentJson), references: d.references ?? [],
    createdBy: d.createdBy, createdAt: iso(d.createdAt) ?? '', updatedBy: d.updatedBy,
    reviewedBy: d.reviewedBy ?? null, reviewedByName: d.reviewedByName ?? null, reviewedAt: iso(d.reviewedAt),
    lastVerifiedAt: d.lastVerifiedAt ?? null, source: d.source ?? null,
  }
}

async function nextOrder(categoryId) {
  const s = await getDocs(query(collection(db, 'pages'), where('categoryId', '==', categoryId)))
  return s.docs.reduce((m, d) => Math.max(m, d.data().order ?? 0), -1) + 1
}

async function savePage(old, input) {
  const a = actor()
  const content = sanitizeDoc(input.content)
  // 사무원이 검토완료 페이지를 고치면 다시 검토요청 상태로
  const status = old.status === 'reviewed' && a.role === 'staff' ? 'review_requested' : old.status
  const b = writeBatch(db)
  b.set(doc(collection(db, 'pages', old.id, 'history')), {
    savedAt: Timestamp.fromDate(new Date(old.updatedAt)), savedBy: old.updatedBy, savedByName: old.updatedByName,
    title: old.title, contentJson: JSON.stringify(old.content), references: old.references, status: old.status,
    recordedBy: a.email, recordedAt: now(),
  })
  b.update(doc(db, 'pages', old.id), {
    categoryId: input.categoryId, title: input.title.trim(), order: input.order ?? old.order, status,
    plainText: plainText(content), references: input.references, lastVerifiedAt: input.lastVerifiedAt,
    updatedBy: a.email, updatedByName: a.name, updatedAt: now(),
  })
  b.set(doc(db, 'pageContents', old.id), { contentJson: JSON.stringify(content), updatedAt: now() })
  await b.commit()
  return getPage(old.id)
}

function toHistory(id, d) {
  return {
    id, savedAt: iso(d.savedAt) ?? '', savedBy: d.savedBy, savedByName: d.savedByName ?? '', title: d.title,
    content: parseContent(d.contentJson), references: d.references ?? [], status: d.status,
  }
}

const norm = (s) => s.toLowerCase().replace(/\s+/g, '')
export function search(pages, q, limit = 50) {
  const words = q.split(/\s+/).filter(Boolean)
  const keys = words.map(norm)
  if (!keys.length) return []
  const hits = []
  for (const p of pages) {
    const t = norm(p.title), b = norm(p.plainText)
    if (!keys.every((k) => t.includes(k) || b.includes(k))) continue
    const score = keys.reduce((s, k) => s + (t.includes(k) ? 10 : 0) + b.split(k).length - 1, 0)
    hits.push([score, p])
  }
  hits.sort((x, y) => y[0] - x[0])
  return hits.slice(0, limit).map(([, p]) => ({ ...p, snippet: snippet(p.plainText, words) }))
}
function snippet(text, words) {
  const low = text.toLowerCase()
  let i = -1
  for (const w of words) if ((i = low.indexOf(w.toLowerCase())) >= 0) break
  if (i < 0) return text.slice(0, 120).replace(/\n/g, ' ')
  const s = Math.max(0, i - 60), e = Math.min(text.length, i + 60)
  return (s > 0 ? '…' : '') + text.slice(s, e).replace(/\n/g, ' ') + (e < text.length ? '…' : '')
}

export const api = {
  ensureMe: (u) => run(() => ensureMe(u)),
  users: () => run(async () => (await getDocs(collection(db, 'users'))).docs.map((d) => toUser(d.id, d.data()))),
  updateUser: (uid, patch) => run(async () => {
    const ref = doc(db, 'users', uid)
    const cur = (await getDoc(ref)).data()
    const next = { ...patch }
    const status = patch.status ?? cur?.status
    const role = patch.role ?? cur?.role
    if (status === 'approved' && !role) throw new AppError('승인할 때는 권한을 함께 정해 주세요')
    if (patch.status === 'approved' && cur?.status !== 'approved') Object.assign(next, { approvedBy: actor().email, approvedAt: now() })
    await updateDoc(ref, next)
    return toUser(uid, (await getDoc(ref)).data())
  }),
  categories: () => run(async () => (await getDocs(collection(db, 'categories'))).docs
    .map((d) => ({ id: d.id, name: d.data().name, order: d.data().order ?? 0 }))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))),
  createCategory: (name, order) => run(async () => ({ id: (await addDoc(collection(db, 'categories'), { name, order })).id, name, order })),
  updateCategory: (id, name, order) => run(async () => { await setDoc(doc(db, 'categories', id), { name, order }); return { id, name, order } }),
  deleteCategory: (id) => run(async () => {
    const s = await getDocs(query(collection(db, 'pages'), where('categoryId', '==', id)))
    if (!s.empty) throw new AppError('페이지가 남아 있는 분류는 지울 수 없습니다. 페이지를 먼저 옮기거나 지워 주세요')
    await deleteDoc(doc(db, 'categories', id))
  }),
  pages: () => run(async () => (await getDocs(collection(db, 'pages'))).docs.map((d) => toPageSummary(d.id, d.data()))),
  page: (id) => run(() => getPage(id)),
  createPage: (input) => run(async () => {
    const a = actor()
    const content = sanitizeDoc(input.content)
    const ref = doc(collection(db, 'pages'))
    const b = writeBatch(db)
    b.set(ref, {
      categoryId: input.categoryId, title: input.title.trim(), order: input.order ?? (await nextOrder(input.categoryId)),
      status: 'draft', plainText: plainText(content), references: input.references, lastVerifiedAt: input.lastVerifiedAt,
      createdBy: a.email, createdAt: now(), updatedBy: a.email, updatedByName: a.name, updatedAt: now(),
      reviewedBy: null, reviewedByName: null, reviewedAt: null, source: null,
    })
    b.set(doc(db, 'pageContents', ref.id), { contentJson: JSON.stringify(content), updatedAt: now() })
    await b.commit()
    return getPage(ref.id)
  }),
  updatePage: (id, input) => run(async () => savePage(await getPage(id), input)),
  setStatus: (id, status) => run(async () => {
    const a = actor()
    const patch = { status, updatedBy: a.email, updatedByName: a.name, updatedAt: now() }
    if (status === 'reviewed') Object.assign(patch, { reviewedBy: a.email, reviewedByName: a.name, reviewedAt: now() })
    await updateDoc(doc(db, 'pages', id), patch)
    return getPage(id)
  }),
  deletePage: (id) => run(async () => {
    const h = await getDocs(collection(db, 'pages', id, 'history'))
    const b = writeBatch(db)
    h.docs.forEach((d) => b.delete(d.ref))
    b.delete(doc(db, 'pageContents', id))
    b.delete(doc(db, 'pages', id))
    await b.commit()
  }),
  history: (id) => run(async () => (await getDocs(collection(db, 'pages', id, 'history'))).docs
    .map((d) => toHistory(d.id, d.data())).sort((a, b) => b.savedAt.localeCompare(a.savedAt))),
  restore: (id, historyId) => run(async () => {
    const [cur, h] = await Promise.all([getPage(id), getDoc(doc(db, 'pages', id, 'history', historyId))])
    if (!h.exists()) throw new AppError('이력을 찾을 수 없습니다')
    const v = toHistory(h.id, h.data())
    return savePage(cur, { categoryId: cur.categoryId, title: v.title, content: v.content, references: v.references, lastVerifiedAt: cur.lastVerifiedAt })
  }),
  uploadImage: (file) => run(async () => {
    if (!IMAGE_TYPES.includes(file.type)) throw new AppError('PNG, JPG, GIF, WEBP 이미지만 올릴 수 있습니다')
    if (file.size > MAX_IMAGE) throw new AppError(`이미지가 너무 큽니다 (${Math.round(file.size / 1024)}KB). 900KB 이하로 줄여서 다시 올려 주세요`)
    const a = actor()
    const ref = await addDoc(collection(db, 'images'), {
      data: Bytes.fromUint8Array(new Uint8Array(await file.arrayBuffer())), contentType: file.type, size: file.size,
      createdBy: a.email, createdAt: now(),
    })
    return { imageId: ref.id }
  }),
  importFile: (file, onProgress) => run(async () => {
    const a = actor()
    const cats = new Map((await api.categories()).map((c) => [c.name, c.id]))
    let order = cats.size
    for (const name of file.categories) if (!cats.has(name)) cats.set(name, (await api.createCategory(name, order++)).id)
    const exists = new Set((await api.pages()).map((p) => `${p.categoryId}\0${p.title}`))
    let created = 0, skipped = 0
    for (const [i, pg] of file.pages.entries()) {
      const categoryId = cats.get(pg.category)
      if (exists.has(`${categoryId}\0${pg.title}`)) skipped++
      else {
        const content = sanitizeDoc(pg.content)
        const ref = doc(collection(db, 'pages'))
        const b = writeBatch(db)
        b.set(ref, {
          categoryId, title: pg.title, order: pg.order, status: 'review_requested', plainText: plainText(content),
          references: (pg.references ?? []).filter((r) => !r.url || /^https?:\/\//.test(r.url)), lastVerifiedAt: null,
          createdBy: a.email, createdAt: now(), updatedBy: a.email, updatedByName: `${a.name} (엑셀 가져오기)`, updatedAt: now(),
          reviewedBy: null, reviewedByName: null, reviewedAt: null,
          source: { sheet: String(pg.source?.sheet ?? ''), columns: String(pg.source?.columns ?? '') },
        })
        b.set(doc(db, 'pageContents', ref.id), { contentJson: JSON.stringify(content), updatedAt: now() })
        await b.commit()
        created++
      }
      onProgress?.(i + 1, file.pages.length)
    }
    return { created, skipped }
  }),
}

const imageCache = new Map()
export function imageUrl(id) {
  let p = imageCache.get(id)
  if (!p) {
    p = run(async () => {
      const s = await getDoc(doc(db, 'images', id))
      if (!s.exists()) throw new AppError('이미지를 찾을 수 없습니다')
      const d = s.data()
      if (!IMAGE_TYPES.includes(d.contentType)) throw new AppError('이미지 형식이 올바르지 않습니다')
      return URL.createObjectURL(new Blob([d.data.toUint8Array()], { type: d.contentType }))
    })
    p.catch(() => imageCache.delete(id))
    imageCache.set(id, p)
  }
  return p
}
