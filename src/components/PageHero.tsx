import type { ReactNode } from 'react'
import { APP_CONFIG } from '../config/app'
import { getAppPath } from '../utils/prefix'

interface PageHeroProps {
  description?: string
  linkToHome?: boolean
  className?: string
  children?: ReactNode
}

export function PageHero({ description = APP_CONFIG.SITE_DESCRIPTION, linkToHome = false, className, children }: PageHeroProps) {
  const titleLanguage = APP_CONFIG.SITE_NAME === 'DokiDoki Web' ? 'en' : undefined

  return (
    <header className={className ? 'page-hero ' + className : 'page-hero'}>
      {linkToHome ? (
        <a className="page-hero__brand" href={getAppPath('/')} aria-label={APP_CONFIG.SITE_NAME + ' · 返回首页'}>
          <span className="page-hero__title" lang={titleLanguage}>{APP_CONFIG.SITE_NAME}</span>
        </a>
      ) : (
        <div className="page-hero__brand">
          <h1 className="page-hero__title" lang={titleLanguage}>{APP_CONFIG.SITE_NAME}</h1>
        </div>
      )}
      {description && <p className="page-hero__desc">{description}</p>}
      {children}
    </header>
  )
}
