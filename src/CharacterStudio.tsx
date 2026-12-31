import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import {
  allowsHairAccessory, availableStyles, builds, changed, changeGender, customLook, selectClothingStyle, wearCostume, colorPalettes, defaults, genders, randomAppearance, styleId,
  type Appearance, type ColorField, type Gender, type HarryFinish, type StyleField, type ToggleField,
} from './characterAppearance'
import { ActionIcon } from './actionIcons'
import type { HarryAction } from './harryActions'
import { thumbnails, thumbnailSheet } from './characterThumbnails'
import stylesUrl from './assets/studio/styles.webp'
import type { mountCharacterPreview } from './characterPreview'
import type { ActId } from './games/circus/save/circusSave'
import type { Copy } from './i18n'
import { CloseIcon } from './icons'
import { DevicePanel } from './cloudSave/DevicePanel'
import { playerNameKey, profileName } from './cloudSave/schema'
import './characterStudio.css'

const categories = [
  'Face', 'Skin', 'Hair', 'Top',
  'Bottom', 'Shoes', 'Dresses', 'Accessories', 'Circus',
] as const

type Category = typeof categories[number]
type View = ReturnType<typeof mountCharacterPreview>
const previewZoom = { min: 3.15, max: 5.1, step: .32, initial: 4 }

function Group({ label, children }: { label: string; children: ReactNode }) {
  return <fieldset className="studio-group"><legend>{label}</legend>{children}</fieldset>
}

