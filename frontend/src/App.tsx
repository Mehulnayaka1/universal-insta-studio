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
    exportTemplateJson,
    setTeamTemplates,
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
      const res = await fetch('/api/templates')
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
    } catch {
      // offline/dev fallback
    }
  }

  useEffect(() => {
    refreshTeamTemplates()
  }, [])

  const runVisionScan = async (imageBase64: string, frameCount?: number) => {
    setAnalyzing(true, 'Scanning layout with RapidOCR + SemanticCV + LaMa ONNX...')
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
    <div className="h-[100dvh] w-screen flex flex-col bg-slate-950 text-slate-100 select-none overflow-hidden">
      {/* Top Toolbar */}
      <header className="h-14 border-b border-slate-800 bg-slate-900/95 px-2.5 flex items-center gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-2 pr-2 border-r border-slate-800 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Layers className="w-4 h-4 text-white" />
          </div>
          <span className="font-semibold text-sm tracking-tight hidden md:inline">Post Template Creator</span>
        </div>

        {/* Upload Reference & Target Frame Count */}
        <label className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium px-3 py-1.5 rounded-md cursor-pointer transition shrink-0">
          <Sparkles className="w-3.5 h-3.5" />
          {isAnalyzing ? 'Scanning...' : 'Scan Ref'}
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleUploadRef} className="hidden" />
        </label>

        <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-md px-2 py-1 text-xs shrink-0">
          <span className="text-slate-400">Frames:</span>
          <input
            type="number"
            min={1}
            max={12}
            placeholder="Auto"
            value={targetFrames}
            onChange={(e) => setTargetFrames(e.target.value)}
            className="w-10 bg-transparent text-slate-100 focus:outline-none text-center"
          />
          {refImageBase64 && (
            <button
              onClick={() => runVisionScan(refImageBase64, targetFrames ? parseInt(targetFrames, 10) : undefined)}
              title="Re-scan with target frame count"
              className="text-indigo-400 hover:text-indigo-300"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Size Presets */}
        <select
          value={`${width}x${height}`}
          onChange={(e) => {
            const [w, h] = e.target.value.split('x').map(Number)
            if (w && h) setCanvasSize(w, h, true)
          }}
          className="bg-slate-950 border border-slate-800 rounded-md px-2 py-1.5 text-xs text-slate-200 shrink-0"
        >
          {SIZE_PRESETS.map((p) => (
            <option key={p.label} value={`${p.width}x${p.height}`}>
              {p.label} ({p.width}×{p.height})
            </option>
          ))}
          {!SIZE_PRESETS.some((p) => p.width === width && p.height === height) && (
            <option value={`${width}x${height}`}>
              Ref Size ({width}×{height})
            </option>
          )}
        </select>

        {/* Reference Overlay Opacity QA */}
        {refImageBase64 && (
          <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-md px-2.5 py-1 text-xs shrink-0">
            <span className="text-slate-400">Overlay:</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={refOpacity}
              onChange={(e) => setRefOpacity(Number(e.target.value))}
              className="w-16 accent-amber-400"
            />
            <span className="w-8 text-right font-mono text-[11px]">{Math.round(refOpacity * 100)}%</span>
          </div>
        )}

        <button
          onClick={() => {
            setDrawMode(!drawMode)
            setMobilePanel('canvas')
          }}
          className={`flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-md border shrink-0 ${drawMode ? 'bg-sky-600 border-sky-400 text-white' : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'}`}
          title="Draw a missing photo frame box on canvas"
        >
          <SquareDashedMousePointer className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Draw Box</span>
        </button>

        <div className="ml-auto flex items-center gap-1.5 shrink-0">
          <button onClick={undo} className="p-1.5 rounded hover:bg-slate-800 text-slate-300" title="Undo">
            <Undo2 className="w-4 h-4" />
          </button>
          <button onClick={redo} className="p-1.5 rounded hover:bg-slate-800 text-slate-300" title="Redo">
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="hidden sm:flex items-center gap-1 bg-slate-950 border border-slate-800 rounded px-1.5 py-1 text-xs">
            <button onClick={() => setZoom(zoom - 0.1)} className="text-slate-400 hover:text-white">
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="w-10 text-center font-mono">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(zoom + 0.1)} className="text-slate-400 hover:text-white">
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={openInstaPreview}
            title="Preview post inside Instagram Feed"
            className="flex items-center gap-1 bg-pink-600/90 hover:bg-pink-500 text-white text-xs px-2.5 py-1.5 rounded-md"
          >
            <Smartphone className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Insta Preview</span>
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
              className="flex items-center gap-1 bg-[#a61c1c] hover:bg-[#8c1616] text-white text-xs font-semibold px-3 py-1.5 rounded-md shadow-sm"
            >
              Apply to IG Slide
            </button>
          )}

          <button
            onClick={handleSelfUpdate}
            disabled={updatingServer}
            title="Pull latest updates from GitHub & restart server"
            className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs px-2.5 py-1.5 rounded-md disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${updatingServer ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{updatingServer ? 'Updating...' : 'Update App'}</span>
          </button>

          <button
            onClick={handleSaveToLibrary}
            className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs px-2.5 py-1.5 rounded-md"
          >
            <Save className="w-3.5 h-3.5 text-emerald-400" /> <span className="hidden sm:inline">Save</span>
          </button>

          <div className="relative">
            <button
              onClick={() => setExportMenuOpen(!exportMenuOpen)}
              className="flex items-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium px-3 py-1.5 rounded-md"
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            {exportMenuOpen && (
              <div className="absolute right-0 mt-1 w-44 bg-slate-900 border border-slate-700 rounded-lg shadow-xl py-1 z-50 text-xs">
                <button
                  onClick={() => {
                    exportStageImage(stageRef.current, 'png', width, height)
                    setExportMenuOpen(false)
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800"
                >
                  Export PNG
                </button>
                <button
                  onClick={() => {
                    exportStageImage(stageRef.current, 'jpeg', width, height)
                    setExportMenuOpen(false)
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800"
                >
                  Export JPG
                </button>
                <button
                  onClick={() => {
                    exportLayeredPsd(width, height, backgroundColor, cleanBgBase64, layers)
                    setExportMenuOpen(false)
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800"
                >
                  Export Layered PSD
                </button>
                <button
                  onClick={() => {
                    exportTemplateJsonFile(exportTemplateJson('Post Template', 'Custom'))
                    setExportMenuOpen(false)
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800"
                >
                  Export template.json
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace (Responsive: 3-column on lg+, drawer-switched on mobile) */}
      <div className="relative flex-1 flex overflow-hidden">
        <div className={`${mobilePanel === 'left' ? 'flex absolute inset-0 z-30 w-full' : 'hidden'} lg:static lg:flex lg:w-auto`}>
          <LeftSidebar />
        </div>

        <CanvasStage ref={stageRef} />

        <div className={`${mobilePanel === 'right' ? 'flex absolute inset-0 z-30 w-full justify-end bg-black/50' : 'hidden'} lg:static lg:flex lg:w-auto`}>
          <RightInspector />
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden h-12 border-t border-slate-800 bg-slate-900 grid grid-cols-3 text-xs font-medium shrink-0">
        <button
          onClick={() => setMobilePanel('canvas')}
          className={`flex items-center justify-center gap-1.5 ${mobilePanel === 'canvas' ? 'text-indigo-400 bg-slate-800/70' : 'text-slate-400'}`}
        >
          Canvas
        </button>
        <button
          onClick={() => setMobilePanel(mobilePanel === 'left' ? 'canvas' : 'left')}
          className={`flex items-center justify-center gap-1.5 ${mobilePanel === 'left' ? 'text-indigo-400 bg-slate-800/70' : 'text-slate-400'}`}
        >
          Templates & Brand
        </button>
        <button
          onClick={() => setMobilePanel(mobilePanel === 'right' ? 'canvas' : 'right')}
          className={`flex items-center justify-center gap-1.5 ${mobilePanel === 'right' ? 'text-indigo-400 bg-slate-800/70' : 'text-slate-400'}`}
        >
          Layers & Edit
        </button>
      </nav>

      {/* Status Footer (Desktop) */}
      <footer className="hidden lg:flex h-7 border-t border-slate-800 bg-slate-900 px-3 items-center justify-between text-[11px] text-slate-400 shrink-0">
        <span>{statusMessage}</span>
        <span>{width} × {height} px • 100% Free Local Vision & LaMa ONNX</span>
      </footer>

      {/* Instagram Feed Preview Modal */}
      {instaPreviewUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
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
              <button
                onClick={() => setInstaPreviewUrl(null)}
                className="p-1 rounded-full hover:bg-slate-100 text-slate-500"
              >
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
                className="w-full text-xs text-slate-700 border border-slate-200 rounded-lg p-2 focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
