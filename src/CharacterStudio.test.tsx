// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { defaults } from './characterAppearance'
import { CharacterStudio } from './CharacterStudio'
import { playerNameKey } from './cloudSave/schema'
import { copyFor } from './i18n'

const preview = vi.hoisted(() => ({
  appearance: vi.fn(), reduceMotion: vi.fn(), angle: vi.fn(), zoom: vi.fn(), near: vi.fn(), dispose: vi.fn(),
  gokuForm: vi.fn(), kamehameha: vi.fn(), harryFinish: vi.fn(), harryAction: vi.fn(() => true),
}))

vi.mock('./characterPreview', () => ({
  mountCharacterPreview: (_canvas: HTMLCanvasElement, _look: unknown, onShown?: () => void) => {
    onShown?.()
    return {
      ...preview,
      appearance(value: { character?: string }) {
        preview.appearance(value)
        onShown?.()
      },
    }
  },
}))

afterEach(() => {
  for (const fn of Object.values(preview)) fn.mockClear()
})

it.each([true, false])('requires a name only for Park onboarding (%s)', async creatingForPark => {
  const env = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = env.IS_REACT_ACT_ENVIRONMENT
  env.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  const onSave = vi.fn()
  const onCancel = vi.fn()
  const text = copyFor.en
  try {
    await act(async () => {
      root.render(<CharacterStudio saved={defaults} creatingForPark={creatingForPark}
        reduced text={text} onSave={onSave} onCancel={onCancel} />)
    })
    const save = container.querySelector<HTMLButtonElement>('.studio-save')!
    const input = container.querySelector<HTMLInputElement>('[autocomplete=nickname]')!
    const dialog = container.querySelector('dialog')!
    expect(dialog.querySelector('h2')?.textContent).toBe(creatingForPark ? text.studio.createTitle : text.studio.title)
    expect(save.disabled).toBe(creatingForPark)
    expect(dialog.querySelector('.studio-top')!.textContent).toBe('')
    await act(async () => { save.click() })
    if (!creatingForPark) {
      expect(onSave).toHaveBeenCalledWith(defaults, null)
      return
    }

    expect(onSave).not.toHaveBeenCalled()
    const setName = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    await act(async () => {
      setName.call(input, 'A')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(save.disabled).toBe(true)
    await act(async () => {
      setName.call(input, '  An  ')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(save.disabled).toBe(false)
    await act(async () => { dialog.dispatchEvent(new Event('cancel', { cancelable: true })) })
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onSave).not.toHaveBeenCalled()
    expect(localStorage.getItem(playerNameKey)).toBeNull()
    await act(async () => { save.click() })
    expect(onSave).toHaveBeenCalledWith(defaults, 'An')
  } finally {
    await act(async () => { root.unmount() })
    container.remove()
    env.IS_REACT_ACT_ENVIRONMENT = previous
  }
})

it('selects the Goku sample, previews its forms and Kamehameha, and keeps the club look underneath', async () => {
  const env = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = env.IS_REACT_ACT_ENVIRONMENT
  env.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  const onSave = vi.fn()
  const onCancel = vi.fn()
  const text = copyFor.en
  const saved = { ...defaults, original: false as const, top: 'hoodie' as const }
  const button = (label: string) => [...container.querySelectorAll('button')]
    .find(item => item.textContent?.trim() === label || item.getAttribute('aria-label') === label) as HTMLButtonElement | undefined
  try {
    await act(async () => {
      root.render(<CharacterStudio saved={saved} reduced text={text} onSave={onSave} onCancel={onCancel} />)
    })
    await act(async () => { button(text.studio.sampleGoku)!.click() })
    expect(button(text.studio.categories.Face)!.disabled).toBe(true)
    expect(button(text.studio.sampleGoku)!.getAttribute('aria-pressed')).toBe('true')
    expect(button(text.studio.randomize)!.disabled).toBe(true)
    expect(button(text.studio.reset)!.disabled).toBe(true)
    expect(button(text.goku.transform)!.getAttribute('aria-pressed')).toBe('false')
    await act(async () => { button(text.goku.transform)!.click() })
    expect(preview.gokuForm).toHaveBeenCalledWith('gold')
    expect(button(text.goku.transform)!.getAttribute('aria-pressed')).toBe('true')
    const kamehameha = button(text.goku.kamehameha)!
    expect(kamehameha.disabled).toBe(false)
    await act(async () => { kamehameha.click() })
    expect(preview.kamehameha).toHaveBeenCalledOnce()

    await act(async () => { button(text.studio.sampleClub)!.click() })
    expect(button(text.studio.categories.Face)!.disabled).toBe(false)
    expect(button(text.studio.randomize)!.disabled).toBe(false)

    await act(async () => { button(text.studio.sampleGoku)!.click() })
    await act(async () => { container.querySelector<HTMLButtonElement>('.studio-save')!.click() })
    expect(onSave).toHaveBeenCalledWith({ ...saved, character: 'goku' }, null)

    await act(async () => { button(text.studio.sampleClub)!.click() })
    await act(async () => { container.querySelector<HTMLButtonElement>('.studio-save')!.click() })
    expect(onSave).toHaveBeenLastCalledWith(saved, null)

    await act(async () => { button(text.studio.sampleGoku)!.click() })
    await act(async () => { container.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true })) })
    expect(onCancel).toHaveBeenCalledOnce()
  } finally {
    await act(async () => { root.unmount() })
    container.remove()
    env.IS_REACT_ACT_ENVIRONMENT = previous
  }
})