export function CharacterStudio({ saved, reduced, costumes = [], creatingForPark = false, onSave, onCancel, text }: {
  saved: Appearance
  reduced: boolean
  /** The costumes earned in the circus. */ costumes?: readonly ActId[]
  creatingForPark?: boolean
  onSave: (appearance: Appearance, name: string | null) => void
  onCancel: () => void
  text: Copy
}) {
  const [draft, setDraft] = useState(saved)
  // The club player is shown as the choices it is made of.
  const shown = customLook(draft)
  const [devicesOpen, setDevicesOpen] = useState(false)
  const [name, setName] = useState(() => {
    try { return profileName(localStorage.getItem(playerNameKey) ?? '') ?? '' }
    catch { return '' }
  })
  const [category, setCategory] = useState<Category>('Face')
  const [gokuForm, setGokuForm] = useState<'base' | 'gold'>('base')
  const [harryFinish, setHarryFinish] = useState<HarryFinish>(saved.harryFinish ?? 'bright')
  const [harryAiming, setHarryAiming] = useState(false)
  const [angle, setAngle] = useState(0)
  const [zoom, setZoom] = useState(previewZoom.initial)
  const [previewState, setPreviewState] = useState<'loading' | 'dressing' | 'ready' | 'unavailable'>('loading')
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
      setPreviewState('dressing')
      view.current = mountCharacterPreview(canvas.current!, saved, () => { if (active) setPreviewState('ready') })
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

  useEffect(() => {
    if (draft.character === 'goku') view.current?.gokuForm?.(gokuForm)
  }, [gokuForm, draft.character, previewState])

  useEffect(() => {
    if (draft.character === 'harry') view.current?.harryFinish?.(harryFinish)
  }, [harryFinish, draft.character, previewState])

  function selectGoku() {
    if (draft.character === 'goku') return
    setDraft(current => {
      const { harryFinish: _, ...rest } = current
      return { ...rest, character: 'goku' as const }
    })
    setGokuForm('base')
    setHarryAiming(false)
    setPreviewState(current => current === 'unavailable' ? current : 'dressing')
  }

  function selectHarry() {
    if (draft.character === 'harry') return
    const finish = harryFinish
    setDraft(current => ({ ...current, character: 'harry' as const, harryFinish: finish }))
    setHarryFinish(finish)
    setHarryAiming(false)
    setPreviewState(current => current === 'unavailable' ? current : 'dressing')
  }

  function selectClub() {
    if (draft.character !== 'goku' && draft.character !== 'harry') return
    setDraft(current => {
      const { character: _, harryFinish: __, ...rest } = current
      return rest
    })
    setGokuForm('base')
    setHarryAiming(false)
    setPreviewState(current => current === 'unavailable' ? current : 'dressing')
  }

  function chooseGokuForm(form: 'base' | 'gold') {
    setGokuForm(form)
    view.current?.gokuForm?.(form)
  }

  function chooseHarryFinish(finish: HarryFinish) {
    setHarryFinish(finish)
    setDraft(current => current.character === 'harry' ? { ...current, character: 'harry' as const, harryFinish: finish } : current)
    view.current?.harryFinish?.(finish)
  }

  function chooseHarryAction(action: HarryAction) {
    if (previewState !== 'ready') return
    if (action === 'aim') {
      if (view.current?.harryAction?.(action) !== false) setHarryAiming(value => !value)
    } else view.current?.harryAction?.(action)
  }

  function edit<K extends keyof Appearance>(field: K, value: Appearance[K]) {
    setDraft(current => {
      const next = { ...changed(customLook(current), field), [field]: value }
      return field === 'hair' || field === 'headwear' ? clearIncompatibleDraftAccessory(next) : next
    })
  }

  function clearIncompatibleDraftAccessory(next: Appearance) {
    return allowsHairAccessory(next.hairAccessory, next) ? next : { ...next, hairAccessory: 'none' }
  }

  function optionsFor(field: StyleField) {
    const options = availableStyles(field, shown.gender)
    return field === 'hairAccessory'
      ? options.filter(label => allowsHairAccessory(styleId(label), shown))
      : options
  }

  function style(field: StyleField, label: string) {
    return <Group label={label}>
      <div className="studio-choices">
        {optionsFor(field).map(name => {
          const id = styleId(name)
          return <button className="studio-style" type="button" key={id} aria-pressed={shown[field] === id}
            onClick={() => {
              if ((field === 'top' || field === 'bottom') && draft.dress !== 'none') {
                setDraft(current => selectClothingStyle(current, field, id))
              } else edit(field, id)
            }}>
            <span className="studio-thumbnail" aria-hidden="true"
              style={{ backgroundImage: `url(${stylesUrl})`, backgroundPosition: thumbnails[field][id], backgroundSize: thumbnailSheet }} />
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
          aria-pressed={shown[field] === hex} onClick={() => edit(field, hex)}>
          <span style={{ backgroundColor: hex }} />
        </button>)}
      </div>
    </Group>
  }

  function toggle(field: ToggleField, label: string) {
    return <button type="button" aria-pressed={shown[field]} onClick={() => edit(field, !shown[field])}>{label}</button>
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

  const validName = profileName(name)
  const canSave = !!validName || (!creatingForPark && !name.trim())
  const gokuSelected = draft.character === 'goku'
  const harrySelected = draft.character === 'harry'
  const presetSelected = gokuSelected || harrySelected
  const selectedSample = gokuSelected ? text.studio.sampleGoku : harrySelected ? text.studio.sampleHarry : text.studio.categories[category]

  return <dialog ref={dialog} className="character-studio" aria-labelledby="studio-title"
    onCancel={event => { event.preventDefault(); onCancel() }}>
    <header className="studio-header">
      <div>
        <h2 id="studio-title">{creatingForPark ? text.studio.createTitle : text.studio.title}</h2>
      </div>
      <button type="button" aria-label={text.studio.close} onClick={onCancel}><CloseIcon /></button>
    </header>

    <div className="studio-profile">
      <label>{text.arcadeCloud.name} <input value={name} onChange={event => setName(event.target.value)}
        aria-invalid={!canSave} aria-required={creatingForPark || undefined} autoComplete="nickname" /></label>
      {!canSave && <span>{text.arcadeCloud.nameRule}</span>}
      {creatingForPark
        ? <p className="studio-park-disclosure">{text.parkOnline.disclosure}</p>
        : <button type="button" aria-expanded={devicesOpen} onClick={() => setDevicesOpen(value => !value)}>{text.arcadeCloud.devices}</button>}
    </div>
    {devicesOpen && <DevicePanel text={text.arcadeCloud} initialCode="" />}
    {/* Hidden, not removed: the preview stays on its canvas. */}
    <div className="studio-body" hidden={devicesOpen}>
      <nav className="studio-categories" aria-label={presetSelected ? text.studio.samples : text.studio.categoriesAria}>
        <div className="studio-samples" role="group" aria-label={text.studio.samples}>
          <button type="button" aria-pressed={!presetSelected} onClick={selectClub}>{text.studio.sampleClub}</button>
          <button type="button" aria-pressed={gokuSelected} onClick={selectGoku}>{text.studio.sampleGoku}</button>
          <button type="button" aria-pressed={harrySelected} onClick={selectHarry}>{text.studio.sampleHarry}</button>
        </div>
        {!presetSelected && categories.filter((name) => name !== 'Circus' || costumes.length > 0).map((name) => <button type="button" key={name} aria-pressed={category === name}
          onClick={() => { setCategory(name); if (options.current) options.current.scrollTop = 0 }}>
          {text.studio.categories[name]}
        </button>)}
      </nav>

      <section className="studio-preview" aria-label={text.studio.previewAria}>
        <canvas ref={canvas} aria-label={text.studio.previewInstructions} tabIndex={0}
          onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={stopDrag}
          onPointerCancel={stopDrag} onLostPointerCapture={stopDrag}
          onKeyDown={event => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            event.preventDefault()
            setAngle(value => (value + (event.key === 'ArrowLeft' ? -.24 : .24)) % (Math.PI * 2))
          }} />
        {previewState !== 'ready' && <p className="studio-preview-message" role="status">
          {previewState === 'unavailable' ? text.studio.unavailable : text.studio.loading}
        </p>}
        <span className="studio-model-state">{presetSelected ? (gokuSelected ? text.studio.sampleGoku : text.studio.sampleHarry) : draft.original ? text.studio.original : text.studio.custom}</span>
        <div className="studio-camera">
          <button type="button" onClick={() => setAngle(0)}>{text.studio.front}</button>
          <button type="button" onClick={() => setAngle(Math.PI)}>{text.studio.back}</button>
          <button type="button" aria-label={text.studio.zoomOut} disabled={zoom >= previewZoom.max}
            onClick={() => changeZoom(previewZoom.step)}>−</button>
          <button type="button" aria-label={text.studio.zoomIn} disabled={zoom <= previewZoom.min}
            onClick={() => changeZoom(-previewZoom.step)}>+</button>
        </div>
      </section>

      <section ref={options} className="studio-options" aria-label={text.studio.optionsAria(selectedSample)}>
        {gokuSelected ? <div className="studio-sample-card">
          <h3>{text.studio.sampleGoku}</h3>
          <Group label={text.studio.gokuForm}><div className="studio-sample-actions">
            <button type="button" aria-pressed={gokuForm === 'base'} onClick={() => chooseGokuForm('base')}>{text.goku.base}</button>
            <button type="button" aria-pressed={gokuForm === 'gold'} onClick={() => chooseGokuForm('gold')}>{text.goku.gold}</button>
          </div></Group>
          <button type="button" className="studio-kamehameha" disabled={previewState !== 'ready'}
            onClick={() => view.current?.kamehameha?.()}>{text.goku.kamehameha}</button>
          <button type="button" className="studio-sample-back" onClick={selectClub}>{text.studio.sampleBack}</button>
        </div> : harrySelected ? <div className="studio-sample-card">
          <h3>{text.studio.sampleHarry}</h3>
          <Group label={text.harry.finish}><div className="studio-sample-actions">
            {(['bright', 'muted'] as const).map(finish => (
              <button key={finish} type="button" aria-pressed={harryFinish === finish}
                onClick={() => chooseHarryFinish(finish)}>{text.harry.finishes[finish]}</button>
            ))}
          </div></Group>
          <Group label={text.harry.actionsAria}><div className="studio-harry-actions" role="group" aria-label={text.harry.actionsAria}>
            {(['aim', 'fire', 'reload', 'special'] as const).map(action => (
              <button key={action} type="button" aria-label={text.harry.actions[action]} title={text.harry.actions[action]}
                aria-pressed={action === 'aim' ? harryAiming : undefined} disabled={previewState !== 'ready'}
                onClick={() => chooseHarryAction(action)}>
                <ActionIcon kind={action} />
              </button>
            ))}
          </div></Group>
          <button type="button" className="studio-sample-back" onClick={selectClub}>{text.studio.sampleBack}</button>
        </div> : <>
        <Group label={text.studio.gender}><div className="studio-choices">
          {genders.map(label => {
            const gender = label.toLowerCase() as Gender
            return <button type="button" key={gender} aria-pressed={draft.gender === gender}
              onClick={() => setDraft(current => changeGender(current, gender))}>{text.studio.genderNames[gender]}</button>
          })}
        </div></Group>
        <Group label={text.studio.build}><div className="studio-choices">
          {builds.map(build => <button type="button" key={build} aria-pressed={draft.build === build}
            onClick={() => setDraft(current => ({ ...current, build }))}>{text.studio.buildNames[build]}</button>)}
        </div></Group>
        <h3>{text.studio.categories[category]}</h3>
        {category === 'Face' && <>
          {style('eyes', text.studio.eyes)}
          {swatches('eyeColor', text.studio.eyeColor)}
          {style('mouth', text.studio.mouth)}
          {style('eyebrows', text.studio.eyebrows)}
          <Group label={text.studio.details}><div className="studio-choices">
            {toggle('freckles', text.studio.freckles)}{draft.gender === 'male' && <>{toggle('moustache', text.studio.moustache)}{toggle('beard', text.studio.beard)}</>}
          </div></Group>
        </>}
        {category === 'Skin' && swatches('skin', text.studio.skinTone)}
        {category === 'Hair' && <>{style('hair', text.studio.style)}{shown.hair !== 'bald' && swatches('hairColor', text.studio.hairColor)}</>}
        {category === 'Top' && <>
          {style('top', text.studio.style)}{swatches('topColor', text.studio.primaryColor)}
          {shown.top !== 'plain-tee' && swatches('trimColor', text.studio.accentColor)}
        </>}
        {category === 'Bottom' && <>{style('bottom', text.studio.style)}{swatches('bottomColor', text.studio.color)}</>}
        {category === 'Shoes' && <>{style('shoes', text.studio.style)}{swatches('shoeColor', text.studio.color)}</>}
        {category === 'Dresses' && draft.gender === 'female' && <>
          {style('dress', text.studio.style)}
          {draft.dress !== 'none' && <>{swatches('dressColor', text.studio.dressColor)}{swatches('dressTrimColor', text.studio.accentColor)}</>}
          <p className="studio-note">{text.studio.dressNote}</p>
        </>}
        {category === 'Accessories' && <>
          {style('eyewear', text.studio.eyewear)}{style('headwear', text.studio.headwear)}{style('hairAccessory', text.studio.hairAccessories)}
          <Group label={text.studio.carry}><div className="studio-choices">{toggle('backpack', text.studio.backpack)}</div></Group>
        </>}
        {category === 'Circus' && <Group label={text.studio.costume}><div className="studio-choices">
          <button type="button" aria-pressed={!draft.costume} onClick={() => setDraft(current => current.costume ? wearCostume(current, null) : current)}>{text.studio.noCostume}</button>
          {costumes.map(id => <button type="button" key={id} aria-pressed={draft.costume === id}
            onClick={() => setDraft(current => wearCostume(current, id))}>{text.circus.acts[id]}</button>)}
        </div></Group>}
        </>}
      </section>
    </div>

    <footer className="studio-footer">
      <div>
        <button type="button" disabled={presetSelected} onClick={() => setDraft(randomAppearance(Math.random, draft.gender, draft.build))}>{text.studio.randomize}</button>
        <button type="button" disabled={presetSelected} onClick={() => setDraft(defaults)}>{text.studio.reset}</button>
      </div>
      <div>
        <button type="button" onClick={onCancel}>{text.studio.cancel}</button>
        <button type="button" className="studio-save" disabled={!canSave}
          onClick={() => { if (canSave) onSave(draft, validName) }}>{text.studio.save}</button>
      </div>
    </footer>
  </dialog>
}
