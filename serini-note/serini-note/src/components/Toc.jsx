import { useEffect, useState } from 'react'
import { outline } from '../content'

// 오른쪽 "이 페이지 목차". 스크롤 위치에 맞춰 지금 읽는 곳을 표시합니다.
export default function Toc({ doc }) {
  const items = outline(doc)
  const [active, setActive] = useState(0)
  useEffect(() => {
    if (!items.length) return
    const onScroll = () => {
      let cur = 0
      items.forEach((_, i) => {
        const el = document.getElementById(`sec-${i}`)
        if (el && el.getBoundingClientRect().top < 140) cur = i
      })
      setActive(cur)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [items.length])
  if (items.length < 2) return null
  const go = (i) => {
    const el = document.getElementById(`sec-${i}`)
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 84, behavior: 'smooth' })
  }
  return (
    <nav className="toc" aria-label="이 페이지 목차">
      <div className="toc-title">이 페이지 목차</div>
      <ul>
        {items.map((it, i) => (
          <li key={i} className={`lv${it.level}${i === active ? ' active' : ''}`}>
            <button type="button" onClick={() => go(i)}>{it.text}</button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
