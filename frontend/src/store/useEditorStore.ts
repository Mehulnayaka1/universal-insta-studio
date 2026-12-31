import { create } from 'zustand'
import type { StudioLayer, StudioPage, StudioTemplate } from '../types/editor'

interface HistorySnapshot {
  width: number
  height: number
  backgroundColor: string
  cleanBgBase64: string | null
  palette: string[]
  layers: StudioLayer[]
  pages: StudioPage[]
  activePageIndex: number
}

interface EditorState extends HistorySnapshot {
  selectedIds: string[]
  zoom: number
  refImageBase64: string | null
  refOpacity: number
  drawMode: boolean
  isAnalyzing: boolean
  statusMessage: string
  history: HistorySnapshot[]
  future: HistorySnapshot[]
  teamTemplates: StudioTemplate[]
  archivedTemplateIds: string[]

  // Multi-page actions
  addPage: () => void
  duplicatePage: (index: number) => void
  deletePage: (index: number) => void
  setActivePage: (index: number) => void
  loadProjectPages: (width: number, height: number, pages: StudioPage[], activeIdx?: number) => void

  // Canvas & Layer actions
  setCanvasSize: (width: number, height: number, scaleLayers?: boolean) => void
  setBackground: (color: string, bgImage?: string | null) => void
  setZoom: (zoom: number) => void
  setRefOverlay: (img: string | null, opacity?: number) => void
  setRefOpacity: (opacity: number) => void
  setDrawMode: (on: boolean) => void
  setAnalyzing: (on: boolean, msg?: string) => void
  selectLayers: (ids: string[]) => void
  addLayer: (layer: StudioLayer) => void
  updateLayer: (id: string, patch: Partial<StudioLayer>, recordHistory?: boolean) => void
  deleteLayer: (id: string) => void
  duplicateLayer: (id: string) => void
  convertToPhotoFrame: (id: string) => void
  nudgeSelected: (dx: number, dy: number) => void
  alignLayer: (id: string, mode: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void
  reorderLayer: (id: string, dir: 'up' | 'down' | 'top' | 'bottom') => void
  mergeSelectedLayers: () => void
  splitLayer: (id: string) => void
  applyBrandPalette: (newPalette: string[]) => void
  loadTemplate: (tpl: StudioTemplate) => void
  loadAnalysisResult: (res: any, refImg: string) => void
  exportTemplateJson: (name: string, category: string) => StudioTemplate
  setTeamTemplates: (list: StudioTemplate[]) => void
  setArchivedTemplateIds: (ids: string[]) => void
  archiveTemplate: (id: string) => void
  restoreTemplate: (id: string) => void
  undo: () => void
  redo: () => void
}

function syncActivePage(
  pages: StudioPage[],
  idx: number,
  backgroundColor: string,
  cleanBgBase64: string | null,
  layers: StudioLayer[]
): StudioPage[] {
  return pages.map((p, i) =>
    i === idx ? { ...p, backgroundColor, cleanBgBase64, layers } : p
  )
}

function snap(s: EditorState): HistorySnapshot {
  const syncedPages = syncActivePage(s.pages, s.activePageIndex, s.backgroundColor, s.cleanBgBase64, s.layers)
  return {
    width: s.width,
    height: s.height,
    backgroundColor: s.backgroundColor,
    cleanBgBase64: s.cleanBgBase64,
    palette: [...s.palette],
    layers: s.layers.map((l) => ({ ...l })),
    pages: syncedPages.map((p) => ({ ...p, layers: p.layers.map((l) => ({ ...l })) })),
    activePageIndex: s.activePageIndex,
  }
}

const INITIAL_LAYERS: StudioLayer[] = [
  {
    id: 'welcome_title',
    type: 'text',
    name: 'Headline',
    content: 'Upload a reference post\nor pick a template',
    x: 110,
    y: 380,
    w: 860,
    h: 180,
    rotation: 0,
    opacity: 1,
    zIndex: 20,
    fontSize: 64,
    fontFamily: 'Playfair Display',
    fontWeight: 700,
    color: '#1e1b18',
    textAlign: 'center',
    lineHeight: 1.2,
  },
  {
    id: 'welcome_sub',
    type: 'text',
    name: 'Subtitle',
    content: '100% Free Local Vision • LaMa Inpainting • Layered PSD & JSON',
    x: 140,
    y: 590,
    w: 800,
    h: 60,
    rotation: 0,
    opacity: 0.85,
    zIndex: 21,
    fontSize: 26,
    fontFamily: 'Inter',
    fontWeight: 500,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 1.3,
  },
]

export const useEditorStore = create<EditorState>((set, get) => ({
  width: 1080,
  height: 1080,
  backgroundColor: '#faf7f2',
  cleanBgBase64: null,
  palette: ['#1e1b18', '#a61c1c', '#d97706', '#faf7f2', '#5c4d42'],
  layers: INITIAL_LAYERS,
  pages: [
    {
      id: 'page_1',
      name: 'Slide 1',
      backgroundColor: '#faf7f2',
      cleanBgBase64: null,
      layers: INITIAL_LAYERS,
    },
  ],
  activePageIndex: 0,
  selectedIds: [],
  zoom: typeof window !== 'undefined' && window.innerWidth < 768 ? 0.3 : 0.48,
  refImageBase64: null,
  refOpacity: 0,
  drawMode: false,
  isAnalyzing: false,
  statusMessage: 'Ready — Ctrl+Z Undo · Ctrl+S Save · Drop any reference post',
  history: [],
  future: [],
  teamTemplates: [],
  archivedTemplateIds: [],

  addPage: () =>
    set((s) => {
      const prev = snap(s)
      const newPage: StudioPage = {
        id: `page_${Date.now()}`,
        name: `Slide ${prev.pages.length + 1}`,
        backgroundColor: s.backgroundColor,
        cleanBgBase64: null,
        layers: [],
      }
      const nextPages = [...prev.pages, newPage]
      const nextIdx = nextPages.length - 1
      return {
        pages: nextPages,
        activePageIndex: nextIdx,
        backgroundColor: newPage.backgroundColor,
        cleanBgBase64: null,
        layers: [],
        selectedIds: [],
        history: [...s.history.slice(-29), prev],
        future: [],
      }
    }),

  duplicatePage: (index) =>
    set((s) => {
      const prev = snap(s)
      const src = prev.pages[index]
      if (!src) return s
      const copy: StudioPage = {
        ...src,
        id: `page_${Date.now()}`,
        name: `${src.name} Copy`,
        layers: src.layers.map((l) => ({ ...l, id: `${l.id}_${Date.now()}` })),
      }
      const nextPages = [...prev.pages]
      nextPages.splice(index + 1, 0, copy)
      return {
        pages: nextPages,
        activePageIndex: index + 1,
        backgroundColor: copy.backgroundColor,
        cleanBgBase64: copy.cleanBgBase64,
        layers: copy.layers,
        selectedIds: [],
        history: [...s.history.slice(-29), prev],
        future: [],
      }
    }),

  deletePage: (index) =>
    set((s) => {
      if (s.pages.length <= 1) return s
      const prev = snap(s)
      const nextPages = prev.pages.filter((_, i) => i !== index)
      const nextIdx = Math.min(index, nextPages.length - 1)
      const active = nextPages[nextIdx]
      return {
        pages: nextPages,
        activePageIndex: nextIdx,
        backgroundColor: active.backgroundColor,
        cleanBgBase64: active.cleanBgBase64,
        layers: active.layers,
        selectedIds: [],
        history: [...s.history.slice(-29), prev],
        future: [],
      }
    }),

  setActivePage: (index) =>
    set((s) => {
      if (index < 0 || index >= s.pages.length || index === s.activePageIndex) return s
      const synced = syncActivePage(s.pages, s.activePageIndex, s.backgroundColor, s.cleanBgBase64, s.layers)
      const target = synced[index]
      return {
        pages: synced,
        activePageIndex: index,
        backgroundColor: target.backgroundColor,
        cleanBgBase64: target.cleanBgBase64,
        layers: target.layers,
        selectedIds: [],
      }
    }),

  loadProjectPages: (width, height, pages, activeIdx = 0) =>
    set((s) => {
      const safePages = pages.length
        ? pages
        : [{ id: 'page_1', name: 'Slide 1', backgroundColor: '#faf7f2', cleanBgBase64: null, layers: [] }]
      const idx = Math.min(activeIdx, safePages.length - 1)
      const active = safePages[idx]
      return {
        width,
        height,
        pages: safePages,
        activePageIndex: idx,
        backgroundColor: active.backgroundColor,
        cleanBgBase64: active.cleanBgBase64,
        layers: active.layers,
        selectedIds: [],
        history: [...s.history.slice(-29), snap(s)],
        future: [],
        statusMessage: `Loaded ${safePages.length} slide(s) into Studio`,
      }
    }),

  setCanvasSize: (width, height, scaleLayers = true) =>
    set((s) => {
      const prev = snap(s)
      const sx = width / s.width
      const sy = height / s.height
      const scaleList = (list: StudioLayer[]) =>
        scaleLayers
          ? list.map((l) => ({
              ...l,
              x: Math.round(l.x * sx),
              y: Math.round(l.y * sy),
              w: Math.round(l.w * sx),
              h: Math.round(l.h * sy),
              fontSize: l.fontSize ? Math.max(10, Math.round(l.fontSize * Math.min(sx, sy))) : undefined,
            }))
          : list
      const layers = scaleList(s.layers)
      const pages = prev.pages.map((p) => ({ ...p, layers: scaleList(p.layers) }))
      return {
        width,
        height,
        layers,
        pages,
        history: [...s.history.slice(-29), prev],
        future: [],
      }
    }),

  setBackground: (backgroundColor, bgImage) =>
    set((s) => {
      const nextBg = bgImage === undefined ? s.cleanBgBase64 : bgImage
      return {
        backgroundColor,
        cleanBgBase64: nextBg,
        pages: syncActivePage(s.pages, s.activePageIndex, backgroundColor, nextBg, s.layers),
        history: [...s.history.slice(-29), snap(s)],
        future: [],
      }
    }),

  setZoom: (zoom) => set({ zoom: Math.max(0.15, Math.min(2.0, zoom)) }),
  setRefOverlay: (refImageBase64, opacity) =>
    set((s) => ({ refImageBase64, refOpacity: opacity !== undefined ? opacity : s.refOpacity })),
  setRefOpacity: (refOpacity) => set({ refOpacity }),
  setDrawMode: (drawMode) => set({ drawMode }),
  setAnalyzing: (isAnalyzing, statusMessage) =>
    set((s) => ({ isAnalyzing, statusMessage: statusMessage ?? s.statusMessage })),
  selectLayers: (selectedIds) => set({ selectedIds }),

  addLayer: (layer) =>
    set((s) => {
      const layers = [...s.layers, layer]
      return {
        layers,
        pages: syncActivePage(s.pages, s.activePageIndex, s.backgroundColor, s.cleanBgBase64, layers),
        selectedIds: [layer.id],
        history: [...s.history.slice(-29), snap(s)],
        future: [],
      }
    }),

  updateLayer: (id, patch, recordHistory = true) =>
    set((s) => {
      const layers = s.layers.map((l) => (l.id === id ? { ...l, ...patch } : l))
      return {
        layers,
        pages: syncActivePage(s.pages, s.activePageIndex, s.backgroundColor, s.cleanBgBase64, layers),
        history: recordHistory ? [...s.history.slice(-29), snap(s)] : s.history,
        future: recordHistory ? [] : s.future,
      }
    }),

  deleteLayer: (id) =>
    set((s) => {
      const layers = s.layers.filter((l) => l.id !== id)
      return {
        layers,
        pages: syncActivePage(s.pages, s.activePageIndex, s.backgroundColor, s.cleanBgBase64, layers),
        selectedIds: s.selectedIds.filter((x) => x !== id),
        history: [...s.history.slice(-29), snap(s)],
        future: [],
      }
    }),

  duplicateLayer: (id) =>
    set((s) => {
      const target = s.layers.find((l) => l.id === id)
      if (!target) return s
      const copy: StudioLayer = {
        ...target,
        id: `${target.type}_${Date.now()}`,
        name: `${target.name} Copy`,
        x: target.x + 24,
        y: target.y + 24,
        zIndex: s.layers.length + 1,
      }
      const layers = [...s.layers, copy]
      return {
        layers,
        pages: syncActivePage(s.pages, s.activePageIndex, s.backgroundColor, s.cleanBgBase64, layers),
        selectedIds: [copy.id],
        history: [...s.history.slice(-29), snap(s)],
        future: [],
      }
    }),

  nudgeSelected: (dx, dy) =>
    set((s) => {
      if (s.selectedIds.length === 0) return s
      const layers = s.layers.map((l) =>
        s.selectedIds.includes(l.id) && !l.locked ? { ...l, x: l.x + dx, y: l.y + dy } : l
      )
      return {
        layers,
        pages: syncActivePage(s.pages, s.activePageIndex, s.backgroundColor, s.cleanBgBase64, layers),
      }
    }),

  alignLayer: (id, mode) =>
    set((s) => {
      const target = s.layers.find((l) => l.id === id)
      if (!target) return s
      let nx = target.x
      let ny = target.y
      if (mode === 'left') nx = 0
      else if (mode === 'center') nx = Math.round((s.width - target.w) / 2)
      else if (mode === 'right') nx = s.width - target.w
      else if (mode === 'top') ny = 0
      else if (mode === 'middle') ny = Math.round((s.height - target.h) / 2)
      else if (mode === 'bottom') ny = s.height - target.h
      const layers = s.layers.map((l) => (l.id === id ? { ...l, x: nx, y: ny } : l))
      return {
        layers,
        pages: syncActivePage(s.pages, s.activePageIndex, s.backgroundColor, s.cleanBgBase64, layers),
        history: [...s.history.slice(-29), snap(s)],
        future: [],
      }
    }),

  reorderLayer: (id, dir) =>
    set((s) => {
      const idx = s.layers.findIndex((l) => l.id === id)
      if (idx === -1) return s
      const copy = [...s.layers]
      const [item] = copy.splice(idx, 1)
      if (dir === 'up') copy.splice(Math.min(copy.length, idx + 1), 0, item)
      else if (dir === 'down') copy.splice(Math.max(0, idx - 1), 0, item)
      else if (dir === 'top') copy.push(item)
      else copy.unshift(item)
      const layers = copy.map((l, i) => ({ ...l, zIndex: i + 1 }))
      return {
        layers,
        pages: syncActivePage(s.pages, s.activePageIndex, s.backgroundColor, s.cleanBgBase64, layers),
        history: [...s.history.slice(-29), snap(s)],
        future: [],
      }
    }),

  mergeSelectedLayers: () =>
    set((s) => {
      if (s.selectedIds.length < 2) return s
      const targets = s.layers.filter((l) => s.selectedIds.includes(l.id))
      const x = Math.min(...targets.map((t) => t.x))
      const y = Math.min(...targets.map((t) => t.y))
      const x2 = Math.max(...targets.map((t) => t.x + t.w))
      const y2 = Math.max(...targets.map((t) => t.y + t.h))
      const first = targets[0]
      const merged: StudioLayer = {
        ...first,
        id: `merged_${Date.now()}`,
        name: `${first.name} (Merged)`,
        x,
        y,
        w: x2 - x,
        h: y2 - y,
        content: first.type === 'text' ? targets.map((t) => t.content || '').filter(Boolean).join('\n') : undefined,
        confidence: 1.0,
      }
      const remaining = s.layers.filter((l) => !s.selectedIds.includes(l.id))
      const layers = [...remaining, merged]
      return {
        layers,
        pages: syncActivePage(s.pages, s.activePageIndex, s.backgroundColor, s.cleanBgBase64, layers),
        selectedIds: [merged.id],
        history: [...s.history.slice(-29), snap(s)],
        future: [],
      }
    }),

  splitLayer: (id) =>
    set((s) => {
      const target = s.layers.find((l) => l.id === id)
      if (!target) return s
      const halfW = Math.max(40, Math.round((target.w - 12) / 2))
      const a: StudioLayer = { ...target, id: `${target.id}_a`, name: `${target.name} A`, w: halfW }
      const b: StudioLayer = { ...target, id: `${target.id}_b`, name: `${target.name} B`, x: target.x + halfW + 12, w: halfW }
      const layers = s.layers.flatMap((l) => (l.id === id ? [a, b] : [l]))
      return {
        layers,
        pages: syncActivePage(s.pages, s.activePageIndex, s.backgroundColor, s.cleanBgBase64, layers),
        selectedIds: [a.id, b.id],
        history: [...s.history.slice(-29), snap(s)],
        future: [],
      }
    }),

  applyBrandPalette: (newPalette) =>
    set((s) => {
      const prev = snap(s)
      const oldPalette = s.palette
      const mapColor = (hex?: string) => {
        if (!hex) return hex
        const idx = oldPalette.findIndex((c) => c.toLowerCase() === hex.toLowerCase())
        return idx >= 0 && newPalette[idx] ? newPalette[idx] : hex
      }
      const bg = mapColor(s.backgroundColor) || s.backgroundColor
      const layers = s.layers.map((l) => ({ ...l, color: mapColor(l.color), fill: mapColor(l.fill) }))
      return {
        palette: newPalette,
        backgroundColor: bg,
        layers,
        pages: syncActivePage(s.pages, s.activePageIndex, bg, s.cleanBgBase64, layers),
        history: [...s.history.slice(-29), prev],
        future: [],
      }
    }),

  loadTemplate: (tpl) =>
    set((s) => {
      const layers = tpl.layers.map((l, i) => ({ ...l, zIndex: l.zIndex ?? i + 1 }))
      const bg = tpl.backgroundColor || '#ffffff'
      const cleanBg = tpl.cleanBgBase64 ?? null
      return {
        width: tpl.width,
        height: tpl.height,
        backgroundColor: bg,
        cleanBgBase64: cleanBg,
        palette: tpl.palette?.length ? tpl.palette : s.palette,
        layers,
        pages: syncActivePage(s.pages, s.activePageIndex, bg, cleanBg, layers),
        selectedIds: [],
        refOpacity: 0,
        history: [...s.history.slice(-29), snap(s)],
        future: [],
        statusMessage: `Loaded template: ${tpl.name}`,
      }
    }),

  loadAnalysisResult: (res, refImg) =>
    set((s) => {
      const prev = snap(s)
      const layers: StudioLayer[] = (res.layers || []).map((l: any, idx: number) => ({
        id: l.id || `layer_${idx}`,
        type: l.type || 'shape',
        name: l.name || `Layer ${idx + 1}`,
        x: Math.round(l.x ?? 0),
        y: Math.round(l.y ?? 0),
        w: Math.max(12, Math.round(l.w ?? 100)),
        h: Math.max(8, Math.round(l.h ?? 60)),
        rotation: Number(l.rotation ?? 0),
        opacity: Number(l.opacity ?? 1),
        zIndex: Number(l.zIndex ?? idx + 1),
        confidence: l.confidence ?? 0.9,
        blendMode: 'source-over',
        shadowEnabled: Boolean(l.shadowEnabled),
        shadowColor: l.shadowColor || '#000000',
        shadowBlur: l.shadowBlur ?? 18,
        shadowOffsetX: l.shadowOffsetX ?? 4,
        shadowOffsetY: l.shadowOffsetY ?? 8,
        shadowOpacity: l.shadowOpacity ?? 0.25,
        content: l.content,
        fontSize: l.fontSize,
        fontFamily: l.fontFamily || 'Inter',
        fontWeight: l.fontWeight || 400,
        fontStyle: l.fontStyle || 'normal',
        color: l.color || '#111111',
        textAlign: l.textAlign || 'left',
        lineHeight: l.lineHeight || 1.2,
        letterSpacing: l.letterSpacing || 0,
        shape: l.shape || 'rect',
        fill: l.fill || '#e2e8f0',
        cornerRadius: l.cornerRadius || 0,
        hasBorder: l.hasBorder,
        borderColor: l.borderColor || '#ffffff',
        cropBase64: l.cropBase64,
        imageSrc: l.cropBase64,
      }))
      const w = res.canvas?.width || 1080
      const h = res.canvas?.height || 1080
      const bg = res.backgroundColor || '#ffffff'
      const cleanBg = res.cleanBgBase64 || null
      return {
        width: w,
        height: h,
        backgroundColor: bg,
        cleanBgBase64: cleanBg,
        palette: res.palette || s.palette,
        layers,
        pages: syncActivePage(s.pages, s.activePageIndex, bg, cleanBg, layers),
        selectedIds: [],
        refImageBase64: refImg,
        refOpacity: 0,
        isAnalyzing: false,
        statusMessage: `Extracted ${layers.length} layers via ${res.engine || 'Open-Source Vision'}`,
        history: [...s.history.slice(-29), prev],
        future: [],
      }
    }),

  exportTemplateJson: (name, category) => {
    const s = get()
    return {
      id: `tpl_${Date.now()}`,
      name,
      category,
      width: s.width,
      height: s.height,
      backgroundColor: s.backgroundColor,
      cleanBgBase64: s.cleanBgBase64,
      palette: s.palette,
      layers: s.layers,
      pages: syncActivePage(s.pages, s.activePageIndex, s.backgroundColor, s.cleanBgBase64, s.layers),
      source: 'team',
    }
  },

  setTeamTemplates: (teamTemplates) => set({ teamTemplates }),
  setArchivedTemplateIds: (archivedTemplateIds) => set({ archivedTemplateIds }),

  archiveTemplate: (id) =>
    set((s) => {
      const next = Array.from(new Set([...s.archivedTemplateIds, id]))
      fetch('/api/templates/archived', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: next }),
      }).catch(() => {})
      return { archivedTemplateIds: next }
    }),

