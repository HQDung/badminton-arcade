import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  allowsHairAccessory, availableStyles, builds, changed, changeGender, customLook, selectClothingStyle, wearCostume, colorPalettes, defaults, genders, harryFinishColor, harryFinishes, randomAppearance, styleId,
  type Appearance, type ColorField, type Gender, type HarryFinish, type StyleField, type ToggleField,
} from './characterAppearance'
import { ActionIcon, type ActionKind } from './actionIcons'
import type { HarryAction } from './harryActions'
import { thumbnails, thumbnailSheet } from './characterThumbnails'
import stylesUrl from './assets/studio/styles.webp'
import type { mountCharacterPreview } from './characterPreview'
import type { ActId } from './games/circus/save/circusSave'
import type { Copy } from './i18n'
import { CloseIcon, DiceIcon, OrbitIcon } from './icons'
import { StudioIcon } from './studioIcons'
import { DevicePanel } from './cloudSave/DevicePanel'
import { playerNameKey, profileName } from './cloudSave/schema'
import './characterStudio.css'

// The dresses come last: only a woman has them, and no other picture may move when they come or go.
const categories = ['Body', 'Face', 'Hair', 'Top', 'Bottom', 'Shoes', 'Accessories', 'Circus', 'Dresses'] as const

export type Category = typeof categories[number]
type Words = 'eyes' | 'mouth' | 'eyebrows' | 'details' | 'eyewear' | 'headwear' | 'hairAccessories' | 'carry'
type Shade = 'skinTone' | 'eyeColor' | 'hairColor' | 'primaryColor' | 'accentColor' | 'color' | 'dressColor'
/** One thing to choose at a time: its pictures, or a few switches, and the colours that go with it. */
type Part = { name?: Words; style?: StyleField; toggles?: ToggleField[]; colors?: [ColorField, Shade][] }
const parts: Record<Exclude<Category, 'Body' | 'Circus'>, Part[]> = {
  Face: [
    { name: 'eyes', style: 'eyes', colors: [['eyeColor', 'eyeColor']] }, { name: 'mouth', style: 'mouth' },
    { name: 'eyebrows', style: 'eyebrows' }, { name: 'details', toggles: ['freckles', 'moustache', 'beard'] },
  ],
  Hair: [{ style: 'hair', colors: [['hairColor', 'hairColor']] }],
  Top: [{ style: 'top', colors: [['topColor', 'primaryColor'], ['trimColor', 'accentColor']] }],
  Bottom: [{ style: 'bottom', colors: [['bottomColor', 'color']] }],
  Shoes: [{ style: 'shoes', colors: [['shoeColor', 'color']] }],
  Accessories: [
    { name: 'eyewear', style: 'eyewear' }, { name: 'headwear', style: 'headwear' },
    { name: 'hairAccessories', style: 'hairAccessory' }, { name: 'carry', toggles: ['backpack'] },
  ],
  Dresses: [{ style: 'dress', colors: [['dressColor', 'dressColor'], ['dressTrimColor', 'accentColor']] }],
}
/** What the camera comes close to. */
const closeTo = (category: Category, part?: Part): 'all' | 'head' | 'feet' =>
  category === 'Face' || category === 'Hair' || category === 'Accessories' && part?.name !== 'carry' ? 'head' : category === 'Shoes' ? 'feet' : 'all'

