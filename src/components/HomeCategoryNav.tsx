import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'

import type { NavCategory } from '../types'
import { CategoryNumber } from './CategoryNumber'

const NAV_ID = 'category-nav'
const SECTION_ID_PREFIX = 'nav-category-'
const CHIP_REVEAL_PADDING = 16
const DRAG_THRESHOLD = 4
const HEADING_LOOKAHEAD = 56
const SCROLL_EPSILON = 2

function getMaxScrollTop() {
  const root = document.scrollingElement ?? document.documentElement
  return Math.max(0, root.scrollHeight - root.clientHeight)
}

export function scrollToHomeAnchor(id: string) {
  const target = document.getElementById(id)
  if (!target) return
  const scrollMargin = Number.parseFloat(window.getComputedStyle(target).scrollMarginTop) || 0
  const top = Math.min(getMaxScrollTop(), Math.max(0,
    target.getBoundingClientRect().top + window.scrollY - scrollMargin,
  ))
  window.scrollTo({ top, behavior: prefersReducedMotion() ? 'instant' : 'smooth' })
  return top
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

interface CategoryNavProps {
  categories: NavCategory[]
}

interface PendingTarget {
  top: number
  expiresAt: number
  arrived: boolean
}

interface DragState {
  pointerId: number
  startX: number
  startLeft: number
  moved: boolean
}

export function HomeCategoryNav({ categories }: CategoryNavProps) {
  const navRef = useRef<HTMLElement | null>(null)
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const chipRefs = useRef<Array<HTMLAnchorElement | null>>([])
  const pendingRef = useRef<PendingTarget | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const draggedRef = useRef(false)
  const suppressClickUntilRef = useRef(0)
  const [activeIndex, setActiveIndex] = useState(0)
  const [isStuck, setIsStuck] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [isScrollable, setIsScrollable] = useState(false)
  const [overflow, setOverflow] = useState({ start: false, end: false })

  const itemCount = categories.length

  useEffect(() => {
    const nav = navRef.current
    if (!nav) return
    const sections = categories.map((_, index) => document.getElementById(`${SECTION_ID_PREFIX}${index}`))
    const root = document.documentElement
    pendingRef.current = null
    let frame = 0

    const sync = () => {
      frame = 0
      const navRect = nav.getBoundingClientRect()
      const stickyTop = Number.parseFloat(window.getComputedStyle(nav).top) || 0
      // Update before the clicked-category lock can return early during a jump.
      setIsStuck(navRect.top <= stickyTop + 1)
      const scrollY = window.scrollY
      const maxScrollTop = getMaxScrollTop()
      const pending = pendingRef.current
      if (pending) {
        // Keep the clicked category selected if multiple targets share the same bottom-clamped destination.
        const atTarget = Math.abs(scrollY - Math.min(maxScrollTop, pending.top)) <= SCROLL_EPSILON
        if (atTarget) {
          pending.arrived = true
          return
        }
        if (!pending.arrived && performance.now() < pending.expiresAt) return
        pendingRef.current = null
      }

      let next = 0
      // Switch when the heading is readable below the bar, not when it touches the jump offset.
      const readingLine = Math.min(window.innerHeight, Math.max(0, navRect.bottom) + HEADING_LOOKAHEAD)
      for (let index = 0; index < sections.length; index += 1) {
        const section = sections[index]
        if (section && section.getBoundingClientRect().top <= readingLine) next = index
      }
      if (maxScrollTop > SCROLL_EPSILON && scrollY >= maxScrollTop - SCROLL_EPSILON) next = sections.length - 1
      setActiveIndex(next)
    }
    const request = () => {
      if (!frame) frame = window.requestAnimationFrame(sync)
    }
    const observer = new ResizeObserver(() => {
      root.style.setProperty('--category-nav-height', `${nav.offsetHeight}px`)
      request()
    })
    root.style.setProperty('--category-nav-height', `${nav.offsetHeight}px`)
    observer.observe(nav)
    if (nav.parentElement) observer.observe(nav.parentElement)
    sync()
    window.addEventListener('scroll', request, { passive: true })
    window.addEventListener('resize', request)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--category-nav-height')
      window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', request)
      window.removeEventListener('resize', request)
    }
  }, [categories])

  // 横向溢出检测：决定两端渐隐提示与拖拽光标
  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const sync = () => {
      const max = scroller.scrollWidth - scroller.clientWidth
      const scrollable = max > 4
      setIsScrollable(scrollable)
      setOverflow({
        start: scrollable && scroller.scrollLeft > 2,
        end: scrollable && scroller.scrollLeft < max - 2
      })
    }
    sync()
    scroller.addEventListener('scroll', sync, { passive: true })
    const observer = new ResizeObserver(sync)
    observer.observe(scroller)
    window.addEventListener('resize', sync)
    return () => {
      scroller.removeEventListener('scroll', sync)
      observer.disconnect()
      window.removeEventListener('resize', sync)
    }
  }, [itemCount])

  // 标题过多时，鼠标滚轮在分类栏内转为横向滚动（到边缘后继续滚动页面）
  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return
      const max = scroller.scrollWidth - scroller.clientWidth
      if (max <= 4) return
      // 只有横向滚轮/触控板横滑（或 Shift+滚轮）才拦截，纵向滚动仍然交给页面
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY)
      if (!horizontal && !event.shiftKey) return
      const delta = horizontal ? event.deltaX : event.deltaY
      if (!delta) return
      const next = Math.min(max, Math.max(0, scroller.scrollLeft + delta))
      if (next === scroller.scrollLeft) return
      event.preventDefault()
      scroller.scrollLeft = next
    }
    scroller.addEventListener('wheel', onWheel, { passive: false })
    return () => scroller.removeEventListener('wheel', onWheel)
  }, [itemCount])

  // 当前分类始终留在可视区域内：标题过多时自动跟随
  useEffect(() => {
    const scroller = scrollerRef.current
    const chip = chipRefs.current[activeIndex]
    if (!scroller || !chip) return
    const scrollerRect = scroller.getBoundingClientRect()
    const chipRect = chip.getBoundingClientRect()
    const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth'
    if (chipRect.left < scrollerRect.left + CHIP_REVEAL_PADDING) {
      scroller.scrollTo({ left: scroller.scrollLeft + chipRect.left - scrollerRect.left - CHIP_REVEAL_PADDING, behavior })
    } else if (chipRect.right > scrollerRect.right - CHIP_REVEAL_PADDING) {
      scroller.scrollTo({ left: scroller.scrollLeft + chipRect.right - scrollerRect.right + CHIP_REVEAL_PADDING, behavior })
    }
  }, [activeIndex])

  // 用户主动滚动时立即解除点击锁定，避免高亮卡在跳转目标上
  useEffect(() => {
    const clear = () => {
      pendingRef.current = null
    }
    window.addEventListener('wheel', clear, { passive: true })
    window.addEventListener('touchstart', clear, { passive: true })
    return () => {
      window.removeEventListener('wheel', clear)
      window.removeEventListener('touchstart', clear)
    }
  }, [])

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    // 新的按下动作意味着上一次的“拖拽后抑制点击”窗口结束
    suppressClickUntilRef.current = 0
    draggedRef.current = false
    const scroller = scrollerRef.current
    if (!scroller || scroller.scrollWidth - scroller.clientWidth < DRAG_THRESHOLD) return
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startLeft: scroller.scrollLeft, moved: false }
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const state = dragRef.current
    const scroller = scrollerRef.current
    if (!state || !scroller || state.pointerId !== event.pointerId) return
    const delta = event.clientX - state.startX
    if (!state.moved) {
      if (Math.abs(delta) < DRAG_THRESHOLD) return
      state.moved = true
      scroller.setPointerCapture(event.pointerId)
      draggedRef.current = true
      setIsDragging(true)
    }
    scroller.scrollLeft = state.startLeft - delta
  }

  function endDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const state = dragRef.current
    if (!state || state.pointerId !== event.pointerId) return
    dragRef.current = null
    setIsDragging(false)
    const scroller = scrollerRef.current
    if (scroller?.hasPointerCapture(event.pointerId)) scroller.releasePointerCapture(event.pointerId)
    // 拖拽结束后紧随其后的 click 不应被当成点击跳转
    if (state.moved) suppressClickUntilRef.current = performance.now() + 160
    draggedRef.current = false
  }

  function isClickSuppressed() {
    return draggedRef.current || performance.now() < suppressClickUntilRef.current
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    const current = chipRefs.current.findIndex((chip) => chip === document.activeElement)
    if (current < 0) return
    const nextIndex = event.key === 'ArrowRight' ? Math.min(itemCount - 1, current + 1) : Math.max(0, current - 1)
    chipRefs.current[nextIndex]?.focus()
    event.preventDefault()
  }

  if (!itemCount) return null

  return (
    <nav id={NAV_ID} ref={navRef} className={`category-nav${isStuck ? ' is-stuck' : ''}`} aria-label="分类导航">
      <div className="category-nav__inner">
        <div
          ref={scrollerRef}
          className={`category-nav__scroller${isScrollable ? ' is-scrollable' : ''}${isDragging ? ' is-dragging' : ''}${overflow.start ? ' can-scroll-start' : ''}${overflow.end ? ' can-scroll-end' : ''}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onPointerLeave={(event) => {
            if (!dragRef.current?.moved) endDrag(event)
          }}
          onLostPointerCapture={endDrag}
          onKeyDown={handleKeyDown}
          onClickCapture={(event) => {
            if (!isClickSuppressed()) return
            event.preventDefault()
            event.stopPropagation()
          }}
        >
          {categories.map((category, index) => {
            const isActive = index === activeIndex
            return (
              <a
                key={`${index}-${category.title}`}
                ref={(node) => {
                  chipRefs.current[index] = node
                }}
                className={`category-nav__chip${isActive ? ' is-active' : ''}`}
                href={`#${SECTION_ID_PREFIX}${index}`}
                draggable={false}
                title={category.title}
                aria-current={isActive ? 'location' : undefined}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
                  event.preventDefault()
                  const top = scrollToHomeAnchor(`${SECTION_ID_PREFIX}${index}`)
                  if (top === undefined) return
                  pendingRef.current = {
                    top, expiresAt: performance.now() + 1600,
                    arrived: Math.abs(window.scrollY - top) <= SCROLL_EPSILON,
                  }
                  setActiveIndex(index)
                }}
              >
                <CategoryNumber index={index} />
                <span className="category-nav__label">{category.title}</span>
                <span className="category-nav__count">{category.menu?.length ?? 0}</span>
              </a>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
