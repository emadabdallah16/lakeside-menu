import React from 'react'
import { Package } from 'lucide-react'

const palette = {
  cola: ['#f9e9e5', '#cd3022', '#fff', 'COLA'],
  chips: ['#fdf2d6', '#ffbb27', '#a03217', 'CHIPS'],
  water: ['#e3f3fa', '#95d5ef', '#1375bf', 'PURE'],
  coffee: ['#f2eae0', '#553526', '#f6d295', 'BREW'],
  bar: ['#ece8fc', '#6540aa', '#fce4ac', 'Milk'],
  juice: ['#fff1db', '#fa9337', '#276633', 'OJ'],
  soda: ['#e4f4e4', '#439b5e', '#fbffac', 'Fizz'],
  oats: ['#f8edcf', '#d78a52', '#fcecd3', 'OATS'],
}

export default function Product({ id }) {
  if (!palette[id])
    return (
      <span className="thumb">
        <Package size={25} />
      </span>
    )
  const [bg, body, ink, title] = palette[id]
  const bag = id === 'chips' || id === 'bar'
  const bottle = id === 'water' || id === 'juice'
  return (
    <span className="thumb" style={{ background: bg }}>
      <svg width="42" height="46" viewBox="0 0 48 54" aria-hidden="true">
        <ellipse cx="24" cy="49" rx="13" ry="2.3" fill="#000" opacity=".1" />
        <g
          transform={
            id === 'bar'
              ? 'rotate(24 24 28) scale(.76 1) translate(7 0)'
              : id === 'chips'
                ? 'rotate(-8 24 27)'
                : ''
          }
        >
          {bottle ? (
            <>
              <rect x="18" y="3" width="12" height="6" rx="2" fill={ink} />
              <path
                d="M19 9H29C28 15 36 15 35 23L34 36Q37 50 31 50H17Q11 50 14 36L13 23C12 15 20 15 19 9"
                fill={body}
              />
              <path d="M13 21H35V35H13Z" fill="white" />
              <path d="M14 18H34M14 38H34M14 43H34M14 46H34" stroke={ink} opacity=".4" />
            </>
          ) : bag ? (
            <>
              <path d="M7 7H41Q37 24 41 48H7Q11 25 7 7" fill={body} />
              <path d="M7 9H41M7 46H41" stroke={ink} opacity=".5" strokeWidth="2" />
              {id === 'chips' && (
                <>
                  <circle cx="24" cy="26" r="12" fill="#fff1ad" />
                  <path d="M10 23Q24 17 38 23L37 30Q24 26 11 31Z" fill={ink} />
                </>
              )}
              {id === 'bar' && <path d="M9 36L39 30L40 44H8" fill="#5e3020" />}
            </>
          ) : (
            <>
              <rect x="13" y="6" width="22" height="43" rx="4" fill="#a7afac" />
              <path d="M13 8H35L38 13V43L35 47H13L10 43V13Z" fill={body} />
              <path d="M14 7H34M14 48H34" stroke="white" strokeWidth="1.5" />
              {id === 'cola' ? (
                <path d="M10 34C24 29 27 42 38 32Q31 43 23 39T10 34" fill="white" />
              ) : (
                <>
                  <path d="M13 18H35M13 34H35" stroke={ink} />
                  <circle cx="24" cy="39" r="2" fill={ink} />
                </>
              )}
            </>
          )}
          <path d="M15 14V43" stroke="white" strokeWidth="3" opacity=".22" />
          <path d="M34 13V44" stroke="#391b0b" strokeWidth="3" opacity=".12" />
          <text
            x="24"
            y={id === 'chips' ? 27 : 29}
            textAnchor="middle"
            fontSize={bottle ? 6 : 8}
            fill={id === 'chips' ? 'white' : ink}
            fontWeight="1000"
            fontStyle="italic"
            transform="rotate(-9 24 27)"
          >
            {title}
          </text>
        </g>
      </svg>
    </span>
  )
}