type View = ReturnType<typeof mountCharacterPreview>
const previewZoom = { min: 3.15, max: 5.1, step: .32, initial: 4 }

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
  const [category, setCategory] = useState<Category>('Body')
  const [partAt, setPartAt] = useState(0)
  const [gokuForm, setGokuForm] = useState<'base' | 'gold'>('base')
  const [harryFinish, setHarryFinish] = useState<HarryFinish>(saved.harryFinish ?? 'bright')
  const [harryAiming, setHarryAiming] = useState(false)
  const [angle, setAngle] = useState(0)
  const [zoom, setZoom] = useState(previewZoom.initial)
  const [previewState, setPreviewState] = useState<'loading' | 'dressing' | 'ready' | 'unavailable'>('loading')
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const options = useRef<HTMLDivElement>(null)
  const view = useRef<View | null>(null)
  const wardrobe = useRef<Partial<Record<Gender, Appearance>>>({})
  const fingers = useRef(new Map<number, { x: number; y: number }>())

  useEffect(() => {
    const panel = dialog.current!
    panel.showModal()
    // Not the name: on a phone its keyboard would cover everything.
    panel.focus()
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

  function pictures(field: StyleField) {
    return <div className="studio-pictures">
      {optionsFor(field).map(name => {
        const id = styleId(name)
        return <button className="studio-style" type="button" key={id} aria-label={name} title={name} aria-pressed={shown[field] === id}
          onClick={() => {
            if ((field === 'top' || field === 'bottom') && draft.dress !== 'none') {
              setDraft(current => selectClothingStyle(current, field, id))
            } else edit(field, id)
          }}>
          <span className="studio-thumbnail" aria-hidden="true"
            style={{ backgroundImage: `url(${stylesUrl})`, backgroundPosition: thumbnails[field][id], backgroundSize: thumbnailSheet }} />
        </button>
      })}
    </div>
  }

  function swatches(field: ColorField, label: string, named = false) {
    return <div className="studio-colors" key={field} role="group" aria-label={label}>
      {named && <span aria-hidden="true">{label}</span>}
      <div>
        {colorPalettes[field].map(([name, hex]) => <button type="button" key={hex} title={name} aria-label={name}
          aria-pressed={shown[field] === hex} onClick={() => edit(field, hex)}>
          <i style={{ backgroundColor: hex }} />
        </button>)}
      </div>
    </div>
  }

  /** A skill of a skin, to try on the figure: nothing is chosen by it. */
  function attempt(kind: ActionKind, label: string, go: () => void, on?: boolean) {
    return <button type="button" key={kind} disabled={previewState !== 'ready'} aria-pressed={on} onClick={go}>
      <i aria-hidden="true"><ActionIcon kind={kind} /></i>{label}
    </button>
  }

  /** A few words to choose from, side by side. */
  function words(label: string, list: { key: string; label: string; on: boolean; pick: () => void }[]) {
    return <div className="studio-words" role="group" aria-label={label}>
      {list.map(({ key, label, on, pick }) => <button type="button" key={key} aria-pressed={on} onClick={pick}>{label}</button>)}
    </div>
  }

  function startDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0 || fingers.current.size > 1) return
    event.currentTarget.setPointerCapture(event.pointerId)
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }

  /** One finger turns the figure, two bring it nearer. */
  function moveDrag(event: PointerEvent<HTMLCanvasElement>) {
    const finger = fingers.current.get(event.pointerId)
    if (!finger) return
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1]
    const dx = event.clientX - finger.x, was = other ? Math.hypot(finger.x - other.x, finger.y - other.y) : 0
    finger.x = event.clientX
    finger.y = event.clientY
    if (other) changeZoom((was - Math.hypot(finger.x - other.x, finger.y - other.y)) * .012)
    else setAngle(value => (value - dx * .014) % (Math.PI * 2))
  }

  function stopDrag(event: PointerEvent<HTMLCanvasElement>) {
    fingers.current.delete(event.pointerId)
  }

  function changeZoom(step: number) {
    setZoom(value => Math.min(previewZoom.max, Math.max(previewZoom.min, value + step)))
  }

  const validName = profileName(name)
  const canSave = !!validName || (!creatingForPark && !name.trim())
  const gokuSelected = draft.character === 'goku'
  const harrySelected = draft.character === 'harry'
  const presetSelected = gokuSelected || harrySelected
  const choices = category === 'Body' || category === 'Circus' ? [] : parts[category]
    .map(part => ({ ...part, toggles: part.toggles?.filter(field => draft.gender === 'male' || field !== 'moustache' && field !== 'beard') }))
    .filter(part => !part.style || optionsFor(part.style).length > 1)
  const part = choices[Math.min(partAt, choices.length - 1)]
  // The row of categories stays as it is for every skin; what a skin can change is lit, the rest is pale.
  const current = !presetSelected ? category : harrySelected ? 'Accessories' : null
  const near = gokuSelected ? 'tall' : harrySelected ? 'all' : closeTo(category, part), turned = Math.cos(angle) < 0

  useEffect(() => { view.current?.near(near) }, [near, previewState])
  useEffect(() => { options.current?.scrollTo?.(0, 0) }, [category, partAt])

  /** Man or woman, with the clothes that go with it: what was worn before comes back. */
  function dress(gender: Gender) {
    if (gender === draft.gender) return
    wardrobe.current[draft.gender] = draft
    const before = wardrobe.current[gender]
    setDraft(!before ? changeGender(draft, gender) : before.original ? before : { ...before, skin: draft.skin, build: draft.build })
  }

  function open(next: Category) {
    setCategory(next)
    setPartAt(0)
  }

  return <dialog ref={dialog} className="character-studio" tabIndex={-1} aria-labelledby="studio-title"
    onCancel={event => { event.preventDefault(); onCancel() }}>
    <h2 id="studio-title" className="visually-hidden">{creatingForPark ? text.studio.createTitle : text.studio.title}</h2>
    <header className="studio-top">
      <label className="studio-name" data-wrong={!canSave || undefined}><StudioIcon kind="pencil" /><input value={name} onChange={event => setName(event.target.value)} aria-label={text.arcadeCloud.name} placeholder={text.arcadeCloud.name}
        aria-invalid={!canSave} aria-required={creatingForPark || undefined} autoComplete="nickname" />
        {!canSave && name.trim() && <small role="status">{text.arcadeCloud.nameRule}</small>}</label>
      {!creatingForPark && <button type="button" className="studio-round" aria-expanded={devicesOpen} aria-label={text.arcadeCloud.devices} title={text.arcadeCloud.devices}
        onClick={() => setDevicesOpen(value => !value)}><StudioIcon kind="devices" /></button>}
      <button type="button" className="studio-round" aria-label={text.studio.close} onClick={onCancel}><CloseIcon /></button>
    </header>
    {/* First who one is; what stands under the figure belongs to that one only. */}
    <div className="studio-skins" role="group" aria-label={text.studio.samples} hidden={devicesOpen}>
      {([
        ['club', text.studio.sampleClub, !presetSelected, selectClub],
        ['goku', text.studio.sampleGoku, gokuSelected, selectGoku],
        ['harry', text.studio.sampleHarry, harrySelected, selectHarry],
      ] as const).map(([key, label, on, pick]) => <button type="button" key={key} aria-pressed={on} onClick={pick}>{label}</button>)}
    </div>
    {devicesOpen && <DevicePanel text={text.arcadeCloud} initialCode="" />}
    {/* Hidden, not removed: the preview stays on its canvas. */}
    <section className="studio-preview" hidden={devicesOpen} aria-label={text.studio.previewAria}>
      <canvas ref={canvas} aria-label={text.studio.previewInstructions} tabIndex={0}
        onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={stopDrag}
        onPointerCancel={stopDrag} onLostPointerCapture={stopDrag}
        onWheel={event => changeZoom(Math.sign(event.deltaY) * previewZoom.step / 2)}
        onKeyDown={event => {
          const turn = event.key === 'ArrowLeft' ? -.24 : event.key === 'ArrowRight' ? .24 : 0
          const nearer = event.key === '+' || event.key === '=' ? -1 : event.key === '-' ? 1 : 0
          if (!turn && !nearer) return
          event.preventDefault()
          if (turn) setAngle(value => (value + turn) % (Math.PI * 2))
          else changeZoom(nearer * previewZoom.step)
        }} />
      {previewState !== 'ready' && <p className="studio-preview-message" role="status">
        {previewState === 'unavailable' ? text.studio.unavailable : text.studio.loading}
      </p>}
      {!presetSelected && <div className="studio-tools studio-gender" role="group" aria-label={text.studio.gender}>
        {genders.map(label => {
          const gender = label.toLowerCase() as Gender
          return <button type="button" className="studio-round" key={gender} aria-label={text.studio.genderNames[gender]} title={text.studio.genderNames[gender]} aria-pressed={draft.gender === gender}
            onClick={() => {
              dress(gender)
              if (gender === 'male' && category === 'Dresses') open('Top')
            }}><StudioIcon kind={gender} /></button>
        })}
      </div>}
      <div className="studio-tools">
        <button type="button" className="studio-round" aria-label={turned ? text.studio.front : text.studio.back} title={turned ? text.studio.front : text.studio.back}
          onClick={() => setAngle(turned ? 0 : Math.PI)}><StudioIcon kind="turn" /></button>
        <button type="button" className="studio-round" disabled={presetSelected} aria-label={text.studio.randomize} title={text.studio.randomize}
          onClick={() => setDraft(randomAppearance(Math.random, draft.gender, draft.build))}><DiceIcon /></button>
        <button type="button" className="studio-round" disabled={presetSelected} aria-label={text.studio.reset} title={text.studio.reset}
          onClick={() => { wardrobe.current = {}; setDraft(defaults) }}><OrbitIcon kind="reset" /></button>
      </div>
    </section>

    <div className="studio-panel" hidden={devicesOpen}>
      <nav className="studio-categories" aria-label={text.studio.categoriesAria}>
        {categories.filter(name => (name !== 'Circus' || costumes.length > 0) && (name !== 'Dresses' || draft.gender === 'female')).map(name =>
          <button type="button" key={name} aria-pressed={current === name} disabled={presetSelected && name !== current}
            onClick={event => { open(name); event.currentTarget.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }) }}>
            <StudioIcon kind={name} /><span>{text.studio.categories[name]}</span>
          </button>)}
      </nav>

      {presetSelected && <section className="studio-options studio-own" aria-label={gokuSelected ? text.studio.sampleGoku : text.studio.sampleHarry}>
        <div className="studio-tries" role="group" aria-label={text.harry.actionsAria}>
          {gokuSelected && <>
            {attempt('transform', text.goku.transform, () => chooseGokuForm(gokuForm === 'gold' ? 'base' : 'gold'), gokuForm === 'gold')}
            {attempt('beam', text.goku.kamehameha, () => view.current?.kamehameha?.())}
          </>}
          {harrySelected && (['aim', 'fire', 'reload', 'special'] as const).map(action =>
            attempt(action, text.harry.actions[action], () => chooseHarryAction(action), action === 'aim' ? harryAiming : undefined))}
        </div>
        {harrySelected && <div className="studio-colors" role="group" aria-label={text.harry.finish}>
          <span aria-hidden="true">{text.harry.finish}</span>
          <div>
            {harryFinishes.map(finish => <button type="button" key={finish} title={text.harry.finishes[finish]} aria-label={text.harry.finishes[finish]}
              aria-pressed={harryFinish === finish} onClick={() => chooseHarryFinish(finish)}>
              <i style={{ backgroundColor: harryFinishColor[finish] }} />
            </button>)}
          </div>
        </div>}
      </section>}

      {!presetSelected && <section className="studio-options" aria-label={text.studio.optionsAria(text.studio.categories[category])}>
        {choices.length > 1 && <div className="studio-parts" role="group" aria-label={text.studio.categories[category]}>
          {choices.map((one, i) => <button type="button" key={one.name} aria-pressed={one === part} onClick={() => setPartAt(i)}>{text.studio[one.name!]}</button>)}
        </div>}
        <div ref={options} className="studio-scroll">
          {category === 'Body' && <>
            {words(text.studio.build, builds.map(build => ({ key: build, label: text.studio.buildNames[build], on: draft.build === build, pick: () => setDraft(current => ({ ...current, build })) })))}
          </>}
          {part?.style && pictures(part.style)}
          {part?.toggles && words(text.studio[part.name!], part.toggles.map(field => ({ key: field, label: text.studio[field], on: shown[field], pick: () => edit(field, !shown[field]) })))}
          {category === 'Circus' && words(text.studio.costume, [
            { key: 'none', label: text.studio.noCostume, on: !draft.costume, pick: () => setDraft(current => current.costume ? wearCostume(current, null) : current) },
            ...costumes.map(id => ({ key: id, label: text.circus.acts[id], on: draft.costume === id, pick: () => setDraft(current => wearCostume(current, id)) })),
          ])}
        </div>
        {category === 'Body' && swatches('skin', text.studio.skinTone)}
        {part?.colors?.filter(([field]) => !(field === 'hairColor' && shown.hair === 'bald') && !(field === 'trimColor' && shown.top === 'plain-tee') && !(category === 'Dresses' && draft.dress === 'none'))
          .map(([field, shade], _, all) => swatches(field, text.studio[shade], all.length > 1))}
      </section>}

      <button type="button" className="studio-save" disabled={!canSave}
        onClick={() => { if (canSave) onSave(draft, validName) }}>{text.studio.save}</button>
    </div>
  </dialog>
}
