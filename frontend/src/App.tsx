import React, { useEffect, useRef, useState } from 'react'
import type Konva from 'konva'
import {
  Sparkles,
  Undo2,
  Redo2,
  Download,
  Save,
  SquareDashedMousePointer,
  Layers,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  Smartphone,
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  X,
} from 'lucide-react'
import { useEditorStore } from './store/useEditorStore'
import { SIZE_PRESETS } from './types/editor'
import { CanvasStage } from './components/CanvasStage'
import { LeftSidebar } from './components/LeftSidebar'
import { RightInspector } from './components/RightInspector'
import { exportLayeredPsd, exportStageImage, exportTemplateJsonFile } from './utils/exporters'

export default function App() {
  const stageRef = useRef<Konva.Stage | null>(null)
  const {
    width,
    height,
    backgroundColor,
    cleanBgBase64,
    layers,
    zoom,
    refImageBase64,
    refOpacity,
    drawMode,
    isAnalyzing,
    statusMessage,
    setCanvasSize,
    setZoom,
    setRefOpacity,
    setDrawMode,
    setAnalyzing,
    loadAnalysisResult,
    loadProjectPages,
    exportTemplateJson,
    setTeamTemplates,
    setArchivedTemplateIds,
    undo,
    redo,
  } = useEditorStore()

  const [targetFrames, setTargetFrames] = useState<string>('')
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const [mobilePanel, setMobilePanel] = useState<'canvas' | 'left' | 'right'>('canvas')
  const [updatingServer, setUpdatingServer] = useState(false)
  const [instaPreviewUrl, setInstaPreviewUrl] = useState<string | null>(null)
  const [instaCaption, setInstaCaption] = useState(
    'Building an empire of self — warmth, intervention, and a clearer path. 🤍\n#SakhaFellowship #ExploreLearnGrow #CommunityFirst'
  )

  const openInstaPreview = () => {
    const url = stageRef.current?.toDataURL({ pixelRatio: 0.65 }) || null
    setInstaPreviewUrl(url)
  }

  const handleSelfUpdate = async () => {
    setUpdatingServer(true)
    setAnalyzing(false, 'Pulling latest code from GitHub & rebuilding...')
    try {
      const res = await fetch('/api/self-update', { method: 'POST' })
      const data = await res.json()
      if (!res.ok || !data.ok) throw new Error(data.output || 'Update failed')
      setAnalyzing(false, 'Server updated! Reloading in 4 seconds...')
      setTimeout(() => window.location.reload(), 4500)
    } catch (err: any) {
      setUpdatingServer(false)
      setAnalyzing(false, `Update error: ${err.message}`)
    }
  }

  const refreshTeamTemplates = async () => {
    try {
      const [res, archRes] = await Promise.all([fetch('/api/templates'), fetch('/api/templates/archived')])
      const data = await res.json()
      if (data.ok && Array.isArray(data.templates)) {
        setTeamTemplates(
          data.templates.map((t: any) => ({
            ...t.templateJson,
            id: t.id,
            name: t.name,
            category: t.category,
            thumbnail: t.thumbnail,
            source: 'team',
          }))
        )
      }
      const archData = await archRes.json()
      if (archData.ok && Array.isArray(archData.ids)) {
        setArchivedTemplateIds(archData.ids)
      }
    } catch {
      // offline fallback
    }
  }

  useEffect(() => {
    refreshTeamTemplates()

    const onMessage = (event: MessageEvent) => {
      if (!event.data || event.data.type !== 'sakha-load-slides') return
      const { width: w, height: h, pages, activeIndex } = event.data
      if (Array.isArray(pages) && pages.length > 0) {
        loadProjectPages(w || 1080, h || 1350, pages, activeIndex || 0)
      }
    }
    window.addEventListener('message', onMessage)
    if (window.self !== window.top) {
      window.parent.postMessage({ type: 'sakha-studio-ready' }, '*')
    }
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const runVisionScan = async (imageBase64: string, frameCount?: number) => {
    setAnalyzing(true, 'Scanning shapes, fonts, colors & LaMa ONNX...')
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          targetFrameCount: frameCount || null,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) throw new Error(data.detail || 'Analysis failed')
      loadAnalysisResult(data, imageBase64)
      setMobilePanel('canvas')
    } catch (err: any) {
      setAnalyzing(false, `Scan error: ${err.message}`)
    }
  }

  const handleUploadRef = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result)
      const count = targetFrames ? parseInt(targetFrames, 10) : undefined
      runVisionScan(dataUrl, count)
    }
    reader.readAsDataURL(file)
  }

  const handleSaveToLibrary = async () => {
    const name = window.prompt('Template name for Team Style Ref Library:', 'Scanned Post Template')
    if (!name) return
    const category = window.prompt('Category (e.g. Scanned Refs, Sakha, Social media):', 'Scanned Refs') || 'Scanned Refs'
    const tpl = exportTemplateJson(name, category)
    const thumbnail = stageRef.current?.toDataURL({ pixelRatio: 0.25 }) || null
    try {
      await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: tpl.name,
          category: tpl.category,
          width: tpl.width,
          height: tpl.height,
          palette: tpl.palette,
          thumbnail,
          templateJson: tpl,
        }),
      })
      await refreshTeamTemplates()
      setAnalyzing(false, `Saved "${name}" to Team Style Ref Library`)
    } catch {
      exportTemplateJsonFile(tpl)
    }
  }

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-[#eef0f4] text-slate-800 select-none overflow-hidden">
      {/* Clean Light Canva-style Top Toolbar */}
      <header className="h-14 border-b border-slate-200 bg-white px-3 flex items-center gap-2 shrink-0">
        <div className="hidden sm:flex items-center gap-1.5 pr-2 border-r border-slate-200 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-violet-600 to-cyan-500 flex items-center justify-center">
            <Layers className="w-4 h-4 text-white" />
          </div>
          <span className="font-semibold text-xs tracking-tight hidden xl:inline text-slate-900">Studio</span>
        </div>

        {/* Scan Reference Post */}
        <label className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-500 text-white text-sm lg:text-xs font-medium px-3 py-2 lg:py-1.5 rounded-xl lg:rounded-lg cursor-pointer transition shrink-0 shadow-2xs">
          <Sparkles className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
          <span>{isAnalyzing ? 'Scanning...' : 'Scan Ref'}</span>
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleUploadRef} className="hidden" />
        </label>

        {/* Desktop-only quick controls (accessible cleanly without crowding mobile) */}
        <div className="hidden lg:flex items-center gap-1.5">
          <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs shrink-0">
            <span className="text-slate-500">Frames:</span>
            <input
              type="number"
              min={1}
              max={12}
              placeholder="Auto"
              value={targetFrames}
              onChange={(e) => setTargetFrames(e.target.value)}
              className="w-9 bg-transparent text-slate-900 focus:outline-none text-center"
            />
            {refImageBase64 && (
              <button
                onClick={() => runVisionScan(refImageBase64, targetFrames ? parseInt(targetFrames, 10) : undefined)}
                title="Re-scan with target frame count"
                className="text-violet-600 hover:text-violet-500"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={`${width}x${height}`}
            onChange={(e) => {
              const [w, h] = e.target.value.split('x').map(Number)
              if (w && h) setCanvasSize(w, h, true)
            }}
            className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-700 shrink-0 max-w-[140px]"
          >
            {SIZE_PRESETS.map((p) => (
              <option key={p.label} value={`${p.width}x${p.height}`}>
                {p.width}×{p.height}
              </option>
            ))}
            {!SIZE_PRESETS.some((p) => p.width === width && p.height === height) && (
              <option value={`${width}x${height}`}>
                {width}×{height}
              </option>
            )}
          </select>

          {refImageBase64 && (
            <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs shrink-0">
              <span className="text-slate-500">Overlay:</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={refOpacity}
                onChange={(e) => setRefOpacity(Number(e.target.value))}
                className="w-14 accent-amber-500"
              />
              <span className="w-7 text-right font-mono text-[11px]">{Math.round(refOpacity * 100)}%</span>
            </div>
          )}

          <button
            onClick={() => {
              setDrawMode(!drawMode)
              setMobilePanel('canvas')
            }}
            className={`flex items-center gap-1 text-xs px-2 py-1.5 rounded-lg border shrink-0 ${
              drawMode ? 'bg-violet-600 border-violet-600 text-white' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
            title="Draw a missing photo frame box on canvas"
          >
            <SquareDashedMousePointer className="w-3.5 h-3.5" /> <span className="hidden xl:inline">Draw Box</span>
          </button>
        </div>

        <div className="ml-auto flex items-center gap-1.5 shrink-0">
          <button onClick={undo} className="p-2 lg:p-1.5 rounded-lg hover:bg-slate-100 text-slate-700" title="Undo (Ctrl+Z)">
            <Undo2 className="w-4 h-4" />
          </button>
          <button onClick={redo} className="p-2 lg:p-1.5 rounded-lg hover:bg-slate-100 text-slate-700" title="Redo (Ctrl+Shift+Z)">
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="hidden md:flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-1.5 py-1 text-xs">
            <button onClick={() => setZoom(zoom - 0.1)} className="text-slate-500 hover:text-slate-900">
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="w-9 text-center font-mono text-slate-700">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(zoom + 0.1)} className="text-slate-500 hover:text-slate-900">
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={openInstaPreview}
            title="Preview post inside Instagram Feed"
            className="hidden sm:flex items-center gap-1 bg-pink-600 hover:bg-pink-500 text-white text-xs px-2.5 py-1.5 rounded-lg"
          >
            <Smartphone className="w-3.5 h-3.5" /> <span className="hidden lg:inline">IG</span>
          </button>

          {typeof window !== 'undefined' && window.self !== window.top && (
            <button
              onClick={() => {
                const dataUrl = stageRef.current?.toDataURL({ pixelRatio: 1 })
                if (dataUrl) {
                  window.parent.postMessage({ type: 'sakha-apply-layer-studio', dataUrl }, '*')
                }
              }}
              title="Send this design to your active IG Preview slide"
              className="flex items-center gap-1 bg-[#a61c1c] hover:bg-[#8c1616] text-white text-sm lg:text-xs font-semibold px-3 py-2 lg:py-1.5 rounded-xl lg:rounded-lg shadow-2xs"
            >
              Apply
            </button>
          )}

          <button
            onClick={handleSelfUpdate}
            disabled={updatingServer}
            title="Pull latest updates from GitHub & restart server"
            className="hidden lg:flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs px-2 py-1.5 rounded-lg disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-sky-600 ${updatingServer ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleSaveToLibrary}
            title="Save Template (Ctrl+S)"
            className="hidden sm:flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs px-2.5 py-1.5 rounded-lg"
          >
            <Save className="w-3.5 h-3.5 text-emerald-600" /> <span className="hidden md:inline">Save</span>
          </button>

          <div className="relative">
            <button
              onClick={() => setExportMenuOpen(!exportMenuOpen)}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm lg:text-xs font-medium px-3 py-2 lg:py-1.5 rounded-xl lg:rounded-lg"
            >
              <Download className="w-4 h-4 lg:w-3.5 lg:h-3.5" /> Export
            </button>
            {exportMenuOpen && (
              <div className="absolute right-0 mt-1 w-48 bg-white border border-slate-200 rounded-xl shadow-xl py-1 z-50 text-sm lg:text-xs text-slate-800">
                <button
                  onClick={() => {
                    exportStageImage(stageRef.current, 'png', width, height)
                    setExportMenuOpen(false)
                  }}
                  className="w-full text-left px-3.5 py-2.5 lg:py-2 hover:bg-slate-100"
                >
                  Export PNG
                </button>
                <button
                  onClick={() => {
                    exportStageImage(stageRef.current, 'jpeg', width, height)
                    setExportMenuOpen(false)
                  }}
                  className="w-full text-left px-3.5 py-2.5 lg:py-2 hover:bg-slate-100"
                >
                  Export JPG
                </button>
                <button
                  onClick={() => {
                    exportLayeredPsd(width, height, backgroundColor, cleanBgBase64, layers)
                    setExportMenuOpen(false)
                  }}
                  className="w-full text-left px-3.5 py-2.5 lg:py-2 hover:bg-slate-100"
                >
                  Export Layered PSD
                </button>
                <button
                  onClick={() => {
                    exportTemplateJsonFile(exportTemplateJson('Post Template', 'Custom'))
                    setExportMenuOpen(false)
                  }}
                  className="w-full text-left px-3.5 py-2.5 lg:py-2 hover:bg-slate-100"
                >
                  Export template.json
                </button>
                <button
                  onClick={() => {
                    handleSaveToLibrary()
                    setExportMenuOpen(false)
                  }}
                  className="w-full text-left px-3.5 py-2.5 lg:py-2 hover:bg-slate-100 sm:hidden border-t border-slate-100 font-medium text-emerald-700"
                >
                  Save to Team Library
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace: Split-screen on mobile when editing (Canvas ALWAYS visible!), 3-column on lg+ */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
        {/* Desktop Left Sidebar */}
        <div className="hidden lg:flex lg:w-auto h-full">
          <LeftSidebar />
        </div>

        {/* Canvas (Always visible! Shrinks cleanly to top 44% on mobile when bottom sheet is open) */}
        <div
          className={`min-h-0 flex flex-col overflow-hidden transition-all ${
            mobilePanel === 'canvas' ? 'flex-1' : 'h-[43dvh] lg:h-auto lg:flex-1 shrink-0 border-b border-slate-200 lg:border-b-0'
          }`}
        >
          <CanvasStage ref={stageRef} onSaveShortcut={handleSaveToLibrary} compactMobile={mobilePanel !== 'canvas'} />
        </div>

        {/* Desktop Right Inspector */}
        <div className="hidden lg:flex lg:w-auto h-full">
          <RightInspector />
        </div>

        {/* Mobile Split Bottom Sheet (Canvas stays live & visible above!) */}
        {mobilePanel !== 'canvas' && (
          <div className="lg:hidden flex-1 min-h-0 flex flex-col bg-white rounded-t-2xl shadow-[0_-6px_24px_rgba(0,0,0,0.08)] overflow-hidden">
            <div className="h-10 px-4 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/80">
              <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                {mobilePanel === 'left' ? 'Templates & Brand' : 'Layers & Edit'}
              </span>
              <button
                onClick={() => setMobilePanel('canvas')}
                className="px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-semibold"
              >
                Done
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden flex">
              {mobilePanel === 'left' ? <LeftSidebar /> : <RightInspector />}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Bottom Navigation (Spacious 56px touch bar) */}
      <nav className="lg:hidden h-14 border-t border-slate-200 bg-white grid grid-cols-3 text-sm font-medium shrink-0">
        <button
          onClick={() => setMobilePanel('canvas')}
          className={`flex items-center justify-center gap-1.5 ${mobilePanel === 'canvas' ? 'text-violet-700 bg-violet-50 font-semibold' : 'text-slate-600'}`}
        >
          Canvas
        </button>
        <button
          onClick={() => setMobilePanel(mobilePanel === 'left' ? 'canvas' : 'left')}
          className={`flex items-center justify-center gap-1.5 ${mobilePanel === 'left' ? 'text-violet-700 bg-violet-50 font-semibold' : 'text-slate-600'}`}
        >
          Templates
        </button>
        <button
          onClick={() => setMobilePanel(mobilePanel === 'right' ? 'canvas' : 'right')}
          className={`flex items-center justify-center gap-1.5 ${mobilePanel === 'right' ? 'text-violet-700 bg-violet-50 font-semibold' : 'text-slate-600'}`}
        >
          Layers & Edit
        </button>
      </nav>

      {/* Status Footer (Desktop) */}
      <footer className="hidden lg:flex h-7 border-t border-slate-200 bg-white px-3 items-center justify-between text-[11px] text-slate-500 shrink-0">
        <span>{statusMessage}</span>
        <span>{width} × {height} px • Ctrl+Z / Ctrl+Shift+Z / Ctrl+S • 100% Free Local Vision & LaMa ONNX</span>
      </footer>

      {/* Instagram Feed Preview Modal */}
      {instaPreviewUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInstaPreviewUrl(null)}
        >
          <div
            className="bg-white text-slate-900 rounded-2xl max-w-sm w-full overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 p-0.5">
                  <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-[11px] font-bold text-rose-700">
                    S
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold leading-tight">sakhafellowship</div>
                  <div className="text-[10px] text-slate-500">Vadodara · Sakha Studio</div>
                </div>
              </div>
              <button onClick={() => setInstaPreviewUrl(null)} className="p-1 rounded-full hover:bg-slate-100 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-100 flex items-center justify-center max-h-[58vh] overflow-hidden">
              <img src={instaPreviewUrl} alt="Instagram Post Preview" className="w-full h-auto object-contain" />
            </div>

            <div className="p-3.5 space-y-2">
              <div className="flex items-center justify-between text-slate-800">
                <div className="flex items-center gap-3.5">
                  <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
                  <MessageCircle className="w-5 h-5" />
                  <Send className="w-5 h-5" />
                </div>
                <Bookmark className="w-5 h-5" />
              </div>
              <div className="text-[11px] font-semibold">Liked by sakha_community and 148 others</div>
              <textarea
                rows={3}
                value={instaCaption}
                onChange={(e) => setInstaCaption(e.target.value)}
                className="w-full text-xs text-slate-700 border border-slate-200 rounded-lg p-2 focus:outline-none focus:border-violet-400"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
