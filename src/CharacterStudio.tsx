import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import {
  allowsHairAccessory, availableStyles, changeGender, selectClothingStyle, colorPalettes, defaults, genders, randomAppearance, styleId,
  type Appearance, type ColorField, type Gender, type StyleField, type ToggleField,
} from './characterAppearance'
import { thumbnails } from './characterThumbnails'
import type { mountCharacterPreview } from './characterPreview'
import './characterStudio.css'

const categories = [
  ['Face', '◉'], ['Skin', '◐'], ['Hair', '▟'], ['Top', '▥'],
  ['Bottom', '◫'], ['Shoes', '▰'], ['Dresses', '▱'], ['Accessories', '◇'],
] as const

type Category = typeof categories[number][0]
type View = ReturnType<typeof mountCharacterPreview>
const previewZoom = { min: 3.15, max: 5.1, step: .32, initial: 4 }

function Group({ label, children }: { label: string; children: ReactNode }) {
  return <fieldset className="studio-group"><legend>{label}</legend>{children}</fieldset>
}

export function CharacterStudio({ saved, reduced, onSave, onCancel }: {
  saved: Appearance
  reduced: boolean
  onSave: (appearance: Appearance) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(saved)
  const [category, setCategory] = useState<Category>('Face')
  const [angle, setAngle] = useState(0)
  const [zoom, setZoom] = useState(previewZoom.initial)
  const [previewState, setPreviewState] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const options = useRef<HTMLElement>(null)
  const view = useRef<View | null>(null)
  const drag = useRef<{ id: number; x: number } | null>(null)

  useEffect(() => {
    const panel = dialog.current!
    panel.showModal()
    return () => panel.close()
  }, [])

  useEffect(() => {
    let active = true
    import('./characterPreview').then(({ mountCharacterPreview }) => {
      if (!active) return
      view.current = mountCharacterPreview(canvas.current!)
      setPreviewState('ready')
    }).catch(() => { if (active) setPreviewState('unavailable') })
    return () => {
      active = false
      view.current?.dispose()
      view.current = null
    }
  }, [])

  useEffect(() => {
    view.current?.appearance(draft)
  }, [draft, previewState])

  useEffect(() => {
    view.current?.reduceMotion(reduced)
    view.current?.angle(angle)
    view.current?.zoom(zoom)
  }, [angle, zoom, reduced, previewState])

  function edit<K extends keyof Appearance>(field: K, value: Appearance[K]) {
    setDraft(current => {
      const next = { ...current, original: false, [field]: value }
      return field === 'hair' || field === 'headwear' ? clearIncompatibleDraftAccessory(next) : next
    })
  }

  function clearIncompatibleDraftAccessory(next: Appearance) {
    return allowsHairAccessory(next.hairAccessory, next) ? next : { ...next, hairAccessory: 'none' }
  }

  function optionsFor(field: StyleField) {
    const options = availableStyles(field, draft.gender)
    return field === 'hairAccessory'
      ? options.filter(label => allowsHairAccessory(styleId(label), draft))
      : options
  }

  function style(field: StyleField, label: string) {
    return <Group label={label}>
      <div className="studio-choices">
        {optionsFor(field).map(name => {
          const id = styleId(name)
          return <button className="studio-style" type="button" key={id} aria-pressed={draft[field] === id}
            onClick={() => {
              if ((field === 'top' || field === 'bottom') && draft.dress !== 'none') {
                setDraft(current => selectClothingStyle(current, field, id))
              } else edit(field, id)
            }}>
            <span className="studio-thumbnail" aria-hidden="true"><i style={{ boxShadow: thumbnails[field][id] }} /></span>
            {name}
          </button>
        })}
      </div>
    </Group>
  }

  function swatches(field: ColorField, label: string) {
    return <Group label={label}>
      <div className="studio-swatches">
        {colorPalettes[field].map(([name, hex]) => <button type="button" key={hex} title={name} aria-label={name}
          aria-pressed={draft[field] === hex} onClick={() => edit(field, hex)}>
          <span style={{ backgroundColor: hex }} />
        </button>)}
      </div>
    </Group>
  }

  function toggle(field: ToggleField, label: string) {
    return <button type="button" aria-pressed={draft[field]} onClick={() => edit(field, !draft[field])}>{label}</button>
  }

  function startDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0 || drag.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { id: event.pointerId, x: event.clientX }
  }

  function moveDrag(event: PointerEvent<HTMLCanvasElement>) {
    const pointer = drag.current
    if (!pointer || pointer.id !== event.pointerId) return
    const dx = event.clientX - pointer.x
    pointer.x = event.clientX
    setAngle(value => (value - dx * .014) % (Math.PI * 2))
  }

  function stopDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (drag.current?.id === event.pointerId) drag.current = null
  }

  function changeZoom(step: number) {
    setZoom(value => Math.min(previewZoom.max, Math.max(previewZoom.min, value + step)))
  }

  return <dialog ref={dialog} className="character-studio" aria-labelledby="studio-title"
    onCancel={event => { event.preventDefault(); onCancel() }}>
    <header className="studio-header">
      <div>
        <p>Badminton Arcade</p>
        <h2 id="studio-title">Character Studio</h2>
      </div>
      <button type="button" aria-label="Close Character Studio" onClick={onCancel}>×</button>
    </header>

    <div className="studio-body">
      <nav className="studio-categories" aria-label="Character categories">
        {categories.map(([name, symbol]) => <button type="button" key={name} aria-pressed={category === name}
          onClick={() => { setCategory(name); if (options.current) options.current.scrollTop = 0 }}>
          <span aria-hidden="true">{symbol}</span>{name}
        </button>)}
      </nav>

      <section className="studio-preview" aria-label="Character preview">
        <canvas ref={canvas} aria-label="3D character. Drag to rotate or use the arrow keys." tabIndex={0}
          onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={stopDrag}
          onPointerCancel={stopDrag} onLostPointerCapture={stopDrag}
          onKeyDown={event => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            event.preventDefault()
            setAngle(value => (value + (event.key === 'ArrowLeft' ? -.24 : .24)) % (Math.PI * 2))
          }} />
        {previewState !== 'ready' && <p className="studio-preview-message" role="status">
          {previewState === 'loading' ? 'Loading preview…' : '3D preview unavailable'}
        </p>}
        <span className="studio-model-state">{draft.original ? 'Club original' : 'Custom look'}</span>
        <div className="studio-camera">
          <button type="button" onClick={() => setAngle(0)}>Front</button>
          <button type="button" onClick={() => setAngle(Math.PI)}>Back</button>
          <button type="button" aria-label="Zoom out" disabled={zoom >= previewZoom.max}
            onClick={() => changeZoom(previewZoom.step)}>−</button>
          <button type="button" aria-label="Zoom in" disabled={zoom <= previewZoom.min}
            onClick={() => changeZoom(-previewZoom.step)}>+</button>
        </div>
      </section>

      <section ref={options} className="studio-options" aria-label={category + ' options'}>
        <Group label="Gender"><div className="studio-choices">
          {genders.map(label => {
            const gender = label.toLowerCase() as Gender
            return <button type="button" key={gender} aria-pressed={draft.gender === gender}
              onClick={() => setDraft(current => changeGender(current, gender))}>{label}</button>
          })}
        </div></Group>
        <h3>{category}</h3>
        {category === 'Face' && <>
          {style('eyes', 'Eyes')}
          {swatches('eyeColor', 'Eye color')}
          {style('mouth', 'Mouth')}
          {style('eyebrows', 'Eyebrows')}
          <Group label="Details"><div className="studio-choices">
            {toggle('freckles', 'Freckles')}{draft.gender === 'male' && <>{toggle('moustache', 'Moustache')}{toggle('beard', 'Beard')}</>}
          </div></Group>
        </>}
        {category === 'Skin' && swatches('skin', 'Skin tone')}
        {category === 'Hair' && <>{style('hair', 'Style')}{draft.hair !== 'bald' && swatches('hairColor', 'Hair color')}</>}
        {category === 'Top' && <>
          {style('top', 'Style')}{swatches('topColor', 'Primary color')}
          {draft.top !== 'plain-tee' && swatches('trimColor', 'Accent color')}
        </>}
        {category === 'Bottom' && <>{style('bottom', 'Style')}{swatches('bottomColor', 'Color')}</>}
        {category === 'Shoes' && <>{style('shoes', 'Style')}{swatches('shoeColor', 'Color')}</>}
        {category === 'Dresses' && draft.gender === 'female' && <>
          {style('dress', 'Style')}
          {draft.dress !== 'none' && <>{swatches('dressColor', 'Dress color')}{swatches('dressTrimColor', 'Accent color')}</>}
          <p className="studio-note">A dress temporarily covers your top and bottom selections.</p>
        </>}
        {category === 'Accessories' && <>
          {style('eyewear', 'Eyewear')}{style('headwear', 'Headwear')}{style('hairAccessory', 'Hair accessories')}
          <Group label="Carry"><div className="studio-choices">{toggle('backpack', 'Backpack')}</div></Group>
        </>}
      </section>
    </div>

    <footer className="studio-footer">
      <div>
        <button type="button" onClick={() => setDraft(randomAppearance(Math.random, draft.gender))}>Randomize</button>
        <button type="button" onClick={() => setDraft(defaults)}>Reset</button>
      </div>
      <div>
        <button type="button" onClick={onCancel}>Cancel</button>
        <button type="button" className="studio-save" onClick={() => onSave(draft)}>Save look</button>
      </div>
    </footer>
  </dialog>
}
