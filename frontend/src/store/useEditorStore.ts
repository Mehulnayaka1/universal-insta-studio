import { create } from 'zustand'
import type { StudioLayer, StudioTemplate } from '../types/editor'

interface HistorySnapshot {
  width: number
  height: number
  backgroundColor: string
  cleanBgBase64: string | null
  palette: string[]
  layers: StudioLayer[]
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

  // Actions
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
  reorderLayer: (id: string, dir: 'up' | 'down' | 'top' | 'bottom') => void
  mergeSelectedLayers: () => void
  splitLayer: (id: string) => void
  applyBrandPalette: (newPalette: string[]) => void
  loadTemplate: (tpl: StudioTemplate) => void
  loadAnalysisResult: (res: any, refImg: string) => void
  exportTemplateJson: (name: string, category: string) => StudioTemplate
  setTeamTemplates: (list: StudioTemplate[]) => void
  undo: () => void
  redo: () => void
}

function snap(s: EditorState): HistorySnapshot {
  return {
    width: s.width,
    height: s.height,
    backgroundColor: s.backgroundColor,
    cleanBgBase64: s.cleanBgBase64,
    palette: [...s.palette],
    layers: s.layers.map((l) => ({ ...l })),
  }
}

export const useEditorStore = create<EditorState>((set, get) => ({
  width: 1080,
  height: 1080,
  backgroundColor: '#faf7f2',
  cleanBgBase64: null,
  palette: ['#1e1b18', '#b45309', '#f59e0b', '#faf7f2', '#334155'],
  layers: [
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
  ],
  selectedIds: [],
  zoom: typeof window !== 'undefined' && window.innerWidth < 768 ? 0.3 : 0.55,
  refImageBase64: null,
  refOpacity: 0,
  drawMode: false,
  isAnalyzing: false,
  statusMessage: 'Ready — Drop any reference post or pick a template',
  history: [],
  future: [],
  teamTemplates: [],

  setCanvasSize: (width, height, scaleLayers = true) =>
    set((s) => {
      const prev = snap(s)
      const sx = width / s.width
      const sy = height / s.height
      const layers = scaleLayers
        ? s.layers.map((l) => ({
            ...l,
            x: Math.round(l.x * sx),
            y: Math.round(l.y * sy),
            w: Math.round(l.w * sx),
            h: Math.round(l.h * sy),
            fontSize: l.fontSize ? Math.max(10, Math.round(l.fontSize * Math.min(sx, sy))) : undefined,
          }))
        : s.layers
      return {
        width,
        height,
        layers,
        history: [...s.history.slice(-29), prev],
        future: [],
      }
    }),

  setBackground: (backgroundColor, bgImage) =>
    set((s) => ({
      backgroundColor,
      cleanBgBase64: bgImage === undefined ? s.cleanBgBase64 : bgImage,
      history: [...s.history.slice(-29), snap(s)],
      future: [],
    })),

  setZoom: (zoom) => set({ zoom: Math.max(0.15, Math.min(2.0, zoom)) }),

  setRefOverlay: (refImageBase64, opacity) =>
    set((s) => ({
      refImageBase64,
      refOpacity: opacity !== undefined ? opacity : s.refOpacity,
    })),

  setRefOpacity: (refOpacity) => set({ refOpacity }),
  setDrawMode: (drawMode) => set({ drawMode }),
  setAnalyzing: (isAnalyzing, statusMessage) =>
    set((s) => ({ isAnalyzing, statusMessage: statusMessage ?? s.statusMessage })),
  selectLayers: (selectedIds) => set({ selectedIds }),

  addLayer: (layer) =>
    set((s) => ({
      layers: [...s.layers, layer],
      selectedIds: [layer.id],
      history: [...s.history.slice(-29), snap(s)],
      future: [],
    })),

  updateLayer: (id, patch, recordHistory = true) =>
    set((s) => ({
      layers: s.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      history: recordHistory ? [...s.history.slice(-29), snap(s)] : s.history,
      future: recordHistory ? [] : s.future,
    })),

  deleteLayer: (id) =>
    set((s) => ({
      layers: s.layers.filter((l) => l.id !== id),
      selectedIds: s.selectedIds.filter((x) => x !== id),
      history: [...s.history.slice(-29), snap(s)],
      future: [],
    })),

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
      return {
        layers: copy.map((l, i) => ({ ...l, zIndex: i + 1 })),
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
      return {
        layers: [...remaining, merged],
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
      const b: StudioLayer = {
        ...target,
        id: `${target.id}_b`,
        name: `${target.name} B`,
        x: target.x + halfW + 12,
        w: halfW,
      }
      return {
        layers: s.layers.flatMap((l) => (l.id === id ? [a, b] : [l])),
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
        if (idx >= 0 && newPalette[idx]) return newPalette[idx]
        return hex
      }
      return {
        palette: newPalette,
        backgroundColor: mapColor(s.backgroundColor) || s.backgroundColor,
        layers: s.layers.map((l) => ({
          ...l,
          color: mapColor(l.color),
          fill: mapColor(l.fill),
        })),
        history: [...s.history.slice(-29), prev],
        future: [],
      }
    }),

  loadTemplate: (tpl) =>
    set((s) => ({
      width: tpl.width,
      height: tpl.height,
      backgroundColor: tpl.backgroundColor || '#ffffff',
      cleanBgBase64: tpl.cleanBgBase64 ?? null,
      palette: tpl.palette?.length ? tpl.palette : s.palette,
      layers: tpl.layers.map((l, i) => ({ ...l, zIndex: l.zIndex ?? i + 1 })),
      selectedIds: [],
      refOpacity: 0,
      history: [...s.history.slice(-29), snap(s)],
      future: [],
      statusMessage: `Loaded template: ${tpl.name}`,
    })),

  loadAnalysisResult: (res, refImg) =>
    set((s) => {
      const prev = snap(s)
      const layers: StudioLayer[] = (res.layers || []).map((l: any, idx: number) => ({
        id: l.id || `layer_${idx}`,
        type: l.type || 'shape',
        name: l.name || `Layer ${idx + 1}`,
        x: Math.round(l.x ?? 0),
        y: Math.round(l.y ?? 0),
        w: Math.max(16, Math.round(l.w ?? 100)),
        h: Math.max(16, Math.round(l.h ?? 60)),
        rotation: Number(l.rotation ?? 0),
        opacity: Number(l.opacity ?? 1),
        zIndex: Number(l.zIndex ?? idx + 1),
        confidence: l.confidence ?? 0.9,
        content: l.content,
        fontSize: l.fontSize,
        fontFamily: l.fontFamily || 'Inter',
        fontWeight: l.fontWeight || 400,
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
      return {
        width: res.canvas?.width || 1080,
        height: res.canvas?.height || 1080,
        backgroundColor: res.backgroundColor || '#ffffff',
        cleanBgBase64: res.cleanBgBase64 || null,
        palette: res.palette || s.palette,
        layers,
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
      source: 'team',
    }
  },

  setTeamTemplates: (teamTemplates) => set({ teamTemplates }),

  undo: () =>
    set((s) => {
      if (s.history.length === 0) return s
      const prev = s.history[s.history.length - 1]
      return {
        ...prev,
        history: s.history.slice(0, -1),
        future: [snap(s), ...s.future.slice(0, 29)],
        selectedIds: [],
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
      }
    }),
}))
