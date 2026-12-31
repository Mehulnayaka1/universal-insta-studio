import React, { useMemo, useState } from 'react'
import { LayoutTemplate, Shapes, Type, Palette, Upload, Search, Plus, Sparkles, Archive, RotateCcw, Trash2 } from 'lucide-react'
import { ICONS } from '@/lib/assets/icon-pack'
import { useEditorStore } from '../store/useEditorStore'
import { getCanvixTemplates, SAKHA_TEMPLATES } from '../utils/templateAdapter'
import { TemplateThumb } from './TemplateThumb'

export function LeftSidebar() {
  const [tab, setTab] = useState<'templates' | 'elements' | 'text' | 'brand' | 'uploads'>('templates')
  const [cat, setCat] = useState<string>('All')
  const [query, setQuery] = useState('')

  const {
    teamTemplates,
    setTeamTemplates,
    archivedTemplateIds,
    archiveTemplate,
    restoreTemplate,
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
    set.add('Archived')
    return Array.from(set)
  }, [allTemplates])

  const filteredTemplates = useMemo(() => {
    const q = query.trim().toLowerCase()
    const isArchivedTab = cat === 'Archived'
    return allTemplates
      .filter((t) => {
        const isArch = archivedTemplateIds.includes(t.id)
        if (isArchivedTab) return isArch && (!q || t.name.toLowerCase().includes(q))
        if (isArch) return false
        return (cat === 'All' || t.category === cat) && (!q || t.name.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))
      })
      .slice(0, 60)
  }, [allTemplates, archivedTemplateIds, cat, query])

  const deletePermanently = async (id: string) => {
    try {
      await fetch(`/api/templates/${id}`, { method: 'DELETE' })
      setTeamTemplates(teamTemplates.filter((t) => t.id !== id))
    } catch {
      archiveTemplate(id)
    }
  }

  const filteredIcons = useMemo(() => {
    const q = query.trim().toLowerCase()
    return ICONS.filter((ic) => !q || ic.name.toLowerCase().includes(q) || ic.tags.some((t) => t.includes(q))).slice(0, 48)
  }, [query])

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      addLayer({
        id: `upload_${Date.now()}`,
        type: 'photo',
        name: file.name.slice(0, 18),
        x: 180,
        y: 180,
        w: 480,
        h: 480,
        rotation: 0,
        opacity: 1,
        zIndex: layers.length + 1,
        imageSrc: String(reader.result),
        cornerRadius: 8,
      })
    }
    reader.readAsDataURL(file)
  }

  const navItems = [
    { id: 'templates', label: 'Templates', icon: LayoutTemplate },
    { id: 'elements', label: 'Elements', icon: Shapes },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'brand', label: 'Brand', icon: Palette },
    { id: 'uploads', label: 'Uploads', icon: Upload },
  ] as const

  return (
    <aside className="w-full lg:w-[340px] bg-white border-r border-slate-200 flex h-full shrink-0 text-slate-800">
      {/* Canva-style Far-Left Icon Rail */}
      <div className="w-16 bg-slate-50 border-r border-slate-200 flex flex-col items-center py-3 gap-2 shrink-0">
        {navItems.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`w-12 py-2 rounded-xl flex flex-col items-center gap-1 text-[10px] font-medium transition ${
                active ? 'bg-violet-100 text-violet-700' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>

      {/* Expandable Drawer */}
      <div className="flex-1 p-3 overflow-y-auto space-y-3">
        {(tab === 'templates' || tab === 'elements') && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tab === 'templates' ? 'Search 370+ templates...' : 'Search 562 icons...'}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-violet-500"
            />
          </div>
        )}

        {tab === 'templates' && (
          <>
            <div className="flex flex-wrap gap-1">
              {categories.slice(0, 9).map((c) => (
                <button
                  key={c}
                  onClick={() => setCat(c)}
                  className={`px-2 py-0.5 rounded-full text-[11px] border ${
                    cat === c ? 'bg-violet-600 border-violet-600 text-white' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {filteredTemplates.map((tpl) => {
                const isArch = archivedTemplateIds.includes(tpl.id)
                return (
                  <div
                    key={tpl.id}
                    className="group relative text-left bg-white border border-slate-200 hover:border-violet-500 rounded-xl p-1.5 transition shadow-2xs"
                  >
                    <button onClick={() => loadTemplate(tpl)} className="w-full text-left">
                      <div className="aspect-[4/3] rounded-lg mb-1.5 overflow-hidden border border-slate-100 bg-slate-50">
                        <TemplateThumb tpl={tpl} />
                      </div>
                      <div className="text-[11px] font-medium text-slate-800 truncate">{tpl.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{tpl.category}</div>
                    </button>
                    <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition">
                      {isArch ? (
                        <button
                          onClick={(e) => { e.stopPropagation(); restoreTemplate(tpl.id) }}
                          title="Restore template"
                          className="p-1 rounded bg-white/95 border border-slate-200 text-emerald-600 hover:bg-emerald-50 shadow-xs"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      ) : (
                        <button
                          onClick={(e) => { e.stopPropagation(); archiveTemplate(tpl.id) }}
                          title="Archive template"
                          className="p-1 rounded bg-white/95 border border-slate-200 text-slate-600 hover:bg-amber-50 hover:text-amber-600 shadow-xs"
                        >
                          <Archive className="w-3 h-3" />
                        </button>
                      )}
                      {tpl.source === 'team' && (
                        <button
                          onClick={(e) => { e.stopPropagation(); deletePermanently(tpl.id) }}
                          title="Delete permanently"
                          className="p-1 rounded bg-white/95 border border-slate-200 text-rose-600 hover:bg-rose-50 shadow-xs"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}

        {tab === 'elements' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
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
                className="flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-2 text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-600" /> Photo Frame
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
                    fill: palette[1] || '#7c3aed',
                    cornerRadius: 36,
                  })
                }
                className="flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-2 text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5 text-amber-600" /> CTA Pill
              </button>
              <button
                onClick={() =>
                  addLayer({
                    id: `circle_${Date.now()}`,
                    type: 'shape',
                    name: 'Circle',
                    shape: 'circle',
                    x: 300,
                    y: 300,
                    w: 280,
                    h: 280,
                    rotation: 0,
                    opacity: 0.95,
                    zIndex: layers.length + 1,
                    fill: palette[2] || '#e09f5a',
                  })
                }
                className="flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-2 text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5 text-pink-600" /> Circle
              </button>
              <button
                onClick={() =>
                  addLayer({
                    id: `tri_${Date.now()}`,
                    type: 'shape',
                    name: 'Triangle',
                    shape: 'triangle',
                    x: 300,
                    y: 300,
                    w: 260,
                    h: 240,
                    rotation: 0,
                    opacity: 0.95,
                    zIndex: layers.length + 1,
                    fill: palette[1] || '#a61c1c',
                  })
                }
                className="flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-2 text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5 text-indigo-600" /> Triangle
              </button>
            </div>

            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Offline ISC Icons (562)</div>
            <div className="grid grid-cols-5 gap-1.5">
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
                  className="p-2 bg-slate-50 hover:bg-violet-50 border border-slate-200 rounded-lg flex items-center justify-center"
                >
                  <svg viewBox="0 0 100 100" className="w-4 h-4 stroke-slate-700 fill-none" strokeWidth="7">
                    <path d={ic.d} />
                  </svg>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'text' && (
          <div className="space-y-2.5">
            <button
              onClick={() =>
                addLayer({
                  id: `txt_${Date.now()}`,
                  type: 'text',
                  name: 'Heading',
                  content: 'Add a heading',
                  x: 140,
                  y: 180,
                  w: 760,
                  h: 100,
                  rotation: 0,
                  opacity: 1,
                  zIndex: layers.length + 1,
                  fontSize: 68,
                  fontFamily: 'Playfair Display',
                  fontWeight: 700,
                  color: palette[0] || '#111111',
                  textAlign: 'left',
                })
              }
              className="w-full text-left bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl p-3 font-bold text-lg"
            >
              Add a heading
            </button>
            <button
              onClick={() =>
                addLayer({
                  id: `sub_${Date.now()}`,
                  type: 'text',
                  name: 'Subheading',
                  content: 'Add a subheading',
                  x: 140,
                  y: 300,
                  w: 760,
                  h: 70,
                  rotation: 0,
                  opacity: 1,
                  zIndex: layers.length + 1,
                  fontSize: 42,
                  fontFamily: 'Poppins',
                  fontWeight: 600,
                  color: palette[0] || '#111111',
                  textAlign: 'left',
                })
              }
              className="w-full text-left bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl p-3 font-semibold text-sm"
            >
              Add a subheading
            </button>
            <button
              onClick={() =>
                addLayer({
                  id: `body_${Date.now()}`,
                  type: 'text',
                  name: 'Body Text',
                  content: 'Add a little bit of body text',
                  x: 140,
                  y: 400,
                  w: 760,
                  h: 90,
                  rotation: 0,
                  opacity: 0.9,
                  zIndex: layers.length + 1,
                  fontSize: 28,
                  fontFamily: 'Lora',
                  fontWeight: 400,
                  color: palette[4] || '#334155',
                  textAlign: 'left',
                  lineHeight: 1.45,
                })
              }
              className="w-full text-left bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl p-3 text-xs text-slate-600"
            >
              Add a little bit of body text
            </button>
          </div>
        )}

        {tab === 'brand' && (
          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">Canvas Background</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={backgroundColor}
                  onChange={(e) => setBackground(e.target.value)}
                  className="w-9 h-8 rounded cursor-pointer border border-slate-200"
                />
                <span className="text-xs font-mono text-slate-500">{backgroundColor}</span>
                <button
                  onClick={() => setBackground(backgroundColor, null)}
                  className="ml-auto text-[11px] text-rose-600 hover:underline"
                >
                  Clear BG Photo
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                Global Brand Palette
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
                    className="w-9 h-9 rounded-lg border border-slate-200 cursor-pointer"
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-500" /> Sakha Style Profiles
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
                  className="w-full flex items-center justify-between bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-2 text-xs"
                >
                  <span className="font-medium text-slate-700">{p.name}</span>
                  <div className="flex gap-1">
                    {p.colors.map((c, i) => (
                      <span key={i} className="w-3.5 h-3.5 rounded-full border border-slate-300" style={{ background: c }} />
                    ))}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'uploads' && (
          <div className="space-y-3">
            <label className="w-full flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold py-2.5 rounded-xl cursor-pointer shadow-xs">
              <Upload className="w-4 h-4" /> Upload Photo / Logo
              <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
            </label>
            <p className="text-[11px] text-slate-500">
              Tip: You can also drag and drop any image file straight onto a photo frame on the canvas!
            </p>
          </div>
        )}
      </div>
    </aside>
  )
}
