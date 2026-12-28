// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { defaults } from './characterAppearance'
import { CharacterStudio } from './CharacterStudio'
import { playerNameKey } from './cloudSave/schema'
import { copyFor } from './i18n'

vi.mock('./characterPreview', () => ({
  mountCharacterPreview: () => ({
    appearance() {}, reduceMotion() {}, angle() {}, zoom() {}, dispose() {},
  }),
}))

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
