import { useEffect, useMemo, useRef, useState } from 'react'

import { CardItem } from '../components/CardItem'
import { CategoryNumber } from '../components/CategoryNumber'

import { FloatingBlock } from '../components/FloatingBlock'

import { HangCatScroll } from '../components/HangCatScroll'

import { HomeNavOutline } from '../components/OutlineList'

import { SearchDialog } from '../components/SearchDialog'

import { HomeHeader } from '../components/HomeHeader'

import { HomeCategoryNav, scrollToHomeAnchor } from '../components/HomeCategoryNav'

import type { NavCard, NavCategory } from '../types'

import { getAppPath, getPublicFilePath } from '../utils/prefix'

import { countCardsInCategories, filterCardsByKeyword } from '../utils/siteSearch'



const categoryBadgeColors = [
  '#5b8def', '#e07c4a', '#4ecdc4', '#c77dff', '#f4a261', '#2ec4b6', '#e76f8a', '#7b9acc', '#84cc16', '#f59e0b',
  '#06b6d4', '#a78bfa', '#fb7185', '#34d399', '#60a5fa', '#f472b6', '#38bdf8', '#fbbf24', '#818cf8', '#2dd4bf',
]



interface HomeProps {

  isDark: boolean

  onToggleTheme: () => void

}



export function Home({ isDark, onToggleTheme }: HomeProps) {

  const [cardData, setCardData] = useState<NavCategory[]>([])

  const [navOutlineOpen, setNavOutlineOpen] = useState(false)

  const [searchDialogOpen, setSearchDialogOpen] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const searchTriggerRef = useRef<HTMLElement | null>(null)

  const [siteSearchKeyword, setSiteSearchKeyword] = useState('')



  useEffect(() => {

    fetch(getPublicFilePath('/datas/data.json'))

      .then((response) => response.json())

      .then((data) => setCardData(data))

      .catch((error) => console.error('加载卡片数据失败:', error))

  }, [])



  const indexedCategories = useMemo(() => cardData.map((category, order) => ({
    ...category,
    order,
  })), [cardData])

  const displayCardData = useMemo(() => filterCardsByKeyword(indexedCategories, siteSearchKeyword), [indexedCategories, siteSearchKeyword])

  const totalCardCount = countCardsInCategories(displayCardData)

  const isSiteSearchActive = siteSearchKeyword.trim().length > 0 && displayCardData.length > 0

  const isSiteSearchEmpty = siteSearchKeyword.trim().length > 0 && displayCardData.length === 0



  function scrollToNav(navId: string) {
    scrollToHomeAnchor(navId)
    setNavOutlineOpen(false)
  }

  function openSearchDialog() {
    searchTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setSearchDialogOpen(true)
  }

  function closeSearchDialog() {
    setSearchDialogOpen(false)
    searchTriggerRef.current?.focus({ preventScroll: true })
  }

  function clearSiteSearch() {
    setSearchInput('')
    setSiteSearchKeyword('')
  }



  function handleCardClick(card: NavCard) {

    if (card.link.endsWith('.md')) {

      const path = card.link.replace(/^\.?\//, '').replace(/^datas\//, '').replace(/\.md$/i, '')

      window.open(getAppPath(`/datas/${path}`), '_blank', 'noopener,noreferrer')

      return

    }

    window.open(card.link, '_blank', 'noopener,noreferrer')

  }



  return (

    <div className="home-container home-container--category-nav">

      <div className="app-layout home-layout">
        <div className="home-main">
          <HomeHeader categoryCount={displayCardData.length} siteCount={totalCardCount} onOpenSearch={openSearchDialog} />

          <main className="main-content">
            {isSiteSearchActive && (

              <p className="site-search-summary glass-surface">

                站内搜索「<span className="site-search-keyword">{siteSearchKeyword}</span>」， 共找到 <strong>{totalCardCount}</strong> 个卡片

                <button type="button" className="site-search-clear" onClick={clearSiteSearch}>

                  清除

                </button>

              </p>

            )}

            {isSiteSearchEmpty && (

              <p className="site-search-empty glass-surface">

                未找到标题包含「{siteSearchKeyword}」的卡片

                <button type="button" className="site-search-clear" onClick={clearSiteSearch}>

                  清除搜索

                </button>

              </p>

            )}



            <HomeCategoryNav categories={displayCardData} />
            <div className="card-grid">

              {displayCardData.map((category, index) => {
                const accent = categoryBadgeColors[index % categoryBadgeColors.length]
                const { order } = category

                return (

                  <section key={order} id={`nav-category-${index}`} className="friend-group" aria-labelledby={`nav-category-title-${index}`} style={{ '--category-accent': accent } as React.CSSProperties}>

                    <div className="friend-group-header">
                      <h2 id={`nav-category-title-${index}`} className="friend-group-title">
                        <CategoryNumber index={index} />
                        <span>{category.title}</span>
                      </h2>
                      <span className="friend-group-badge">{category.menu?.length || 0} sites</span>
                    </div>

                    <div className="friend-grid">

                      {(category.menu || []).map((item, itemIndex) => (

                        <div key={item.name} id={`nav-item-${index}-${itemIndex}`} className="card-nav-anchor" style={{ '--stagger': itemIndex } as React.CSSProperties}>

                          <CardItem card={item} onClick={handleCardClick} />

                        </div>

                      ))}

                    </div>

                  </section>

                )
              })}

            </div>

            <HangCatScroll />
          </main>
        </div>
      </div>



      <FloatingBlock
        isDark={isDark}
        navEnabled={displayCardData.length > 0}
        onToggleTheme={onToggleTheme}
        onOpenSearch={openSearchDialog}
        onOpenNav={() => setNavOutlineOpen(true)}
      />

      <SearchDialog

        open={searchDialogOpen}

        onClose={closeSearchDialog}
        value={searchInput}
        onValueChange={setSearchInput}

        onSiteSearch={(keyword) => {

          setSiteSearchKeyword(keyword)

          if (keyword) {
            const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
            window.scrollTo({ top: 0, behavior: reduceMotion ? 'instant' : 'smooth' })
          }

        }}

      />

      {navOutlineOpen && <div className={`home-nav-mask${isDark ? ' is-dark' : ''}`} onClick={() => setNavOutlineOpen(false)} />}

      <HomeNavOutline categories={displayCardData} open={navOutlineOpen} isDark={isDark} onClose={() => setNavOutlineOpen(false)} onSelect={scrollToNav} />

    </div>

  )

}


