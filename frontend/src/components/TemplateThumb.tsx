import type { StudioTemplate } from '../types/editor'

export function TemplateThumb({ tpl }: { tpl: StudioTemplate }) {
  if (tpl.thumbnail) {
    return <img src={tpl.thumbnail} alt={tpl.name} className="w-full h-full object-cover" />
  }

  const w = tpl.width || 1080
  const h = tpl.height || 1080
  const layers = [...(tpl.layers || [])].sort((a, b) => a.zIndex - b.zIndex).slice(0, 14)

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="xMidYMid meet"
      className="w-full h-full"
      style={{ background: tpl.backgroundColor || '#ffffff' }}
    >
      <rect width={w} height={h} fill={tpl.backgroundColor || '#ffffff'} />
      {layers.map((l) => {
        if (l.type === 'photo' || l.type === 'logo') {
          return (
            <g key={l.id} transform={`rotate(${l.rotation || 0} ${l.x + l.w / 2} ${l.y + l.h / 2})`}>
              <rect
                x={l.x}
                y={l.y}
                width={l.w}
                height={l.h}
                rx={l.cornerRadius || 12}
                fill="#cbd5e1"
                stroke={l.borderColor || '#94a3b8'}
                strokeWidth={Math.max(4, w * 0.008)}
              />
              <path
                d={`M${l.x + l.w * 0.2} ${l.y + l.h * 0.72} L${l.x + l.w * 0.42} ${l.y + l.h * 0.45} L${l.x + l.w * 0.62} ${l.y + l.h * 0.64} L${l.x + l.w * 0.76} ${l.y + l.h * 0.50} L${l.x + l.w * 0.85} ${l.y + l.h * 0.72} Z`}
                fill="#94a3b8"
              />
            </g>
          )
        }
        if (l.type === 'text') {
          const fs = Math.max(22, (l.fontSize || 36) * 1.05)
          const textX = l.textAlign === 'center' ? l.x + l.w / 2 : l.x
          const anchor = l.textAlign === 'center' ? 'middle' : 'start'
          return (
            <text
              key={l.id}
              x={textX}
              y={l.y + fs}
              fontSize={fs}
              fontFamily={l.fontFamily || 'sans-serif'}
              fontWeight={l.fontWeight === 700 ? 'bold' : 'normal'}
              fill={l.color || '#111111'}
              textAnchor={anchor}
            >
              {(l.content || 'Text').split('\n')[0].slice(0, 26)}
            </text>
          )
        }
        if (l.shape === 'circle') {
          return (
            <ellipse
              key={l.id}
              cx={l.x + l.w / 2}
              cy={l.y + l.h / 2}
              rx={l.w / 2}
              ry={l.h / 2}
              fill={l.fill || '#cbd5e1'}
              opacity={l.opacity ?? 1}
            />
          )
        }
        return (
          <rect
            key={l.id}
            x={l.x}
            y={l.y}
            width={l.w}
            height={l.h}
            rx={l.cornerRadius || 0}
            fill={l.fill || '#cbd5e1'}
            opacity={l.opacity ?? 1}
          />
        )
      })}
    </svg>
  )
}
