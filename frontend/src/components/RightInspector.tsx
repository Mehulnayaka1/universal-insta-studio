import React, { useState } from 'react'
import {
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Trash2,
  ArrowUp,
  ArrowDown,
  Combine,
  SplitSquareHorizontal,
  Scissors,
  Upload,
  AlertTriangle,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  Copy,
} from 'lucide-react'
import { FONTS } from '@/lib/fonts/catalog'
import { ensureFontLoaded } from '@/lib/fonts/loader'
import { useEditorStore } from '../store/useEditorStore'
import type { BlendMode } from '../types/editor'

export function RightInspector() {
  const {
    width: canvasW,
    height: canvasH,
    layers,
    selectedIds,
    selectLayers,
    updateLayer,
    deleteLayer,
    duplicateLayer,
    convertToPhotoFrame,
    alignLayer,
    reorderLayer,
    mergeSelectedLayers,
    splitLayer,
  } = useEditorStore()

  const [cuttingOut, setCuttingOut] = useState(false)
  const [mobileTab, setMobileTab] = useState<'edit' | 'layers'>('layers')
  const selected = layers.find((l) => l.id === selectedIds[0])
  const orderedLayers = [...layers].sort((a, b) => b.zIndex - a.zIndex)

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !selected) return
    const reader = new FileReader()
    reader.onload = () => updateLayer(selected.id, { imageSrc: String(reader.result) })
    reader.readAsDataURL(file)
  }

  const handleCutout = async () => {
    if (!selected) return
    const src = selected.imageSrc || selected.cropBase64
    if (!src) return
    setCuttingOut(true)
    try {
      const { removeBackground } = await import('@imgly/background-removal')
      const blob = await removeBackground(src)
      const reader = new FileReader()
      reader.onload = () => {
        updateLayer(selected.id, { imageSrc: String(reader.result), hasBorder: false })
        setCuttingOut(false)
      }
      reader.readAsDataURL(blob)
    } catch {
      setCuttingOut(false)
    }
  }

  return (
    <aside className="w-full lg:w-80 bg-white border-l border-slate-200 flex flex-col h-full shrink-0 text-slate-800">
      {/* Mobile Sub-tabs: Edit Selected vs Layers List */}
      <div className="lg:hidden grid grid-cols-2 border-b border-slate-200 bg-slate-50 text-xs font-semibold shrink-0">
        <button
          onClick={() => setMobileTab('layers')}
          className={`py-2.5 ${mobileTab === 'layers' ? 'bg-white text-violet-700 border-b-2 border-violet-600' : 'text-slate-500'}`}
        >
          Layers ({layers.length})
        </button>
        <button
          onClick={() => setMobileTab('edit')}
          className={`py-2.5 ${mobileTab === 'edit' ? 'bg-white text-violet-700 border-b-2 border-violet-600' : 'text-slate-500'}`}
        >
          {selected ? `Edit ${selected.type}` : 'Properties'}
        </button>
      </div>

      {/* Properties Section */}
      <div className={`${mobileTab === 'edit' ? 'flex-1' : 'hidden'} lg:block p-3 border-b border-slate-200 overflow-y-auto lg:max-h-[58%] space-y-3`}>
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {selected ? `${selected.type} Properties` : 'Inspector'}
          </span>
          <div className="flex items-center gap-1">
            {selectedIds.length >= 2 && (
              <button
                onClick={mergeSelectedLayers}
                className="flex items-center gap-1 text-[11px] bg-violet-600 hover:bg-violet-500 text-white px-2 py-0.5 rounded"
              >
                <Combine className="w-3 h-3" /> Merge ({selectedIds.length})
              </button>
            )}
            {selected && selectedIds.length === 1 && (
              <>
                <button
                  onClick={() => duplicateLayer(selected.id)}
                  title="Duplicate (Ctrl+D)"
                  className="flex items-center gap-1 text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-0.5 rounded"
                >
                  <Copy className="w-3 h-3" />
                </button>
                <button
                  onClick={() => splitLayer(selected.id)}
                  title="Split box in half"
                  className="flex items-center gap-1 text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-0.5 rounded"
                >
                  <SplitSquareHorizontal className="w-3 h-3" /> Split
                </button>
              </>
            )}
          </div>
        </div>

        {!selected && (
          <p className="text-xs text-slate-500">
            Click any layer on the canvas to free-transform, align, add drop shadow, or change blend mode. Shortcuts: <strong>Ctrl+Z</strong> Undo · <strong>Ctrl+Shift+Z</strong> Redo · <strong>Ctrl+S</strong> Save.
          </p>
        )}

        {selected && (
          <div className="space-y-2.5 text-xs">
            {/* Alignment Toolbar */}
            <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg p-1">
              <button onClick={() => alignLayer(selected.id, 'left')} title="Align Left" className="p-1.5 hover:bg-white rounded">
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => alignLayer(selected.id, 'center')} title="Align Center" className="p-1.5 hover:bg-white rounded">
                <AlignCenter className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => alignLayer(selected.id, 'right')} title="Align Right" className="p-1.5 hover:bg-white rounded">
                <AlignRight className="w-3.5 h-3.5" />
              </button>
              <span className="w-px h-4 bg-slate-200" />
              <button onClick={() => alignLayer(selected.id, 'top')} title="Align Top" className="p-1.5 hover:bg-white rounded">
                <AlignVerticalJustifyStart className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => alignLayer(selected.id, 'middle')} title="Align Middle" className="p-1.5 hover:bg-white rounded">
                <AlignVerticalJustifyCenter className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => alignLayer(selected.id, 'bottom')} title="Align Bottom" className="p-1.5 hover:bg-white rounded">
                <AlignVerticalJustifyEnd className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Percentage Width & Height Sliders + Exact X/Y/W/H */}
            <div className="space-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-2">
              <label className="block">
                <div className="flex justify-between text-[10px] text-slate-600">
                  <span>Width ({Math.round((selected.w / canvasW) * 100)}%)</span>
                  <span className="font-mono">{selected.w}px</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={120}
                  value={Math.max(5, Math.min(120, Math.round((selected.w / canvasW) * 100)))}
                  onChange={(e) => updateLayer(selected.id, { w: Math.round((Number(e.target.value) / 100) * canvasW) }, false)}
                  className="w-full accent-violet-600"
                />
              </label>
              <label className="block">
                <div className="flex justify-between text-[10px] text-slate-600">
                  <span>Height ({Math.round((selected.h / canvasH) * 100)}%)</span>
                  <span className="font-mono">{selected.h}px</span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={120}
                  value={Math.max(3, Math.min(120, Math.round((selected.h / canvasH) * 100)))}
                  onChange={(e) => updateLayer(selected.id, { h: Math.round((Number(e.target.value) / 100) * canvasH) }, false)}
                  className="w-full accent-violet-600"
                />
              </label>
              <div className="grid grid-cols-4 gap-1.5 pt-1">
                {(['x', 'y', 'w', 'h'] as const).map((k) => (
                  <label key={k} className="block">
                    <span className="text-[10px] text-slate-500 uppercase">{k}</span>
                    <input
                      type="number"
                      value={selected[k]}
                      onChange={(e) => updateLayer(selected.id, { [k]: Number(e.target.value) })}
                      className="w-full bg-white border border-slate-200 rounded px-1.5 py-0.5 text-slate-900"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] text-slate-500">Rotation ({selected.rotation}°)</span>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={selected.rotation}
                  onChange={(e) => updateLayer(selected.id, { rotation: Number(e.target.value) }, false)}
                  className="w-full accent-violet-600"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-slate-500">Opacity ({Math.round(selected.opacity * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={selected.opacity}
                  onChange={(e) => updateLayer(selected.id, { opacity: Number(e.target.value) }, false)}
                  className="w-full accent-violet-600"
                />
              </label>
            </div>

            {/* Effects & Blend Mode */}
            <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-600">Blend Mode</span>
                <select
                  value={selected.blendMode || 'source-over'}
                  onChange={(e) => updateLayer(selected.id, { blendMode: e.target.value as BlendMode })}
                  className="bg-white border border-slate-200 rounded px-2 py-0.5 text-xs"
                >
                  <option value="source-over">Normal</option>
                  <option value="multiply">Multiply</option>
                  <option value="screen">Screen</option>
                  <option value="overlay">Overlay</option>
                  <option value="darken">Darken</option>
                  <option value="lighten">Lighten</option>
                  <option value="soft-light">Soft Light</option>
                </select>
              </div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(selected.shadowEnabled)}
                    onChange={(e) =>
                      updateLayer(selected.id, {
                        shadowEnabled: e.target.checked,
                        shadowBlur: selected.shadowBlur ?? 18,
                        shadowOffsetX: selected.shadowOffsetX ?? 4,
                        shadowOffsetY: selected.shadowOffsetY ?? 8,
                        shadowOpacity: selected.shadowOpacity ?? 0.28,
                      })
                    }
                    className="accent-violet-600"
                  />
                  Drop Shadow
                </label>
                {selected.shadowEnabled && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-500">Blur</span>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={selected.shadowBlur ?? 18}
                      onChange={(e) => updateLayer(selected.id, { shadowBlur: Number(e.target.value) })}
                      className="w-12 bg-white border border-slate-200 rounded px-1 py-0.5 text-xs"
                    />
                  </div>
                )}
              </div>
            </div>

            {selected.type === 'text' && (
              <div className="space-y-2 pt-1 border-t border-slate-200">
                <textarea
                  rows={3}
                  value={selected.content || ''}
                  onChange={(e) => updateLayer(selected.id, { content: e.target.value }, false)}
                  className="w-full bg-slate-50 border border-slate-200 rounded p-2 text-xs text-slate-900"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={selected.fontFamily || 'Inter'}
                    onChange={(e) => {
                      ensureFontLoaded(e.target.value)
                      updateLayer(selected.id, { fontFamily: e.target.value })
                    }}
                    className="bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-900"
                  >
                    {FONTS.slice(0, 120).map((f) => (
                      <option key={f.family} value={f.family}>
                        {f.family}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={8}
                    max={220}
                    value={selected.fontSize || 32}
                    onChange={(e) => updateLayer(selected.id, { fontSize: Number(e.target.value) })}
                    className="bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs text-slate-900"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={selected.color || '#111111'}
                    onChange={(e) => updateLayer(selected.id, { color: e.target.value })}
                    className="w-8 h-7 rounded cursor-pointer border border-slate-200"
                  />
                  <select
                    value={selected.textAlign || 'left'}
                    onChange={(e) => updateLayer(selected.id, { textAlign: e.target.value as any })}
                    className="bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs flex-1"
                  >
                    <option value="left">Align Left</option>
                    <option value="center">Align Center</option>
                    <option value="right">Align Right</option>
                  </select>
                  <button
                    onClick={() =>
                      updateLayer(selected.id, {
                        fontWeight: selected.fontWeight === 700 ? 400 : 700,
                      })
                    }
                    className={`px-2 py-1 rounded border text-xs font-bold ${
                      selected.fontWeight === 700 ? 'bg-violet-600 border-violet-600 text-white' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    B
                  </button>
                </div>
              </div>
            )}

            {(selected.type === 'photo' || selected.type === 'logo') && (
              <div className="space-y-2 pt-1 border-t border-slate-200">
                <div className="flex gap-2">
                  <label className="flex-1 flex items-center justify-center gap-1.5 bg-violet-600 hover:bg-violet-500 text-white rounded-lg py-1.5 cursor-pointer font-medium">
                    <Upload className="w-3.5 h-3.5" /> Replace Photo
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                  <button
                    onClick={handleCutout}
                    disabled={cuttingOut}
                    title="Auto-cutout subject to fit this frame"
                    className="flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg px-2.5 py-1.5 font-medium disabled:opacity-50"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    {cuttingOut ? 'Cutting...' : 'Auto Cutout'}
                  </button>
                </div>

                {/* Inside Image Pan / Zoom / Link Controls */}
                <div className="p-2 bg-sky-50/70 border border-sky-200 rounded-lg space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-sky-900">Inside Image Transform</span>
                    <button
                      onClick={() => updateLayer(selected.id, { imageLinked: selected.imageLinked === false })}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-sky-200 text-sky-700 font-medium"
                    >
                      {selected.imageLinked === false ? '🔓 Unlinked' : '🔗 Linked'}
                    </button>
                  </div>
                  <label className="block">
                    <div className="flex justify-between text-[10px] text-slate-600">
                      <span>Image Zoom</span>
                      <span>{Math.round((selected.imageScale ?? 1) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={250}
                      value={Math.round((selected.imageScale ?? 1) * 100)}
                      onChange={(e) => updateLayer(selected.id, { imageScale: Number(e.target.value) / 100 }, false)}
                      className="w-full accent-sky-600"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[10px] text-slate-600">Pan X ({selected.imageOffsetX ?? 0})</span>
                      <input
                        type="range"
                        min={-300}
                        max={300}
                        value={selected.imageOffsetX ?? 0}
                        onChange={(e) => updateLayer(selected.id, { imageOffsetX: Number(e.target.value) }, false)}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-slate-600">Pan Y ({selected.imageOffsetY ?? 0})</span>
                      <input
                        type="range"
                        min={-300}
                        max={300}
                        value={selected.imageOffsetY ?? 0}
                        onChange={(e) => updateLayer(selected.id, { imageOffsetY: Number(e.target.value) }, false)}
                        className="w-full accent-sky-600"
                      />
                    </label>
                  </div>
                  <label className="block">
                    <span className="text-[10px] text-slate-600">Image Rotate ({selected.imageRotation ?? 0}°)</span>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={selected.imageRotation ?? 0}
                      onChange={(e) => updateLayer(selected.id, { imageRotation: Number(e.target.value) }, false)}
                      className="w-full accent-sky-600"
                    />
                  </label>
                </div>

                <label className="flex items-center justify-between text-slate-600">
                  <span>Corner Radius ({selected.cornerRadius || 0}px)</span>
                  <input
                    type="range"
                    min={0}
                    max={120}
                    value={selected.cornerRadius || 0}
                    onChange={(e) => updateLayer(selected.id, { cornerRadius: Number(e.target.value) }, false)}
                    className="w-28 accent-violet-600"
                  />
                </label>
              </div>
            )}

            {(selected.type === 'shape' || selected.type === 'button' || selected.type === 'icon') && (
              <div className="space-y-2 pt-1 border-t border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">Fill:</span>
                  <input
                    type="color"
                    value={selected.fill || '#cbd5e1'}
                    onChange={(e) => updateLayer(selected.id, { fill: e.target.value })}
                    className="w-8 h-7 rounded cursor-pointer border border-slate-200"
                  />
                  <span className="text-slate-500 ml-2">Radius:</span>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={selected.cornerRadius || 0}
                    onChange={(e) => updateLayer(selected.id, { cornerRadius: Number(e.target.value) })}
                    className="w-16 bg-slate-50 border border-slate-200 rounded px-2 py-1"
                  />
                </div>
                {(selected.type === 'shape' || selected.type === 'button') && (
                  <button
                    onClick={() => convertToPhotoFrame(selected.id)}
                    className="w-full py-1.5 rounded-lg bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-700 font-semibold text-xs"
                  >
                    🖼 Convert Shape to Photo Frame
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Layers List */}
      <div className={`${mobileTab === 'layers' ? 'flex-1' : 'hidden'} lg:block p-3 lg:flex-1 overflow-y-auto space-y-2 lg:space-y-1.5`}>
        <div className="hidden lg:block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
          Layers ({layers.length})
        </div>
        {orderedLayers.map((l) => {
          const isSel = selectedIds.includes(l.id)
          const lowConf = l.confidence !== undefined && l.confidence < 0.72
          return (
            <div
              key={l.id}
              onClick={(e) => {
                selectLayers(
                  e.shiftKey
                    ? isSel
                      ? selectedIds.filter((x) => x !== l.id)
                      : [...selectedIds, l.id]
                    : [l.id]
                )
                setMobileTab('edit')
              }}
              className={`flex items-center gap-2 px-3 py-2.5 lg:px-2 lg:py-1.5 rounded-xl lg:rounded-lg text-sm lg:text-xs cursor-pointer border ${
                isSel ? 'bg-violet-50 border-violet-400 text-violet-950 font-medium' : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              <span className="text-[10px] uppercase px-1 rounded bg-slate-100 text-slate-500">{l.type}</span>
              <span className="truncate flex-1">{l.name}</span>
              {lowConf && (
                <span title={`Low confidence (${Math.round((l.confidence || 0) * 100)}%) — please verify`}>
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                </span>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); reorderLayer(l.id, 'up') }}
                className="p-0.5 text-slate-400 hover:text-slate-800"
                title="Bring Forward"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); reorderLayer(l.id, 'down') }}
                className="p-0.5 text-slate-400 hover:text-slate-800"
                title="Send Backward"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); updateLayer(l.id, { locked: !l.locked }) }}
                className="p-0.5 text-slate-400 hover:text-slate-800"
                title={l.locked ? 'Unlock' : 'Lock'}
              >
                {l.locked ? <Lock className="w-3 h-3 text-amber-500" /> : <Unlock className="w-3 h-3" />}
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); updateLayer(l.id, { hidden: !l.hidden }) }}
                className="p-0.5 text-slate-400 hover:text-slate-800"
                title={l.hidden ? 'Show' : 'Hide'}
              >
                {l.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); deleteLayer(l.id) }}
                className="p-0.5 text-slate-400 hover:text-rose-600"
                title="Delete"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          )
        })}
      </div>
    </aside>
  )
}
