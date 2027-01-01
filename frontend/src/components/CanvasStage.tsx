import React, { useEffect, useRef, useState } from 'react'
import { Stage, Layer, Rect, Text, Image as KonvaImage, Transformer, Group, Path, Line } from 'react-konva'
import type Konva from 'konva'
import { Plus, Copy, Trash2 } from 'lucide-react'
import { useEditorStore } from '../store/useEditorStore'
import type { StudioLayer } from '../types/editor'

function useHtmlImage(src?: string | null) {
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  useEffect(() => {
    if (!src) {
      setImg(null)
      return
    }
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => setImg(image)
    image.onerror = () => setImg(null)
    image.src = src
  }, [src])
  return img
}

function shadowProps(layer: StudioLayer) {
  if (!layer.shadowEnabled) return { shadowEnabled: false }
  return {
    shadowEnabled: true,
    shadowColor: layer.shadowColor || '#000000',
    shadowBlur: layer.shadowBlur ?? 18,
    shadowOffsetX: layer.shadowOffsetX ?? 4,
    shadowOffsetY: layer.shadowOffsetY ?? 8,
    shadowOpacity: layer.shadowOpacity ?? 0.28,
  }
}

function PhotoFrameNode({
  layer,
  isSelected,
  editingInside,
  onSelect,
  onEnterEditInside,
  onContextMenu,
  onChange,
  onSnap,
}: {
  layer: StudioLayer
  isSelected: boolean
  editingInside: boolean
  onSelect: (e: any) => void
  onEnterEditInside: () => void
  onContextMenu: (e: any) => void
  onChange: (patch: Partial<StudioLayer>) => void
  onSnap: (node: Konva.Node) => void
}) {
  const img = useHtmlImage(layer.imageSrc || layer.cropBase64)
  const w = layer.w
  const h = layer.h
  const imgScale = layer.imageScale ?? 1
  const imgOffX = layer.imageOffsetX ?? 0
  const imgOffY = layer.imageOffsetY ?? 0
  const imgRot = layer.imageRotation ?? 0

  let baseW = w
  let baseH = h
  if (img && img.width > 0 && img.height > 0) {
    const scale = Math.max(w / img.width, h / img.height)
    baseW = img.width * scale * imgScale
    baseH = img.height * scale * imgScale
  }

  return (
    <Group
      id={layer.id}
      x={layer.x}
      y={layer.y}
      width={w}
      height={h}
      rotation={layer.rotation}
      opacity={layer.opacity}
      globalCompositeOperation={layer.blendMode || 'source-over'}
      draggable={!layer.locked && !editingInside}
      onClick={onSelect}
      onTap={onSelect}
      onDblClick={onEnterEditInside}
      onContextMenu={onContextMenu}
      onDragMove={(e) => onSnap(e.target)}
      onDragEnd={(e) => onChange({ x: Math.round(e.target.x()), y: Math.round(e.target.y()) })}
      onTransformEnd={(e) => {
        const node = e.target
        const sx = node.scaleX()
        const sy = node.scaleY()
        node.scaleX(1)
        node.scaleY(1)
        onChange({
          x: Math.round(node.x()),
          y: Math.round(node.y()),
          w: Math.max(20, Math.round(w * sx)),
          h: Math.max(20, Math.round(h * sy)),
          rotation: Math.round(node.rotation()),
        })
      }}
    >
      <Rect
        width={w}
        height={h}
        fill={layer.fill || '#e2e8f0'}
        cornerRadius={layer.cornerRadius || 0}
        {...shadowProps(layer)}
      />
      <Group
        clipFunc={(ctx) => {
          const r = layer.cornerRadius || 0
          ctx.beginPath()
          ctx.roundRect(0, 0, w, h, r)
          ctx.closePath()
        }}
      >
        {img && (
          <KonvaImage
            image={img}
            x={w / 2 + imgOffX}
            y={h / 2 + imgOffY}
            offsetX={baseW / 2}
            offsetY={baseH / 2}
            width={baseW}
            height={baseH}
            rotation={imgRot}
            draggable={editingInside}
            onDragEnd={(e) => {
              e.cancelBubble = true
              onChange({
                imageOffsetX: Math.round(e.target.x() - w / 2),
                imageOffsetY: Math.round(e.target.y() - h / 2),
              })
            }}
          />
        )}
        {!img && (
          <Text
            text="Drop Photo Here"
            width={w}
            height={h}
            align="center"
            verticalAlign="middle"
            fontSize={Math.max(14, Math.min(24, w * 0.08))}
            fill="#64748b"
          />
        )}
      </Group>
      {layer.hasBorder && (
        <Rect
          width={w}
          height={h}
          stroke={editingInside ? '#0ea5e9' : layer.borderColor || '#ffffff'}
          strokeWidth={editingInside ? 6 : 4}
          cornerRadius={layer.cornerRadius || 0}
          listening={false}
        />
      )}
      {layer.confidence !== undefined && layer.confidence < 0.72 && !isSelected && (
        <Rect width={w} height={h} stroke="#f59e0b" strokeWidth={3} dash={[8, 6]} listening={false} />
      )}
    </Group>
  )
}

