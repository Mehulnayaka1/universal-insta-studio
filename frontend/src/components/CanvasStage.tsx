import React, { useEffect, useRef, useState } from 'react'
import { Stage, Layer, Rect, Text, Image as KonvaImage, Transformer, Group, Path, Line } from 'react-konva'
import type Konva from 'konva'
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

function PhotoFrameNode({
  layer,
  isSelected,
  onSelect,
  onChange,
  onSnap,
}: {
  layer: StudioLayer
  isSelected: boolean
  onSelect: (e: any) => void
  onChange: (patch: Partial<StudioLayer>) => void
  onSnap: (node: Konva.Node) => void
}) {
  const img = useHtmlImage(layer.imageSrc || layer.cropBase64)
  const w = layer.w
  const h = layer.h

  // Cover-fit math
  let drawW = w
  let drawH = h
  let drawX = 0
  let drawY = 0
  if (img && img.width > 0 && img.height > 0) {
    const scale = Math.max(w / img.width, h / img.height)
    drawW = img.width * scale
    drawH = img.height * scale
    drawX = (w - drawW) / 2
    drawY = (h - drawH) / 2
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
      draggable={!layer.locked}
      onClick={onSelect}
      onTap={onSelect}
      onDragMove={(e) => onSnap(e.target)}
      onDragEnd={(e) => {
        onChange({ x: Math.round(e.target.x()), y: Math.round(e.target.y()) })
      }}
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
      clipFunc={(ctx) => {
        const r = layer.cornerRadius || 0
        ctx.beginPath()
        ctx.roundRect(0, 0, w, h, r)
        ctx.closePath()
      }}
    >
      <Rect width={w} height={h} fill={layer.fill || '#e2e8f0'} cornerRadius={layer.cornerRadius || 0} />
      {img && <KonvaImage image={img} x={drawX} y={drawY} width={drawW} height={drawH} />}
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
      {layer.hasBorder && (
        <Rect
          width={w}
          height={h}
          stroke={layer.borderColor || '#ffffff'}
          strokeWidth={4}
          cornerRadius={layer.cornerRadius || 0}
          listening={false}
        />
      )}
      {layer.confidence !== undefined && layer.confidence < 0.72 && !isSelected && (
        <Rect
          width={w}
          height={h}
          stroke="#f59e0b"
          strokeWidth={3}
          dash={[8, 6]}
          listening={false}
        />
      )}
    </Group>
  )
}

export const CanvasStage = React.forwardRef<Konva.Stage, {}>((_props, ref) => {
  const {
    width,
    height,
    backgroundColor,
    cleanBgBase64,
    layers,
    selectedIds,
    zoom,
    refImageBase64,
    refOpacity,
    drawMode,
    selectLayers,
    updateLayer,
    addLayer,
    setDrawMode,
  } = useEditorStore()

  const internalStageRef = useRef<Konva.Stage | null>(null)
  const trRef = useRef<Konva.Transformer | null>(null)
  const bgImg = useHtmlImage(cleanBgBase64)
  const refImg = useHtmlImage(refImageBase64)

  const [guides, setGuides] = useState<{ x?: number; y?: number }>({})
  const [drawBox, setDrawBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const [editingTextId, setEditingTextId] = useState<string | null>(null)

  const setStageRef = (node: Konva.Stage | null) => {
    internalStageRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) (ref as React.MutableRefObject<Konva.Stage | null>).current = node
  }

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
    const cx = node.x() + (node.width() * node.scaleX()) / 2
    const cy = node.y() + (node.height() * node.scaleY()) / 2
    const nextGuides: { x?: number; y?: number } = {}
    if (Math.abs(cx - width / 2) < 10) {
      node.x(width / 2 - (node.width() * node.scaleX()) / 2)
      nextGuides.x = width / 2
    }
    if (Math.abs(cy - height / 2) < 10) {
      node.y(height / 2 - (node.height() * node.scaleY()) / 2)
      nextGuides.y = height / 2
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

  return (
    <div
      className="relative flex-1 overflow-auto bg-slate-900/90 flex items-center justify-center p-8"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDropFile}
    >
      <div
        className="relative shadow-2xl ring-1 ring-white/10"
        style={{ width: width * zoom, height: height * zoom }}
      >
        <Stage
          ref={setStageRef}
          width={width * zoom}
          height={height * zoom}
          scaleX={zoom}
          scaleY={zoom}
          onMouseDown={(e) => {
            if (drawMode) {
              const pos = e.target.getStage()?.getPointerPosition()
              if (pos) setDrawBox({ x: pos.x / zoom, y: pos.y / zoom, w: 1, h: 1 })
              return
            }
            if (e.target === e.target.getStage() || e.target.id() === 'canvas_bg') {
              selectLayers([])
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
                    onSelect={onSelect}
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
                    fontSize={layer.fontSize || 32}
                    fontFamily={layer.fontFamily || 'Inter'}
                    fontStyle={`${layer.fontWeight === 700 || layer.fontWeight === 'bold' ? 'bold' : 'normal'}`}
                    fill={layer.color || '#111111'}
                    align={layer.textAlign || 'left'}
                    lineHeight={layer.lineHeight || 1.2}
                    letterSpacing={layer.letterSpacing || 0}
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
                    fill={layer.fill || '#111111'}
                    stroke={layer.fill || '#111111'}
                    strokeWidth={6}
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
                  fill={layer.fill || '#cbd5e1'}
                  stroke={layer.stroke}
                  strokeWidth={layer.strokeWidth || 0}
                  cornerRadius={layer.shape === 'circle' ? Math.min(layer.w, layer.h) / 2 : layer.cornerRadius || 0}
                  draggable={!layer.locked}
                  onClick={onSelect}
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
              <Line points={[guides.x, 0, guides.x, height]} stroke="#38bdf8" strokeWidth={2} dash={[6, 4]} listening={false} />
            )}
            {guides.y !== undefined && (
              <Line points={[0, guides.y, width, guides.y]} stroke="#38bdf8" strokeWidth={2} dash={[6, 4]} listening={false} />
            )}

            {drawBox && (
              <Rect
                x={drawBox.w < 0 ? drawBox.x + drawBox.w : drawBox.x}
                y={drawBox.h < 0 ? drawBox.y + drawBox.h : drawBox.y}
                width={Math.abs(drawBox.w)}
                height={Math.abs(drawBox.h)}
                fill="rgba(56, 189, 248, 0.2)"
                stroke="#38bdf8"
                strokeWidth={3}
                listening={false}
              />
            )}

            {refImg && refOpacity > 0 && (
              <KonvaImage
                image={refImg}
                x={0}
                y={0}
                width={width}
                height={height}
                opacity={refOpacity}
                listening={false}
              />
            )}

            <Transformer
              ref={trRef}
              rotateEnabled
              borderStroke="#6366f1"
              anchorStroke="#6366f1"
              anchorFill="#ffffff"
              anchorSize={8}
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
              background: 'rgba(255,255,255,0.92)',
              border: '2px solid #6366f1',
              borderRadius: 4,
              padding: 4,
              zIndex: 40,
            }}
          />
        )}
      </div>
    </div>
  )
})
