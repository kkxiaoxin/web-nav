import { ComponentProps, HTMLAttributes, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '@iconify/react'
import ReactMarkdown from 'react-markdown'
import { Light as SyntaxHighlighter } from 'react-syntax-highlighter'
import bash from 'react-syntax-highlighter/dist/esm/languages/hljs/bash'
import css from 'react-syntax-highlighter/dist/esm/languages/hljs/css'
import dockerfile from 'react-syntax-highlighter/dist/esm/languages/hljs/dockerfile'
import java from 'react-syntax-highlighter/dist/esm/languages/hljs/java'
import javascript from 'react-syntax-highlighter/dist/esm/languages/hljs/javascript'
import json from 'react-syntax-highlighter/dist/esm/languages/hljs/json'
import markdown from 'react-syntax-highlighter/dist/esm/languages/hljs/markdown'
import nginx from 'react-syntax-highlighter/dist/esm/languages/hljs/nginx'
import python from 'react-syntax-highlighter/dist/esm/languages/hljs/python'
import sql from 'react-syntax-highlighter/dist/esm/languages/hljs/sql'
import typescript from 'react-syntax-highlighter/dist/esm/languages/hljs/typescript'
import xml from 'react-syntax-highlighter/dist/esm/languages/hljs/xml'
import yaml from 'react-syntax-highlighter/dist/esm/languages/hljs/yaml'
import { atomOneDark } from 'react-syntax-highlighter/dist/esm/styles/hljs'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize from 'rehype-sanitize'
import remarkGfm from 'remark-gfm'
import { FloatingBlock } from '../components/FloatingBlock'
import { MobileOutlineButton } from '../components/MobileOutlineButton'
import { MarkdownOutline } from '../components/OutlineList'
import { PageHero } from '../components/PageHero'
import { APP_CONFIG } from '../config/app'
import type { HeadingItem, NavCategory } from '../types'
import { copyText } from '../utils/clipboard'
import { getPublicFilePath, isExternalUrl } from '../utils/prefix'

interface MarkdownViewerProps {
  path: string
  isDark: boolean
  onToggleTheme: () => void
}

SyntaxHighlighter.registerLanguage('bash', bash)
SyntaxHighlighter.registerLanguage('sh', bash)
SyntaxHighlighter.registerLanguage('shell', bash)
SyntaxHighlighter.registerLanguage('css', css)
SyntaxHighlighter.registerLanguage('docker', dockerfile)
SyntaxHighlighter.registerLanguage('dockerfile', dockerfile)
SyntaxHighlighter.registerLanguage('java', java)
SyntaxHighlighter.registerLanguage('javascript', javascript)
SyntaxHighlighter.registerLanguage('js', javascript)
SyntaxHighlighter.registerLanguage('json', json)
SyntaxHighlighter.registerLanguage('jsx', javascript)
SyntaxHighlighter.registerLanguage('markdown', markdown)
SyntaxHighlighter.registerLanguage('md', markdown)
SyntaxHighlighter.registerLanguage('html', xml)
SyntaxHighlighter.registerLanguage('xml', xml)
SyntaxHighlighter.registerLanguage('nginx', nginx)
SyntaxHighlighter.registerLanguage('python', python)
SyntaxHighlighter.registerLanguage('py', python)
SyntaxHighlighter.registerLanguage('sql', sql)
SyntaxHighlighter.registerLanguage('typescript', typescript)
SyntaxHighlighter.registerLanguage('ts', typescript)
SyntaxHighlighter.registerLanguage('tsx', typescript)
SyntaxHighlighter.registerLanguage('yaml', yaml)
SyntaxHighlighter.registerLanguage('yml', yaml)

function generateHeadingId(text: string, index: number) {
  const cleanText = text.trim().replace(/\s+/g, '-').replace(/[^\u4e00-\u9fa5a-zA-Z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '').substring(0, 50)
  return `heading-${index}-${cleanText || 'untitled'}`
}

const NARROW_OUTLINE_QUERY = '(max-width: 1200px)'
const HEADING_SCROLL_OFFSET = 32

function ignoreAction() {}

function resolveMarkdownPath(path: string) {
  const parts = String(path || '').split('/').filter(Boolean)
  if (!parts.length || parts.some((part) => part === '.' || part === '..')) throw new Error('文档路径无效')
  return `/datas/${parts.join('/')}.md`
}

function normalizeMarkdownImage(src: string | undefined, markdownPath: string) {
  if (!src || isExternalUrl(src) || src.startsWith('data:')) return src
  if (src.startsWith('/')) return getPublicFilePath(src)
  const markdownDir = markdownPath.split('/').slice(0, -1).join('/')
  const resolvedPath = new URL(src, `https://local${markdownDir}/`).pathname
  return getPublicFilePath(resolvedPath)
}

type MarkdownHeadingProps = HTMLAttributes<HTMLHeadingElement> & { node?: unknown }
type HeadingLevel = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'

function MarkdownHeading({ level, children, node: _node, ...props }: MarkdownHeadingProps & { level: HeadingLevel }) {
  const Heading = level
  return <Heading {...props}><Icon className="markdown-heading-icon" icon="fa7-solid:book" aria-hidden="true" />{children}</Heading>
}

function MarkdownH1(props: MarkdownHeadingProps) {
  return <MarkdownHeading level="h1" {...props} />
}

function MarkdownH2(props: MarkdownHeadingProps) {
  return <MarkdownHeading level="h2" {...props} />
}

function MarkdownH3(props: MarkdownHeadingProps) {
  return <MarkdownHeading level="h3" {...props} />
}

function MarkdownH4(props: MarkdownHeadingProps) {
  return <MarkdownHeading level="h4" {...props} />
}

function MarkdownH5(props: MarkdownHeadingProps) {
  return <MarkdownHeading level="h5" {...props} />
}

function MarkdownH6(props: MarkdownHeadingProps) {
  return <MarkdownHeading level="h6" {...props} />
}

function CodeCopyButton({ codeText }: { codeText: string }) {
  const [copied, setCopied] = useState(false)
  const resetTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current)
    }
  }, [])

  async function handleCopy() {
    try {
      const copySucceeded = await copyText(codeText)
      if (!copySucceeded) console.warn('复制可能未成功')
      setCopied(true)
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current)
      resetTimerRef.current = window.setTimeout(() => {
        setCopied(false)
        resetTimerRef.current = null
      }, 2000)
    } catch (err) {
      console.error('复制失败:', err)
    }
  }

  return (
    <button className={`copy-btn${copied ? ' copied' : ''}`} type="button" title="复制代码" onClick={handleCopy}>
      {copied ? '已复制' : '复制'}
    </button>
  )
}

