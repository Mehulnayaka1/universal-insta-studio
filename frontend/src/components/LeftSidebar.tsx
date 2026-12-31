import React, { useMemo, useState } from 'react'
import { LayoutTemplate, Shapes, Palette, Search, Plus, Sparkles } from 'lucide-react'
import { ICONS } from '@/lib/assets/icon-pack'
import { useEditorStore } from '../store/useEditorStore'
import { getCanvixTemplates, SAKHA_TEMPLATES } from '../utils/templateAdapter'

export function LeftSidebar() {
  const [tab, setTab] = useState<'templates' | 'elements' | 'brand'>('templates')
  const [cat, setCat] = useState<string>('All')
  const [query, setQuery] = useState('')

  const {
    teamTemplates,
    loadTemplate,
    addLayer,
    layers,
    palette,
    applyBrandPalette,
    backgroundColor,
    setBackground,
  } = useEditorStore()

  const allTemplates = useMemo(() => {
    return [...teamTemplates, ...SAKHA_TEMPLATES, ...getCanvixTemplates()]
  }, [teamTemplates])

  const categories = useMemo(() => {
    const set = new Set<string>(['All', 'Sakha', 'Scanned Refs'])
    allTemplates.forEach((t) => set.add(t.category))
    return Array.from(set)
  }, [allTemplates])

  const filteredTemplates = useMemo(() => {
    const q = query.trim().toLowerCase()
    return allTemplates
      .filter((t) => (cat === 'All' || t.category === cat) && (!q || t.name.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)))
      .slice(0, 60)
  }, [allTemplates, cat, query])

  const filteredIcons = useMemo(() => {
    const q = query.trim().toLowerCase()
    return ICONS.filter((ic) => !q || ic.name.toLowerCase().includes(q) || ic.tags.some((t) => t.includes(q))).slice(0, 48)
  }, [query])

  return (
    <aside className="w-full lg:w-72 bg-slate-900 border-r border-slate-800 flex flex-col h-full shrink-0">
      <div className="grid grid-cols-3 border-b border-slate-800 text-xs font-medium">
        <button
          onClick={() => setTab('templates')}
          className={`py-2.5 flex items-center justify-center gap-1.5 ${tab === 'templates' ? 'bg-slate-800 text-indigo-400 border-b-2 border-indigo-400' : 'text-slate-400 hover:text-slate-200'}`}
        >
          <LayoutTemplate className="w-3.5 h-3.5" /> Templates
        </button>
        <button
          onClick={() => setTab('elements')}
          className={`py-2.5 flex items-center justify-center gap-1.5 ${tab === 'elements' ? 'bg-slate-800 text-indigo-400 border-b-2 border-indigo-400' : 'text-slate-400 hover:text-slate-200'}`}
        >
          <Shapes className="w-3.5 h-3.5" /> Elements
        </button>
        <button
          onClick={() => setTab('brand')}
          className={`py-2.5 flex items-center justify-center gap-1.5 ${tab === 'brand' ? 'bg-slate-800 text-indigo-400 border-b-2 border-indigo-400' : 'text-slate-400 hover:text-slate-200'}`}
        >
          <Palette className="w-3.5 h-3.5" /> Brand
        </button>
      </div>

      <div className="p-3 flex-1 overflow-y-auto space-y-3">
        {tab !== 'brand' && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tab === 'templates' ? 'Search 368+ templates...' : 'Search 562 icons...'}
              className="w-full bg-slate-950 border border-slate-700 rounded-md pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        )}

        {tab === 'templates' && (
          <>
            <div className="flex flex-wrap gap-1">
              {categories.slice(0, 10).map((c) => (
                <button
                  key={c}
                  onClick={() => setCat(c)}
                  className={`px-2 py-0.5 rounded text-[11px] border ${cat === c ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'}`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {filteredTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  onClick={() => loadTemplate(tpl)}
                  className="group text-left bg-slate-950 border border-slate-800 hover:border-indigo-500 rounded-lg p-2 transition"
                >
                  <div
                    className="h-20 rounded mb-1.5 flex items-center justify-center overflow-hidden border border-white/10"
                    style={{ background: tpl.backgroundColor || '#1e293b' }}
                  >
                    {tpl.thumbnail ? (
                      <img src={tpl.thumbnail} alt={tpl.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="flex gap-1">
                        {tpl.palette.slice(0, 4).map((c, i) => (
                          <span key={i} className="w-3 h-3 rounded-full border border-white/20" style={{ background: c }} />
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="text-[11px] font-medium text-slate-200 truncate">{tpl.name}</div>
                  <div className="text-[10px] text-slate-500 truncate">{tpl.category} • {tpl.width}×{tpl.height}</div>
                </button>
              ))}
            </div>
          </>
        )}

        {tab === 'elements' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() =>
                  addLayer({
                    id: `txt_${Date.now()}`,
                    type: 'text',
                    name: 'Heading',
                    content: 'Add Heading',
                    x: 160,
                    y: 200,
                    w: 600,
                    h: 90,
                    rotation: 0,
                    opacity: 1,
                    zIndex: layers.length + 1,
                    fontSize: 56,
                    fontFamily: 'Poppins',
                    fontWeight: 700,
                    color: palette[0] || '#111111',
                    textAlign: 'left',
                  })
                }
                className="flex items-center gap-1.5 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-md px-2.5 py-2 text-xs"
              >
                <Plus className="w-3.5 h-3.5 text-indigo-400" /> Heading
              </button>
              <button
                onClick={() =>
                  addLayer({
                    id: `photo_${Date.now()}`,
                    type: 'photo',
                    name: 'Photo Frame',
                    x: 200,
                    y: 250,
                    w: 480,
                    h: 480,
                    rotation: 0,
                    opacity: 1,
                    zIndex: layers.length + 1,
                    hasBorder: true,
                    borderColor: '#ffffff',
                    cornerRadius: 12,
                  })
                }
                className="flex items-center gap-1.5 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-md px-2.5 py-2 text-xs"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-400" /> Photo Frame
              </button>
              <button
                onClick={() =>
                  addLayer({
                    id: `btn_${Date.now()}`,
                    type: 'button',
                    name: 'CTA Button',
                    x: 320,
                    y: 780,
                    w: 360,
                    h: 72,
                    rotation: 0,
                    opacity: 1,
                    zIndex: layers.length + 1,
                    fill: palette[1] || '#6366f1',
                    cornerRadius: 36,
                  })
                }
                className="flex items-center gap-1.5 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-md px-2.5 py-2 text-xs"
              >
                <Plus className="w-3.5 h-3.5 text-amber-400" /> CTA Pill
              </button>
              <button
                onClick={() =>
                  addLayer({
                    id: `shape_${Date.now()}`,
                    type: 'shape',
                    name: 'Card Shape',
                    x: 120,
                    y: 120,
                    w: 400,
                    h: 300,
                    rotation: 0,
                    opacity: 0.9,
                    zIndex: layers.length + 1,
                    fill: palette[3] || '#e2e8f0',
                    cornerRadius: 16,
                  })
                }
                className="flex items-center gap-1.5 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-md px-2.5 py-2 text-xs"
              >
                <Plus className="w-3.5 h-3.5 text-sky-400" /> Card Box
              </button>
            </div>

            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Offline ISC Icons (562)</div>
            <div className="grid grid-cols-6 gap-1.5">
              {filteredIcons.map((ic) => (
                <button
                  key={ic.id}
                  title={ic.name}
                  onClick={() =>
                    addLayer({
                      id: `icon_${Date.now()}`,
                      type: 'icon',
                      name: ic.name,
                      x: 420,
                      y: 420,
                      w: 120,
                      h: 120,
                      rotation: 0,
                      opacity: 1,
                      zIndex: layers.length + 1,
                      svgPath: ic.d,
                      fill: palette[0] || '#111111',
                    })
                  }
                  className="p-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded flex items-center justify-center"
                >
                  <svg viewBox="0 0 100 100" className="w-4 h-4 stroke-slate-200 fill-none" strokeWidth="7">
                    <path d={ic.d} />
                  </svg>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'brand' && (
          <div className="space-y-4">
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1.5">Canvas Background</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={backgroundColor}
                  onChange={(e) => setBackground(e.target.value)}
                  className="w-9 h-8 rounded bg-transparent cursor-pointer"
                />
                <span className="text-xs font-mono text-slate-400">{backgroundColor}</span>
                <button
                  onClick={() => setBackground(backgroundColor, null)}
                  className="ml-auto text-[11px] text-rose-400 hover:underline"
                >
                  Clear BG Photo
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1.5">
                Global Brand Palette (edit to swap all matching layers)
              </label>
              <div className="flex gap-2">
                {palette.map((color, idx) => (
                  <input
                    key={idx}
                    type="color"
                    value={color}
                    onChange={(e) => {
                      const next = [...palette]
                      next[idx] = e.target.value
                      applyBrandPalette(next)
                    }}
                    className="w-9 h-9 rounded border border-slate-700 cursor-pointer"
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-400" /> Quick Brand Presets
              </div>
              {[
                { name: 'Sakha Warm Botanical', colors: ['#1f1916', '#a61c1c', '#d97706', '#faf7f2', '#5c4d42'] },
                { name: 'Editorial Magazine', colors: ['#faf7f2', '#e09f5a', '#a61c1c', '#141312', '#a8a29e'] },
                { name: 'Indie Zine Polaroid', colors: ['#241d17', '#9e472a', '#d97706', '#f1e8da', '#5c4d42'] },
                { name: 'Swiss Clean Minimal', colors: ['#141413', '#1d4ed8', '#0284c7', '#fafaf8', '#57534e'] },
                { name: 'Sage Community', colors: ['#1b261d', '#2f5d3a', '#81b29a', '#eef3ea', '#3d5a45'] },
                { name: 'Noir Gallery', colors: ['#f5f5f4', '#d4af37', '#a61c1c', '#171717', '#a3a3a3'] },
              ].map((p) => (
                <button
                  key={p.name}
                  onClick={() => applyBrandPalette(p.colors)}
                  className="w-full flex items-center justify-between bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded px-2.5 py-2 text-xs"
                >
                  <span>{p.name}</span>
                  <div className="flex gap-1">
                    {p.colors.map((c, i) => (
                      <span key={i} className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ background: c }} />
                    ))}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
