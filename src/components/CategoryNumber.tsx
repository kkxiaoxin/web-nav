import type { CSSProperties } from 'react'

const categoryNumberColors = [
  '#286ab5', '#9a6100', '#08786f', '#5550b6',
  '#497629', '#ad511b', '#196f96', '#777019',
]

export function CategoryNumber({ index }: { index: number }) {
  const color = categoryNumberColors[index % categoryNumberColors.length]
  const style = { '--category-number-color': color } as CSSProperties

  return (
    <span className="category-number" style={style} aria-hidden="true">
      {String(index + 1).padStart(2, '0')}
    </span>
  )
}