export function MarkdownViewer({ path, isDark, onToggleTheme }: MarkdownViewerProps) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [markdownContent, setMarkdownContent] = useState('')
  const [documentName, setDocumentName] = useState('')
  const [headings, setHeadings] = useState<HeadingItem[]>([])
  const [activeHeadingId, setActiveHeadingId] = useState('')
  const [mobileOutlineOpen, setMobileOutlineOpen] = useState(false)
  const [isNarrowOutline, setIsNarrowOutline] = useState(() => window.matchMedia(NARROW_OUTLINE_QUERY).matches)
  const articleRef = useRef<HTMLElement>(null)
  const displayTitle = documentName || path.split('/').filter(Boolean).pop() || 'Markdown 文档'

  useEffect(() => {
    document.title = `${displayTitle} · ${APP_CONFIG.TITLE}`
    return () => {
      document.title = APP_CONFIG.TITLE
    }
  }, [displayTitle])
  const markdownPath = useMemo(() => {
    try {
      return resolveMarkdownPath(path)
    } catch {
      return ''
    }
  }, [path])

  useEffect(() => {
    if (!markdownPath) return
    const controller = new AbortController()
    setDocumentName('')
    fetch(getPublicFilePath('/datas/data.json'), { signal: controller.signal })
      .then((response) => response.ok ? response.json() as Promise<NavCategory[]> : [])
      .then((categories) => {
        const card = categories.flatMap((category) => category.menu ?? [])
          .find(({ link }) => '/' + link.replace(/^\.?\//, '') === markdownPath)
        if (!controller.signal.aborted && card) setDocumentName(card.name)
      })
      .catch(() => { /* Standalone documents use their filename. */ })
    return () => controller.abort()
  }, [markdownPath])

  useEffect(() => {
    async function loadMarkdown() {
      try {
        setLoading(true)
        setError(null)
        const resolvedPath = resolveMarkdownPath(path)
        const response = await fetch(getPublicFilePath(resolvedPath))
        if (!response.ok) throw new Error('文档不存在或加载失败')
        setMarkdownContent(await response.text())
      } catch (err) {
        setError(err instanceof Error ? err.message : '加载Markdown文档失败')
      } finally {
        setLoading(false)
      }
    }
    loadMarkdown()
  }, [path])

  useEffect(() => {
    if (loading || error || !articleRef.current) {
      setHeadings([])
      setActiveHeadingId('')
      return
    }

    const frameId = window.requestAnimationFrame(() => {
      if (!articleRef.current) return
      const stack: HeadingItem[] = []
      const nextHeadings: HeadingItem[] = []
      const headingElements = Array.from(articleRef.current.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6'))

      headingElements.forEach((element, index) => {
        const level = Number(element.tagName.slice(1))
        const text = element.textContent?.trim() || ''
        if (!text) return

        const id = generateHeadingId(text, index)
        element.id = id
        while (stack.length && stack[stack.length - 1].level >= level) stack.pop()
        const parent = stack[stack.length - 1] || null
        const heading: HeadingItem = { id, text, level, parentId: parent ? parent.id : null, hasChildren: false }
        if (parent) parent.hasChildren = true
        stack.push(heading)
        nextHeadings.push(heading)
      })

      setHeadings(nextHeadings)
      setActiveHeadingId(nextHeadings[0]?.id || '')
    })

    return () => window.cancelAnimationFrame(frameId)
  }, [error, loading, markdownContent])

  useEffect(() => {
    const onWindowScroll = () => {
      if (!headings.length) return
      if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 50) {
        setActiveHeadingId(headings[headings.length - 1].id)
        return
      }
      let activeHeading = headings[0]
      for (const heading of headings) {
        const el = document.getElementById(heading.id)
        if (!el) continue
        if (el.getBoundingClientRect().top <= HEADING_SCROLL_OFFSET + 4) activeHeading = heading
        else break
      }
      setActiveHeadingId(activeHeading.id)
    }
    onWindowScroll()
    window.addEventListener('scroll', onWindowScroll, { passive: true })
    return () => window.removeEventListener('scroll', onWindowScroll)
  }, [headings])

  useEffect(() => {
    const narrow = window.matchMedia(NARROW_OUTLINE_QUERY)
    const updateLayout = () => {
      setIsNarrowOutline(narrow.matches)
      if (!narrow.matches) setMobileOutlineOpen(false)
    }
    updateLayout()
    narrow.addEventListener('change', updateLayout)
    return () => narrow.removeEventListener('change', updateLayout)
  }, [])

  function closeMobileOutline() {
    setMobileOutlineOpen(false)
    window.requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.mobile-outline-button:not(.home-nav-fab)')?.focus({ preventScroll: true }))
  }

  function scrollToHeading(headingId: string) {
    const el = document.getElementById(headingId)
    if (!el) return
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    setActiveHeadingId(headingId)
    setMobileOutlineOpen(false)
    el.tabIndex = -1
    el.focus({ preventScroll: true })
    const top = el.getBoundingClientRect().top + window.scrollY - HEADING_SCROLL_OFFSET
    window.scrollTo({ top, behavior })
  }

  const components: ComponentProps<typeof ReactMarkdown>['components'] = {
    h1: MarkdownH1,
    h2: MarkdownH2,
    h3: MarkdownH3,
    h4: MarkdownH4,
    h5: MarkdownH5,
    h6: MarkdownH6,
    img({ src, alt }) {
      return <img src={normalizeMarkdownImage(src, markdownPath)} alt={alt || ''} />
    },
    pre({ children }) {
      return <>{children}</>
    },
    code(props) {
      const { className, children, node: _node, style: codeStyle, ...rest } = props
      const inline = !className
      if (inline) return <code className={className} {...rest}>{children}</code>
      const language = /language-(\w+)/.exec(className || '')?.[1] || ''
      const codeText = String(children).replace(/\n$/, '')
      const lineNumbers = codeText.split('\n').map((_, index) => index + 1)
      return (
        <div className="code-block-shell">
          <div className="code-block-header">
            <div className="mac-dots">
              <div className="mac-dot red"></div>
              <div className="mac-dot yellow"></div>
              <div className="mac-dot green"></div>
            </div>
            {language && <div className="lang-label">{language}</div>}
            <div className="code-toolbar">
              <CodeCopyButton codeText={codeText} />
            </div>
          </div>
          <div className="code-scroll-layout">
            <div className="code-line-numbers" aria-hidden="true">
              {lineNumbers.map((lineNumber) => <span key={lineNumber}>{lineNumber}</span>)}
            </div>
            <SyntaxHighlighter
              className="code-highlighter"
              language={language || 'text'}
              style={atomOneDark}
              customStyle={{ margin: 0, padding: '16px 16px 16px 14px', background: 'var(--doc-code-bg)', fontFamily: 'LXGW WenKai, sans-serif', textShadow: 'none' }}
              codeTagProps={{ ...rest, className, style: { ...codeStyle, fontFamily: 'LXGW WenKai, sans-serif', textShadow: 'none' } }}
            >
              {codeText}
            </SyntaxHighlighter>
          </div>
        </div>
      )
    }
  }

  const hasOutline = !loading && !error && headings.length > 0

  return (
    <div className={`vitepress-container${mobileOutlineOpen ? ' is-outline-open' : ''}`}>
      <PageHero linkToHome className="page-hero--doc" description="🍃Markdown Documentation🎯" />

      <div className="vitepress-main">
        <div className="doc-titlebar">
          <h1 id="doc-title" className="doc-titlebar__title">{displayTitle}</h1>
        </div>

        <main className="vitepress-content" aria-labelledby="doc-title">
          {loading ? (
            <div className="loading-state glass-panel" role="status">
              <div className="spinner" aria-hidden="true" />
              <p>加载中...</p>
            </div>
          ) : error ? (
            <div className="error-state glass-panel" role="alert"><p>{error}</p></div>
          ) : (
            <div className="content-wrapper">
              <article ref={articleRef} className="vitepress-doc markdown-body">
                <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitize]} components={components}>
                  {markdownContent}
                </ReactMarkdown>
              </article>
            </div>
          )}
        </main>

        {hasOutline && !isNarrowOutline && (
          <div className="outline-anchor">
            <MarkdownOutline headings={headings} activeHeadingId={activeHeadingId} onSelect={scrollToHeading} />
          </div>
        )}
      </div>

      <FloatingBlock
        isDark={isDark}
        navEnabled={false}
        searchEnabled={false}
        positionKey="markdown-floating"
        onToggleTheme={onToggleTheme}
        onOpenSearch={ignoreAction}
        onOpenNav={ignoreAction}
      />

      {hasOutline && isNarrowOutline && !mobileOutlineOpen && <MobileOutlineButton positionKey="markdown" onOpen={() => setMobileOutlineOpen(true)} />}
      {hasOutline && isNarrowOutline && mobileOutlineOpen && createPortal(
        <>
          <div className="mobile-outline-mask" onClick={closeMobileOutline} />
          <MarkdownOutline headings={headings} activeHeadingId={activeHeadingId} onSelect={scrollToHeading} onClose={closeMobileOutline} />
        </>,
        document.body,
      )}
    </div>
  )
}