export const CanvasStage = React.forwardRef<
  Konva.Stage,
  { onSaveShortcut?: () => void; compactMobile?: boolean }
>(({ onSaveShortcut, compactMobile }, ref) => {
    const {
      width,
      height,
      backgroundColor,
      cleanBgBase64,
      layers,
      pages,
      activePageIndex,
      selectedIds,
      zoom,
      refImageBase64,
      refOpacity,
      drawMode,
      selectLayers,
      updateLayer,
      addLayer,
      deleteLayer,
      duplicateLayer,
      convertToPhotoFrame,
      nudgeSelected,
      setDrawMode,
      undo,
      redo,
      addPage,
      duplicatePage,
      deletePage,
      setActivePage,
    } = useEditorStore()

    const internalStageRef = useRef<Konva.Stage | null>(null)
    const trRef = useRef<Konva.Transformer | null>(null)
    const bgImg = useHtmlImage(cleanBgBase64)
    const refImg = useHtmlImage(refImageBase64)

    const [guides, setGuides] = useState<{ x?: number; y?: number }>({})
    const [drawBox, setDrawBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
    const [editingTextId, setEditingTextId] = useState<string | null>(null)
    const [editingImageId, setEditingImageId] = useState<string | null>(null)
    const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; layerId: string } | null>(null)

    const setStageRef = (node: Konva.Stage | null) => {
      internalStageRef.current = node
      if (typeof ref === 'function') ref(node)
      else if (ref) (ref as React.MutableRefObject<Konva.Stage | null>).current = node
    }

    // Global Keyboard Shortcuts: Ctrl+Z, Ctrl+Shift+Z / Ctrl+Y, Ctrl+S, Ctrl+D, Delete, Arrows
    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        const tag = (e.target as HTMLElement)?.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

        const mod = e.ctrlKey || e.metaKey
        if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
          e.preventDefault()
          undo()
          return
        }
        if (mod && ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y')) {
          e.preventDefault()
          redo()
          return
        }
        if (mod && e.key.toLowerCase() === 's') {
          e.preventDefault()
          onSaveShortcut?.()
          return
        }
        if (mod && e.key.toLowerCase() === 'd' && selectedIds[0]) {
          e.preventDefault()
          duplicateLayer(selectedIds[0])
          return
        }
        if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0 && !editingTextId) {
          e.preventDefault()
          selectedIds.forEach((id) => deleteLayer(id))
          return
        }
        const step = e.shiftKey ? 10 : 1
        if (e.key === 'ArrowLeft') { e.preventDefault(); nudgeSelected(-step, 0) }
        else if (e.key === 'ArrowRight') { e.preventDefault(); nudgeSelected(step, 0) }
        else if (e.key === 'ArrowUp') { e.preventDefault(); nudgeSelected(0, -step) }
        else if (e.key === 'ArrowDown') { e.preventDefault(); nudgeSelected(0, step) }
      }
      window.addEventListener('keydown', onKeyDown)
      return () => window.removeEventListener('keydown', onKeyDown)
    }, [selectedIds, editingTextId, undo, redo, deleteLayer, duplicateLayer, nudgeSelected, onSaveShortcut])

    useEffect(() => {
      const tr = trRef.current
      const stage = internalStageRef.current
      if (!tr || !stage) return
      const nodes = selectedIds
        .map((id) => stage.findOne(`#${id}`))
        .filter((n): n is Konva.Node => Boolean(n))
      tr.nodes(nodes)
      tr.getLayer()?.batchDraw()
    }, [selectedIds, layers])

    const handleSnap = (node: Konva.Node) => {
      const nw = node.width() * node.scaleX()
      const nh = node.height() * node.scaleY()
      const cx = node.x() + nw / 2
      const cy = node.y() + nh / 2
      const nextGuides: { x?: number; y?: number } = {}

      if (Math.abs(cx - width / 2) < 10) {
        node.x(width / 2 - nw / 2)
        nextGuides.x = width / 2
      } else if (Math.abs(node.x() - 60) < 8) {
        node.x(60)
        nextGuides.x = 60
      } else if (Math.abs(node.x() + nw - (width - 60)) < 8) {
        node.x(width - 60 - nw)
        nextGuides.x = width - 60
      }

      if (Math.abs(cy - height / 2) < 10) {
        node.y(height / 2 - nh / 2)
        nextGuides.y = height / 2
      } else if (Math.abs(node.y() - 60) < 8) {
        node.y(60)
        nextGuides.y = 60
      }
      setGuides(nextGuides)
    }

    const handleDropFile = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault()
      const file = e.dataTransfer.files?.[0]
      if (!file || !file.type.startsWith('image/')) return
      const stage = internalStageRef.current
      if (!stage) return
      const rect = stage.container().getBoundingClientRect()
      const px = (e.clientX - rect.left) / zoom
      const py = (e.clientY - rect.top) / zoom

      const reader = new FileReader()
      reader.onload = () => {
        const dataUrl = String(reader.result)
        const hit = [...layers]
          .reverse()
          .find((l) => (l.type === 'photo' || l.type === 'logo') && px >= l.x && px <= l.x + l.w && py >= l.y && py <= l.y + l.h)
        if (hit) {
          updateLayer(hit.id, { imageSrc: dataUrl })
          selectLayers([hit.id])
        } else {
          addLayer({
            id: `photo_${Date.now()}`,
            type: 'photo',
            name: file.name.slice(0, 20),
            x: Math.max(0, Math.round(px - 180)),
            y: Math.max(0, Math.round(py - 180)),
            w: 360,
            h: 360,
            rotation: 0,
            opacity: 1,
            zIndex: layers.length + 1,
            imageSrc: dataUrl,
            cornerRadius: 8,
          })
        }
      }
      reader.readAsDataURL(file)
    }

    const sortedLayers = [...layers].filter((l) => !l.hidden).sort((a, b) => a.zIndex - b.zIndex)
    const editingLayer = layers.find((l) => l.id === editingTextId)

    const effectiveZoom = compactMobile ? Math.min(zoom, 240 / Math.max(width, height)) : zoom

    return (
      <div
        className="relative flex-1 flex flex-col overflow-hidden bg-[#eef0f4]"
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDropFile}
      >
        <div className={`flex-1 overflow-auto flex items-center justify-center ${compactMobile ? 'p-2' : 'p-4 lg:p-6'}`}>
          <div
            className="relative shadow-xl ring-1 ring-slate-300/80 bg-white"
            style={{ width: width * effectiveZoom, height: height * effectiveZoom }}
          >
            <Stage
              ref={setStageRef}
              width={width * effectiveZoom}
              height={height * effectiveZoom}
              scaleX={effectiveZoom}
              scaleY={effectiveZoom}
              onMouseDown={(e) => {
                setCtxMenu(null)
                if (drawMode) {
                  const pos = e.target.getStage()?.getPointerPosition()
                  if (pos) setDrawBox({ x: pos.x / zoom, y: pos.y / zoom, w: 1, h: 1 })
                  return
                }
                if (e.target === e.target.getStage() || e.target.id() === 'canvas_bg') {
                  selectLayers([])
                  setEditingImageId(null)
                }
              }}
              onMouseMove={(e) => {
                if (!drawMode || !drawBox) return
                const pos = e.target.getStage()?.getPointerPosition()
                if (pos) {
                  setDrawBox({ ...drawBox, w: pos.x / zoom - drawBox.x, h: pos.y / zoom - drawBox.y })
                }
              }}
              onMouseUp={() => {
                setGuides({})
                if (drawMode && drawBox) {
                  const rx = drawBox.w < 0 ? drawBox.x + drawBox.w : drawBox.x
                  const ry = drawBox.h < 0 ? drawBox.y + drawBox.h : drawBox.y
                  const rw = Math.abs(drawBox.w)
                  const rh = Math.abs(drawBox.h)
                  if (rw > 20 && rh > 20) {
                    addLayer({
                      id: `frame_${Date.now()}`,
                      type: 'photo',
                      name: 'Custom Photo Frame',
                      x: Math.round(rx),
                      y: Math.round(ry),
                      w: Math.round(rw),
                      h: Math.round(rh),
                      rotation: 0,
                      opacity: 1,
                      zIndex: layers.length + 1,
                      hasBorder: true,
                      borderColor: '#ffffff',
                      confidence: 1.0,
                    })
                  }
                  setDrawBox(null)
                  setDrawMode(false)
                }
              }}
            >
              <Layer>
                <Rect id="canvas_bg" x={0} y={0} width={width} height={height} fill={backgroundColor || '#ffffff'} />
                {bgImg && <KonvaImage id="canvas_bg" image={bgImg} x={0} y={0} width={width} height={height} />}

                {sortedLayers.map((layer) => {
                  const isSelected = selectedIds.includes(layer.id)
                  const onSelect = (e: any) => {
                    if (drawMode) return
                    e.cancelBubble = true
                    if (e.evt?.shiftKey) {
                      selectLayers(
                        isSelected ? selectedIds.filter((x) => x !== layer.id) : [...selectedIds, layer.id]
                      )
                    } else {
                      selectLayers([layer.id])
                    }
                  }

                  if (layer.type === 'photo' || layer.type === 'logo') {
                    return (
                      <PhotoFrameNode
                        key={layer.id}
                        layer={layer}
                        isSelected={isSelected}
                        editingInside={editingImageId === layer.id}
                        onSelect={(e) => {
                          onSelect(e)
                          if (editingImageId && editingImageId !== layer.id) setEditingImageId(null)
                        }}
                        onEnterEditInside={() => setEditingImageId(editingImageId === layer.id ? null : layer.id)}
                        onContextMenu={(e) => {
                          e.evt.preventDefault()
                          e.cancelBubble = true
                          selectLayers([layer.id])
                          setCtxMenu({ x: e.evt.clientX, y: e.evt.clientY, layerId: layer.id })
                        }}
                        onChange={(p) => updateLayer(layer.id, p)}
                        onSnap={handleSnap}
                      />
                    )
                  }

                  if (layer.type === 'text') {
                    return (
                      <Text
                        key={layer.id}
                        id={layer.id}
                        text={layer.content || 'Double-click to edit'}
                        x={layer.x}
                        y={layer.y}
                        width={layer.w}
                        height={layer.h}
                        rotation={layer.rotation}
                        opacity={layer.opacity}
                        globalCompositeOperation={layer.blendMode || 'source-over'}
                        fontSize={layer.fontSize || 32}
                        fontFamily={layer.fontFamily || 'Inter'}
                        fontStyle={`${layer.fontWeight === 700 || layer.fontWeight === 'bold' ? 'bold' : ''} ${layer.fontStyle === 'italic' ? 'italic' : ''}`.trim() || 'normal'}
                        fill={layer.color || '#111111'}
                        align={layer.textAlign || 'left'}
                        lineHeight={layer.lineHeight || 1.2}
                        letterSpacing={layer.letterSpacing || 0}
                        {...shadowProps(layer)}
                        draggable={!layer.locked}
                        onClick={onSelect}
                        onTap={onSelect}
                        onDblClick={() => setEditingTextId(layer.id)}
                        onDragMove={(e) => handleSnap(e.target)}
                        onDragEnd={(e) => updateLayer(layer.id, { x: Math.round(e.target.x()), y: Math.round(e.target.y()) })}
                        onTransformEnd={(e) => {
                          const n = e.target
                          const sx = n.scaleX()
                          const sy = n.scaleY()
                          n.scaleX(1)
                          n.scaleY(1)
                          updateLayer(layer.id, {
                            x: Math.round(n.x()),
                            y: Math.round(n.y()),
                            w: Math.max(24, Math.round(layer.w * sx)),
                            h: Math.max(20, Math.round(layer.h * sy)),
                            rotation: Math.round(n.rotation()),
                          })
                        }}
                      />
                    )
                  }

                  if (layer.type === 'icon' && layer.svgPath) {
                    return (
                      <Path
                        key={layer.id}
                        id={layer.id}
                        data={layer.svgPath}
                        x={layer.x}
                        y={layer.y}
                        scaleX={layer.w / 100}
                        scaleY={layer.h / 100}
                        rotation={layer.rotation}
                        opacity={layer.opacity}
                        globalCompositeOperation={layer.blendMode || 'source-over'}
                        fill={layer.fill || '#111111'}
                        stroke={layer.fill || '#111111'}
                        strokeWidth={6}
                        {...shadowProps(layer)}
                        draggable={!layer.locked}
                        onClick={onSelect}
                        onDragMove={(e) => handleSnap(e.target)}
                        onDragEnd={(e) => updateLayer(layer.id, { x: Math.round(e.target.x()), y: Math.round(e.target.y()) })}
                      />
                    )
                  }

                  if (layer.shape === 'triangle') {
                    return (
                      <Line
                        key={layer.id}
                        id={layer.id}
                        x={layer.x}
                        y={layer.y}
                        points={[layer.w / 2, 0, layer.w, layer.h, 0, layer.h]}
                        closed
                        rotation={layer.rotation}
                        opacity={layer.opacity}
                        globalCompositeOperation={layer.blendMode || 'source-over'}
                        fill={layer.fill || '#cbd5e1'}
                        {...shadowProps(layer)}
                        draggable={!layer.locked}
                        onClick={onSelect}
                        onDragMove={(e) => handleSnap(e.target)}
                        onDragEnd={(e) => updateLayer(layer.id, { x: Math.round(e.target.x()), y: Math.round(e.target.y()) })}
                      />
                    )
                  }

                  return (
                    <Rect
                      key={layer.id}
                      id={layer.id}
                      x={layer.x}
                      y={layer.y}
                      width={layer.w}
                      height={layer.h}
                      rotation={layer.rotation}
                      opacity={layer.opacity}
                      globalCompositeOperation={layer.blendMode || 'source-over'}
                      fill={layer.fill || '#cbd5e1'}
                      stroke={layer.stroke}
                      strokeWidth={layer.strokeWidth || 0}
                      cornerRadius={layer.shape === 'circle' ? Math.min(layer.w, layer.h) / 2 : layer.cornerRadius || 0}
                      {...shadowProps(layer)}
                      draggable={!layer.locked}
                      onClick={onSelect}
                      onContextMenu={(e) => {
                        e.evt.preventDefault()
                        e.cancelBubble = true
                        selectLayers([layer.id])
                        setCtxMenu({ x: e.evt.clientX, y: e.evt.clientY, layerId: layer.id })
                      }}
                      onDragMove={(e) => handleSnap(e.target)}
                      onDragEnd={(e) => updateLayer(layer.id, { x: Math.round(e.target.x()), y: Math.round(e.target.y()) })}
                      onTransformEnd={(e) => {
                        const n = e.target
                        const sx = n.scaleX()
                        const sy = n.scaleY()
                        n.scaleX(1)
                        n.scaleY(1)
                        updateLayer(layer.id, {
                          x: Math.round(n.x()),
                          y: Math.round(n.y()),
                          w: Math.max(16, Math.round(layer.w * sx)),
                          h: Math.max(16, Math.round(layer.h * sy)),
                          rotation: Math.round(n.rotation()),
                        })
                      }}
                    />
                  )
                })}

                {guides.x !== undefined && (
                  <Line points={[guides.x, 0, guides.x, height]} stroke="#ec4899" strokeWidth={2} dash={[6, 4]} listening={false} />
                )}
                {guides.y !== undefined && (
                  <Line points={[0, guides.y, width, guides.y]} stroke="#ec4899" strokeWidth={2} dash={[6, 4]} listening={false} />
                )}

                {drawBox && (
                  <Rect
                    x={drawBox.w < 0 ? drawBox.x + drawBox.w : drawBox.x}
                    y={drawBox.h < 0 ? drawBox.y + drawBox.h : drawBox.y}
                    width={Math.abs(drawBox.w)}
                    height={Math.abs(drawBox.h)}
                    fill="rgba(99, 102, 241, 0.18)"
                    stroke="#6366f1"
                    strokeWidth={3}
                    listening={false}
                  />
                )}

                {refImg && refOpacity > 0 && (
                  <KonvaImage image={refImg} x={0} y={0} width={width} height={height} opacity={refOpacity} listening={false} />
                )}

                <Transformer
                  ref={trRef}
                  rotateEnabled
                  borderStroke="#7c3aed"
                  anchorStroke="#7c3aed"
                  anchorFill="#ffffff"
                  anchorSize={9}
                />
              </Layer>
            </Stage>

            {editingLayer && (
              <textarea
                autoFocus
                value={editingLayer.content || ''}
                onChange={(e) => updateLayer(editingLayer.id, { content: e.target.value }, false)}
                onBlur={() => setEditingTextId(null)}
                style={{
                  position: 'absolute',
                  left: editingLayer.x * zoom,
                  top: editingLayer.y * zoom,
                  width: Math.max(120, editingLayer.w * zoom),
                  height: Math.max(48, editingLayer.h * zoom),
                  fontSize: (editingLayer.fontSize || 32) * zoom,
                  fontFamily: editingLayer.fontFamily || 'Inter',
                  color: editingLayer.color || '#111111',
                  textAlign: editingLayer.textAlign || 'left',
                  background: 'rgba(255,255,255,0.96)',
                  border: '2px solid #7c3aed',
                  borderRadius: 4,
                  padding: 4,
                  zIndex: 40,
                }}
              />
            )}

            {ctxMenu && (() => {
              const target = layers.find((l) => l.id === ctxMenu.layerId)
              if (!target) return null
              const isPhoto = target.type === 'photo' || target.type === 'logo'
              const isShape = target.type === 'shape' || target.type === 'button'
              const linked = target.imageLinked !== false
              return (
                <div
                  style={{ position: 'fixed', left: ctxMenu.x, top: ctxMenu.y, zIndex: 60 }}
                  className="w-52 bg-white border border-slate-200 rounded-xl shadow-2xl py-1.5 text-xs text-slate-800"
                  onClick={(e) => e.stopPropagation()}
                >
                  {isPhoto && (
                    <>
                      <button
                        onClick={() => {
                          setEditingImageId(editingImageId === target.id ? null : target.id)
                          setCtxMenu(null)
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-slate-100 font-medium text-sky-700"
                      >
                        {editingImageId === target.id ? 'Done Adjusting Image' : 'Move / Pan Inside Image'}
                      </button>
                      <button
                        onClick={() => {
                          updateLayer(target.id, { imageLinked: !linked })
                          if (linked) setEditingImageId(target.id)
                          else setEditingImageId(null)
                          setCtxMenu(null)
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-slate-100"
                      >
                        {linked ? '🔓 Unlink Image (Transform Img Only)' : '🔗 Link Image to Frame'}
                      </button>
                      <button
                        onClick={() => {
                          updateLayer(target.id, { imageOffsetX: 0, imageOffsetY: 0, imageScale: 1, imageRotation: 0 })
                          setCtxMenu(null)
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-slate-100 text-slate-500"
                      >
                        Reset Image Crop
                      </button>
                    </>
                  )}
                  {isShape && (
                    <button
                      onClick={() => {
                        convertToPhotoFrame(target.id)
                        setCtxMenu(null)
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-violet-50 font-semibold text-violet-700"
                    >
                      🖼 Convert to Photo Frame
                    </button>
                  )}
                  <button
                    onClick={() => {
                      duplicateLayer(target.id)
                      setCtxMenu(null)
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-slate-100"
                  >
                    Duplicate (Ctrl+D)
                  </button>
                  <button
                    onClick={() => {
                      deleteLayer(target.id)
                      setCtxMenu(null)
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-rose-50 text-rose-600"
                  >
                    Delete
                  </button>
                </div>
              )
            })()}
          </div>
        </div>

        {/* Canva-style Bottom Carousel Pages Strip */}
        {!compactMobile && (
        <div className="h-14 bg-white/90 border-t border-slate-200 px-4 flex items-center gap-2 overflow-x-auto shrink-0">
          {pages.map((p, idx) => (
            <div
              key={p.id}
              onClick={() => setActivePage(idx)}
              className={`group flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition shrink-0 ${
                idx === activePageIndex
                  ? 'border-violet-600 bg-violet-50 text-violet-700 shadow-xs'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              <span className="w-4 h-4 rounded text-[10px] font-bold flex items-center justify-center bg-slate-100 text-slate-700">
                {idx + 1}
              </span>
              <span className="max-w-[90px] truncate">{p.name}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  duplicatePage(idx)
                }}
                title="Duplicate slide"
                className="opacity-60 hover:opacity-100 text-slate-500"
              >
                <Copy className="w-3 h-3" />
              </button>
              {pages.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    deletePage(idx)
                  }}
                  title="Delete slide"
                  className="opacity-60 hover:opacity-100 text-rose-500"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
          <button
            onClick={addPage}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-dashed border-slate-300 hover:border-violet-500 hover:text-violet-700 text-xs font-medium text-slate-600 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Add Slide
          </button>
        </div>
        )}
      </div>
    )
  }
)