it('selects the Harry sample, previews finishes and the four actions, and saves the finish', async () => {
  const env = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = env.IS_REACT_ACT_ENVIRONMENT
  env.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  const onSave = vi.fn()
  const onCancel = vi.fn()
  const text = copyFor.en
  const saved = { ...defaults, original: false as const, top: 'hoodie' as const }
  const button = (label: string) => [...container.querySelectorAll('button')]
    .find(item => item.textContent?.trim() === label || item.getAttribute('aria-label') === label) as HTMLButtonElement | undefined
  try {
    await act(async () => {
      root.render(<CharacterStudio saved={saved} reduced text={text} onSave={onSave} onCancel={onCancel} />)
    })
    await act(async () => { button(text.studio.sampleHarry)!.click() })
    expect(button(text.studio.categories.Face)!.disabled).toBe(true)
    expect(button(text.studio.sampleHarry)!.getAttribute('aria-pressed')).toBe('true')
    expect(button(text.studio.randomize)!.disabled).toBe(true)
    expect(button(text.studio.reset)!.disabled).toBe(true)
    expect(button(text.harry.finishes.bright)!.getAttribute('aria-pressed')).toBe('true')
    expect(button(text.studio.categories.Accessories)!.disabled).toBe(false)
    await act(async () => { button(text.harry.finishes.muted)!.click() })
    expect(preview.harryFinish).toHaveBeenCalledWith('muted')
    expect(button(text.harry.finishes.muted)!.getAttribute('aria-pressed')).toBe('true')
    for (const action of ['aim', 'fire', 'reload', 'special'] as const) {
      const control = button(text.harry.actions[action])!
      expect(control.disabled).toBe(false)
      await act(async () => { control.click() })
      expect(preview.harryAction).toHaveBeenCalledWith(action)
    }
    expect(button(text.harry.actions.aim)!.getAttribute('aria-pressed')).toBe('true')
    await act(async () => { container.querySelector<HTMLButtonElement>('.studio-save')!.click() })
    expect(onSave).toHaveBeenCalledWith({ ...saved, character: 'harry', harryFinish: 'muted' }, null)
    await act(async () => { button(text.studio.sampleClub)!.click() })
    await act(async () => { container.querySelector<HTMLButtonElement>('.studio-save')!.click() })
    expect(onSave).toHaveBeenLastCalledWith(saved, null)
  } finally {
    await act(async () => { root.unmount() })
    container.remove()
    env.IS_REACT_ACT_ENVIRONMENT = previous
  }
})

it('shows one thing to choose at a time, and dresses only to a woman', async () => {
  const env = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = env.IS_REACT_ACT_ENVIRONMENT
  env.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  const text = copyFor.en
  const button = (label: string) => [...container.querySelectorAll('button')]
    .find(item => item.textContent?.trim() === label || item.getAttribute('aria-label') === label) as HTMLButtonElement | undefined
  const press = (label: string) => act(async () => { button(label)!.click() })
  try {
    await act(async () => {
      root.render(<CharacterStudio saved={defaults} reduced text={text} onSave={vi.fn()} onCancel={vi.fn()} />)
    })
    expect(button(text.studio.genderNames.male)).toBeDefined()
    expect(button(text.studio.categories.Dresses)).toBeUndefined()
    await press(text.studio.categories.Face)
    expect(button(text.studio.genderNames.male)).toBeDefined()
    expect(container.querySelectorAll('.studio-pictures')).toHaveLength(1)
    expect(preview.near).toHaveBeenLastCalledWith('head')
    await press(text.studio.details)
    expect(container.querySelector('.studio-pictures')).toBeNull()
    expect(button(text.studio.beard)).toBeDefined()
    await press(text.studio.categories.Body)
    await press(text.studio.genderNames.female)
    const names = [...container.querySelectorAll('.studio-categories button')].map(item => item.textContent)
    expect(names.at(-1)).toBe(text.studio.categories.Dresses)
    // From any category; a category of hers only is left, and his own clothes come back.
    await press(text.studio.categories.Dresses)
    await press(text.studio.genderNames.male)
    expect(button(text.studio.categories.Top)!.getAttribute('aria-pressed')).toBe('true')
    expect(preview.appearance).toHaveBeenLastCalledWith(defaults)
  } finally {
    await act(async () => { root.unmount() })
    container.remove()
    env.IS_REACT_ACT_ENVIRONMENT = previous
  }
})