  restoreTemplate: (id) =>
    set((s) => {
      const next = s.archivedTemplateIds.filter((x) => x !== id)
      fetch('/api/templates/archived', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: next }),
      }).catch(() => {})
      return { archivedTemplateIds: next }
    }),

  convertToPhotoFrame: (id) =>
    set((s) => {
      const layers = s.layers.map((l) =>
        l.id === id
          ? {
              ...l,
              type: 'photo' as const,
              name: `${l.name} (Frame)`,
              hasBorder: true,
              borderColor: '#ffffff',
              imageLinked: true,
              cornerRadius: l.shape === 'circle' ? Math.round(Math.min(l.w, l.h) / 2) : l.cornerRadius || 12,
            }
          : l
      )
      return {
        layers,
        pages: syncActivePage(s.pages, s.activePageIndex, s.backgroundColor, s.cleanBgBase64, layers),
        history: [...s.history.slice(-29), snap(s)],
        future: [],
        statusMessage: 'Converted layer into an editable Photo Frame',
      }
    }),

  undo: () =>
    set((s) => {
      if (s.history.length === 0) return s
      const prev = s.history[s.history.length - 1]
      return {
        ...prev,
        history: s.history.slice(0, -1),
        future: [snap(s), ...s.future.slice(0, 29)],
        selectedIds: [],
        statusMessage: 'Undid last change (Ctrl+Z)',
      }
    }),

  redo: () =>
    set((s) => {
      if (s.future.length === 0) return s
      const next = s.future[0]
      return {
        ...next,
        history: [...s.history, snap(s)],
        future: s.future.slice(1),
        selectedIds: [],
        statusMessage: 'Redid change (Ctrl+Shift+Z)',
      }
    }),
}))
