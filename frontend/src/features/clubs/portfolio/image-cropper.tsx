// Owner: Muhammad Abeed Hassan. Crop / reposition a photo before it's saved
// (Abeed, 2026-11-26). Used for profile pictures, profile covers, club logos,
// club covers and gallery photos.
//
// How it works (no npm package - team rule):
// - The photo sits inside a fixed frame (the shape it will be shown in:
//   circle for pictures and logos, wide strip for covers). You drag it to
//   reposition and use the slider (or the mouse wheel) to zoom.
// - The photo always fills the frame: you can't drag it so far that an
//   empty edge shows, so every crop is usable.
// - "Apply" draws just the framed part onto a <canvas> and turns it into a
//   new image file. That file is what gets uploaded, so the saved photo IS
//   the crop - every page shows it the same way, with nothing to remember.
// - Positions are kept in the photo's own pixels (the point at the centre of
//   the frame + a zoom), not screen pixels, so resizing the window or
//   switching the shape never shifts the crop.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Move, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { CropShape } from '@/features/clubs/portfolio/crop-shapes'
import { cn } from '@/lib/utils'

const MAX_ZOOM = 4
// The frame never gets taller than this, so portrait crops fit in a dialog.
const MAX_FRAME_HEIGHT = 360
// Arrow keys move the photo this many screen pixels (keyboard users).
const KEY_STEP = 12

type Props = {
  /** The new file, or the URL of the photo that's already saved. */
  source: File | string
  /** Fixed shape. Ignored when `shapes` offers a choice. */
  aspect?: number
  shapes?: CropShape[]
  /** Darkens the corners so you see the round crop pictures and logos get. */
  round?: boolean
  /** Longest side of the saved file, in pixels (smaller photos are never enlarged). */
  maxWidth: number
  /** Text of the close button, e.g. "Use as is" right after picking a file. */
  cancelLabel?: string
  onCancel: () => void
  onApply: (file: File) => void
}

type View = { zoom: number; cx: number; cy: number }

