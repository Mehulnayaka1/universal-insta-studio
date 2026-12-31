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
} from 'lucide-react'
import { FONTS } from '@/lib/fonts/catalog'
import { ensureFontLoaded } from '@/lib/fonts/loader'
import { useEditorStore } from '../store/useEditorStore'

export function RightInspector() {
  const {
    layers,
    selectedIds,
    selectLayers,
    updateLayer,
    deleteLayer,
    reorderLayer,
    mergeSelectedLayers,
    splitLayer,
  } = useEditorStore()

  const [cuttingOut, setCuttingOut] = useState(false)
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
    <aside className="w-full sm:w-80 bg-slate-900 border-l border-slate-800 flex flex-col h-full shrink-0">
      {/* Properties Section */}
      <div className="p-3 border-b border-slate-800 overflow-y-auto max-h-[54%] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {selected ? `${selected.type} Properties` : 'Inspector'}
          </span>
          {selectedIds.length >= 2 && (
            <button
              onClick={mergeSelectedLayers}
              className="flex items-center gap-1 text-[11px] bg-indigo-600 hover:bg-indigo-500 text-white px-2 py-0.5 rounded"
            >
              <Combine className="w-3 h-3" /> Merge ({selectedIds.length})
            </button>
          )}
          {selected && selectedIds.length === 1 && (
            <button
              onClick={() => splitLayer(selected.id)}
              title="Split box in half"
              className="flex items-center gap-1 text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-200 px-2 py-0.5 rounded"
            >
              <SplitSquareHorizontal className="w-3 h-3" /> Split
            </button>
          )}
        </div>

        {!selected && (
          <p className="text-xs text-slate-500">
            Click any layer on the canvas or in the list below to edit text, fonts, colors, or swap photos. Hold Shift to multi-select & merge.
          </p>
        )}

        {selected && (
          <div className="space-y-2.5 text-xs">
            <div className="grid grid-cols-4 gap-1.5">
              {(['x', 'y', 'w', 'h'] as const).map((k) => (
                <label key={k} className="block">
                  <span className="text-[10px] text-slate-400 uppercase">{k}</span>
                  <input
                    type="number"
                    value={selected[k]}
                    onChange={(e) => updateLayer(selected.id, { [k]: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-slate-100"
                  />
                </label>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] text-slate-400">Rotation ({selected.rotation}°)</span>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={selected.rotation}
                  onChange={(e) => updateLayer(selected.id, { rotation: Number(e.target.value) }, false)}
                  className="w-full accent-indigo-500"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-slate-400">Opacity ({Math.round(selected.opacity * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={selected.opacity}
                  onChange={(e) => updateLayer(selected.id, { opacity: Number(e.target.value) }, false)}
                  className="w-full accent-indigo-500"
                />
              </label>
            </div>

            {selected.type === 'text' && (
              <div className="space-y-2 pt-1 border-t border-slate-800">
                <textarea
                  rows={3}
                  value={selected.content || ''}
                  onChange={(e) => updateLayer(selected.id, { content: e.target.value }, false)}
                  className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-xs text-slate-100"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={selected.fontFamily || 'Inter'}
                    onChange={(e) => {
                      ensureFontLoaded(e.target.value)
                      updateLayer(selected.id, { fontFamily: e.target.value })
                    }}
                    className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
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
                    className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={selected.color || '#111111'}
                    onChange={(e) => updateLayer(selected.id, { color: e.target.value })}
                    className="w-8 h-7 rounded bg-transparent cursor-pointer"
                  />
                  <select
                    value={selected.textAlign || 'left'}
                    onChange={(e) => updateLayer(selected.id, { textAlign: e.target.value as any })}
                    className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs flex-1"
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
                    className={`px-2 py-1 rounded border text-xs font-bold ${selected.fontWeight === 700 ? 'bg-indigo-600 border-indigo-500' : 'bg-slate-950 border-slate-700'}`}
                  >
                    B
                  </button>
                </div>
              </div>
            )}

            {(selected.type === 'photo' || selected.type === 'logo') && (
              <div className="space-y-2 pt-1 border-t border-slate-800">
                <div className="flex gap-2">
                  <label className="flex-1 flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded py-1.5 cursor-pointer font-medium">
                    <Upload className="w-3.5 h-3.5" /> Replace Photo
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                  <button
                    onClick={handleCutout}
                    disabled={cuttingOut}
                    className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded px-2.5 py-1.5 disabled:opacity-50"
                  >
                    <Scissors className="w-3.5 h-3.5 text-emerald-400" />
                    {cuttingOut ? 'Cutting...' : 'Cutout'}
                  </button>
                </div>
                <label className="flex items-center justify-between text-slate-300">
                  <span>Corner Radius ({selected.cornerRadius || 0}px)</span>
                  <input
                    type="range"
                    min={0}
                    max={120}
                    value={selected.cornerRadius || 0}
                    onChange={(e) => updateLayer(selected.id, { cornerRadius: Number(e.target.value) }, false)}
                    className="w-28 accent-indigo-500"
                  />
                </label>
              </div>
            )}

            {(selected.type === 'shape' || selected.type === 'button' || selected.type === 'icon') && (
              <div className="flex items-center gap-2 pt-1 border-t border-slate-800">
                <span className="text-slate-400">Fill:</span>
                <input
                  type="color"
                  value={selected.fill || '#cbd5e1'}
                  onChange={(e) => updateLayer(selected.id, { fill: e.target.value })}
                  className="w-8 h-7 rounded cursor-pointer"
                />
                <span className="text-slate-400 ml-2">Radius:</span>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={selected.cornerRadius || 0}
                  onChange={(e) => updateLayer(selected.id, { cornerRadius: Number(e.target.value) })}
                  className="w-16 bg-slate-950 border border-slate-700 rounded px-2 py-1"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Layers List */}
      <div className="p-3 flex-1 overflow-y-auto space-y-1.5">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
          Layers ({layers.length})
        </div>
        {orderedLayers.map((l) => {
          const isSel = selectedIds.includes(l.id)
          const lowConf = l.confidence !== undefined && l.confidence < 0.72
          return (
            <div
              key={l.id}
              onClick={(e) =>
                selectLayers(
                  e.shiftKey
                    ? isSel
                      ? selectedIds.filter((x) => x !== l.id)
                      : [...selectedIds, l.id]
                    : [l.id]
                )
              }
              className={`flex items-center gap-1.5 px-2 py-1.5 rounded text-xs cursor-pointer border ${isSel ? 'bg-indigo-600/20 border-indigo-500 text-white' : 'bg-slate-950 border-slate-800/80 text-slate-300 hover:border-slate-700'}`}
            >
              <span className="text-[10px] uppercase px-1 rounded bg-slate-800 text-slate-400">{l.type}</span>
              <span className="truncate flex-1">{l.name}</span>
              {lowConf && (
                <span title={`Low confidence (${Math.round((l.confidence || 0) * 100)}%) — please verify`}>
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                </span>
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  reorderLayer(l.id, 'up')
                }}
                className="p-0.5 text-slate-400 hover:text-white"
                title="Bring Forward"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  reorderLayer(l.id, 'down')
                }}
                className="p-0.5 text-slate-400 hover:text-white"
                title="Send Backward"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  updateLayer(l.id, { locked: !l.locked })
                }}
                className="p-0.5 text-slate-400 hover:text-white"
                title={l.locked ? 'Unlock' : 'Lock'}
              >
                {l.locked ? <Lock className="w-3 h-3 text-amber-400" /> : <Unlock className="w-3 h-3" />}
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  updateLayer(l.id, { hidden: !l.hidden })
                }}
                className="p-0.5 text-slate-400 hover:text-white"
                title={l.hidden ? 'Show' : 'Hide'}
              >
                {l.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  deleteLayer(l.id)
                }}
                className="p-0.5 text-slate-400 hover:text-rose-400"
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
