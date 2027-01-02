import { useRef, useState } from 'react'
import { MAX_PHOTOS } from './data'
import type { NewPhoto } from './data'
import { btn, ErrorNote, useIsSmall } from './ui'

const TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 5 * 1024 * 1024
const MAX_SIDE = 2000

// Large photos are made smaller here, so the upload is fast and stays under the limit.
// Drawing also applies the rotation that phone cameras only store as a note in the file.
async function prepare(file: File): Promise<Blob> {
  if (!TYPES.includes(file.type)) throw new Error(`${file.name} is not a JPG, PNG, or WEBP photo`)
  const image = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name} cannot be read as a photo`)
  })
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
    if (scale === 1 && file.size <= MAX_BYTES) return file
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.width * scale)
    canvas.height = Math.round(image.height * scale)
    const context = canvas.getContext('2d')!
    context.fillStyle = '#fff' // JPG has no transparency
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const smaller = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85))
    if (!smaller || smaller.size > MAX_BYTES) throw new Error(`${file.name} is larger than 5 MB`)
    return smaller
  } finally {
    image.close()
  }
}

// Buttons that add photos. Phones can open the camera directly.
export function PhotoButtons({ count, disabled, onAdd }: { count: number; disabled?: boolean; onAdd: (photos: NewPhoto[]) => void }) {
  const isSmall = useIsSmall()
  const camera = useRef<HTMLInputElement>(null)
  const files = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const free = MAX_PHOTOS - count

  const add = async (picked: File[]) => {
    if (!picked.length) return
    if (picked.length > free) return setError(`A GRC can have at most ${MAX_PHOTOS} photos. You can add ${free} more`)
    setBusy(true)
    setError('')
    const results = await Promise.allSettled(picked.map(prepare))
    setBusy(false)
    const failed = results.find((r) => r.status === 'rejected')
    if (failed) setError((failed.reason as Error).message)
    const photos = results.flatMap((r) => (r.status === 'fulfilled' ? [{ id: crypto.randomUUID?.() ?? String(Math.random()), file: r.value, url: URL.createObjectURL(r.value) }] : []))
    if (photos.length) onAdd(photos)
  }
  const picker = (ref: typeof files, extra: { capture?: 'environment'; multiple?: boolean }, label: string) => (
    <input
      ref={ref}
      type="file"
      accept={TYPES.join()}
      aria-label={label}
      hidden
      {...extra}
      onChange={(e) => {
        const picked = [...(e.target.files ?? [])]
        e.target.value = '' // the same file can be chosen again
        void add(picked)
      }}
    />
  )
  const off = disabled || busy || free <= 0

  return (
    <div className="space-y-2">
      {picker(camera, { capture: 'environment' }, 'Take photo')}
      {picker(files, { multiple: true }, 'Choose photos')}
      <div className="flex gap-2 *:flex-1 md:*:flex-none">
        {isSmall && <button type="button" disabled={off} onClick={() => camera.current?.click()} className={btn.plain}>Take photo</button>}
        <button type="button" disabled={off} onClick={() => files.current?.click()} className={btn.plain}>{isSmall ? 'From gallery' : 'Choose photos'}</button>
      </div>
      <p className="text-xs text-slate-500">{busy ? 'Preparing photos...' : `${count} of ${MAX_PHOTOS} photos. JPG, PNG, or WEBP.`}</p>
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  )
}