export function ImageCropper({
  source,
  aspect = 1,
  shapes,
  round = false,
  maxWidth,
  cancelLabel = 'Cancel',
  onCancel,
  onApply,
}: Props) {
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [loadError, setLoadError] = useState<string>()
  const [boxWidth, setBoxWidth] = useState(0)
  const [shape, setShape] = useState(0)
  const [view, setView] = useState<View>({ zoom: 1, cx: 0, cy: 0 })
  const [error, setError] = useState<string>()
  const drag = useRef<{ x: number; y: number } | null>(null)

  // Load the photo. A saved photo is loaded with crossOrigin so the canvas is
  // allowed to read it back (our Supabase storage allows this; most other
  // websites don't, which is the error below).
  useEffect(() => {
    const image = new Image()
    const url = typeof source === 'string' ? source : URL.createObjectURL(source)
    if (typeof source === 'string') image.crossOrigin = 'anonymous'
    image.onload = () => {
      setImg(image)
      setView({ zoom: 1, cx: image.naturalWidth / 2, cy: image.naturalHeight / 2 })
    }
    image.onerror = () =>
      setLoadError(
        typeof source === 'string'
          ? "This photo is on another website, so it can't be edited here. Download it and upload the file instead."
          : "This file couldn't be opened as an image.",
      )
    image.src = url
    return () => {
      if (typeof source !== 'string') URL.revokeObjectURL(url)
    }
  }, [source])

  // The frame fills the dialog's width; measure it so the maths uses real pixels.
  useEffect(() => {
    const el = box.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setBoxWidth(entry!.contentRect.width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const chosen = shapes?.[shape]?.aspect ?? aspect
  const ratio = chosen === 'original' ? (img ? img.naturalWidth / img.naturalHeight : 1) : chosen
  const frameW = Math.min(boxWidth, MAX_FRAME_HEIGHT * ratio)
  const frameH = frameW / ratio

  // zoom 1 = the photo just covers the frame (like CSS object-cover).
  const baseScale = img ? Math.max(frameW / img.naturalWidth, frameH / img.naturalHeight) : 1

  /** Keeps the centre point where the photo still covers the whole frame. */
  const clamp = useCallback(
    (next: View): View => {
      if (!img || !frameW) return next
      const scale = baseScale * next.zoom
      const halfW = frameW / 2 / scale
      const halfH = frameH / 2 / scale
      return {
        zoom: next.zoom,
        cx: Math.min(Math.max(next.cx, halfW), img.naturalWidth - halfW),
        cy: Math.min(Math.max(next.cy, halfH), img.naturalHeight - halfH),
      }
    },
    [img, frameW, frameH, baseScale],
  )

  // What's on screen: the stored position, kept in bounds. Clamped here
  // rather than stored, because a new shape or a resized window can leave the
  // stored position out of bounds, and this way it can never show an edge.
  const shown = clamp(view)

  /** Move the photo by a screen distance (drag / arrow keys). */
  const moveBy = (dx: number, dy: number) => {
    const scale = baseScale * shown.zoom
    setView((v) => {
      const from = clamp(v)
      return clamp({ ...from, cx: from.cx - dx / scale, cy: from.cy - dy / scale })
    })
  }
  const zoomTo = (zoom: number) =>
    setView((v) => clamp({ ...clamp(v), zoom: Math.min(Math.max(zoom, 1), MAX_ZOOM) }))

  // Wheel zoom. Added by hand because React's onWheel is "passive", which
  // can't stop the dialog behind it from scrolling.
  useEffect(() => {
    const el = frame.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      setView((v) => {
        const from = clamp(v)
        return clamp({ ...from, zoom: Math.min(Math.max(from.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1), 1), MAX_ZOOM) })
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [clamp, img])

  const apply = () => {
    if (!img) return
    const scale = baseScale * shown.zoom
    // The framed part of the photo, in the photo's own pixels.
    const sw = frameW / scale
    const sh = frameH / scale
    const sx = shown.cx - sw / 2
    const sy = shown.cy - sh / 2
    // Never enlarge: a small crop stays its real size instead of going blurry.
    const outW = Math.round(Math.min(maxWidth, sw))
    const outH = Math.round(outW / ratio)
    const canvas = document.createElement('canvas')
    canvas.width = outW
    canvas.height = outH
    canvas.getContext('2d')!.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH)
    // PNG keeps see-through backgrounds (common in logos); everything else
    // becomes JPEG, which is much smaller for photos. GIFs lose their
    // animation here - a crop is a still picture.
    const type = typeof source !== 'string' && /png|gif/.test(source.type) ? 'image/png' : 'image/jpeg'
    const base = typeof source === 'string' ? 'photo' : source.name.replace(/\.[^.]+$/, '')
    try {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            setError("Couldn't make the cropped photo. Please try again.")
            return
          }
          onApply(new File([blob], `${base}-cropped.${type === 'image/png' ? 'png' : 'jpg'}`, { type }))
        },
        type,
        0.9,
      )
    } catch {
      // The browser blocks reading photos from websites that don't allow it.
      setError("This photo is on another website, so it can't be edited here. Download it and upload the file instead.")
    }
  }

  const scale = baseScale * shown.zoom
  const imgStyle = img
    ? {
        width: img.naturalWidth * scale,
        height: img.naturalHeight * scale,
        transform: `translate(${frameW / 2 - shown.cx * scale}px, ${frameH / 2 - shown.cy * scale}px)`,
      }
    : undefined

  return (
    <div className="flex flex-col gap-4">
      {shapes && shapes.length > 1 && (
        <div role="radiogroup" aria-label="Shape" className="flex flex-wrap gap-1.5">
          {shapes.map((s, i) => (
            <Button
              key={s.label}
              size="sm"
              role="radio"
              aria-checked={i === shape}
              variant={i === shape ? 'secondary' : 'outline'}
              onClick={() => setShape(i)}
            >
              {s.label}
            </Button>
          ))}
        </div>
      )}

      <div ref={box} className="flex w-full justify-center">
        {loadError ? (
          <p role="alert" className="rounded-lg border-2 border-foreground bg-muted p-4 text-sm">
            {loadError}
          </p>
        ) : (
          <div
            ref={frame}
            role="application"
            tabIndex={0}
            aria-label="Photo position. Drag, or use the arrow keys, to move it."
            className={cn(
              'relative shrink-0 cursor-grab touch-none overflow-hidden rounded-lg border-2 border-foreground bg-muted select-none active:cursor-grabbing',
              'focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none',
            )}
            style={{ width: frameW, height: frameH }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              drag.current = { x: e.clientX, y: e.clientY }
            }}
            onPointerMove={(e) => {
              if (!drag.current) return
              moveBy(e.clientX - drag.current.x, e.clientY - drag.current.y)
              drag.current = { x: e.clientX, y: e.clientY }
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onKeyDown={(e) => {
              const moves: Record<string, [number, number]> = {
                ArrowLeft: [KEY_STEP, 0],
                ArrowRight: [-KEY_STEP, 0],
                ArrowUp: [0, KEY_STEP],
                ArrowDown: [0, -KEY_STEP],
              }
              const move = moves[e.key]
              if (move) {
                e.preventDefault()
                moveBy(...move)
              } else if (e.key === '+' || e.key === '=') zoomTo(shown.zoom * 1.1)
              else if (e.key === '-') zoomTo(shown.zoom / 1.1)
            }}
          >
            {img && (
              <img
                src={img.src}
                alt=""
                draggable={false}
                className="pointer-events-none absolute top-0 left-0 max-w-none origin-top-left"
                style={imgStyle}
              />
            )}
            {/* Rule-of-thirds guides, like phone photo editors. */}
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,transparent_33.2%,rgb(255_255_255/0.5)_33.3%,transparent_33.4%,transparent_66.6%,rgb(255_255_255/0.5)_66.7%,transparent_66.8%),linear-gradient(to_bottom,transparent_33.2%,rgb(255_255_255/0.5)_33.3%,transparent_33.4%,transparent_66.6%,rgb(255_255_255/0.5)_66.7%,transparent_66.8%)]" />
            {/* Round pictures: shade the corners that get cut off. */}
            {round && <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_9999px_rgb(0_0_0/0.55)]" />}
          </div>
        )}
      </div>

      {!loadError && (
        <>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon-sm" aria-label="Zoom out" onClick={() => zoomTo(shown.zoom / 1.2)}>
              <ZoomOut aria-hidden="true" />
            </Button>
            <input
              type="range"
              aria-label="Zoom"
              min={1}
              max={MAX_ZOOM}
              step={0.01}
              value={shown.zoom}
              onChange={(e) => zoomTo(Number(e.target.value))}
              className="h-2 flex-1 cursor-pointer accent-foreground"
            />
            <Button variant="ghost" size="icon-sm" aria-label="Zoom in" onClick={() => zoomTo(shown.zoom * 1.2)}>
              <ZoomIn aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => img && setView({ zoom: 1, cx: img.naturalWidth / 2, cy: img.naturalHeight / 2 })}
            >
              <RotateCcw aria-hidden="true" />
              Reset
            </Button>
          </div>
          <p className="-mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Move aria-hidden="true" className="size-3.5" />
            Drag to reposition. Scroll or use the slider to zoom.
          </p>
        </>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button onClick={apply} disabled={!img}>
          Apply
        </Button>
      </div>
    </div>
  )
}
