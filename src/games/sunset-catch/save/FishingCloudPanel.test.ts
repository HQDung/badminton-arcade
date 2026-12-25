import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FishingCloudPanel, cloudErrorMessage, summarizeSaveJson } from './FishingCloudPanel'

describe('FishingCloudPanel helpers', () => {
  it('summarizes best score and fish count safely from save JSON', () => {
    expect(summarizeSaveJson(null)).toEqual({ best: 0, fishCount: 0 })
    expect(summarizeSaveJson('{bad json')).toEqual({ best: 0, fishCount: 0 })
    expect(summarizeSaveJson(JSON.stringify({
      version: 2,
      fishing: {
        best: 420,
        records: {
          minnow: { count: 3 },
          gold: { count: 2 },
          whale: 1,
        },
      },
    }))).toEqual({ best: 420, fishCount: 6 })
  })

  it('maps API and network errors to friendly VI and EN messages', () => {
    expect(cloudErrorMessage(new Error('invalid_code'), 'vi')).toContain('không hợp lệ')
    expect(cloudErrorMessage(new Error('code_not_found'), 'vi')).toContain('Không tìm thấy')
    expect(cloudErrorMessage(new Error('rate_limited'), 'vi')).toContain('quá nhiều')
    expect(cloudErrorMessage(new TypeError('Failed to fetch'), 'vi')).toContain('Mất kết nối')

    expect(cloudErrorMessage(new Error('invalid_code'), 'en')).toContain('Invalid code')
    expect(cloudErrorMessage(new Error('code_not_found'), 'en')).toContain('No backup found')
    expect(cloudErrorMessage(new Error('rate_limited'), 'en')).toContain('Too many attempts')
    expect(cloudErrorMessage(new TypeError('Failed to fetch'), 'en')).toContain('Network error')
  })

  it('hides floating trigger when showTrigger is false, but still renders conflict dialog', () => {
    const onHomeHtml = renderToStaticMarkup(createElement(FishingCloudPanel, {
      locale: 'en',
      conflict: null,
      onClearConflict: () => {},
      showTrigger: true,
    }))
    expect(onHomeHtml).toContain('cloud-save-trigger')
    expect(onHomeHtml).toContain('Cloud save')

    const offHomeHtml = renderToStaticMarkup(createElement(FishingCloudPanel, {
      locale: 'en',
      conflict: null,
      onClearConflict: () => {},
      showTrigger: false,
    }))
    expect(offHomeHtml).not.toContain('cloud-save-trigger')
    expect(offHomeHtml).not.toContain('role="dialog"')

    const conflictHtml = renderToStaticMarkup(createElement(FishingCloudPanel, {
      locale: 'en',
      conflict: {
        serverSaveJson: JSON.stringify({ version: 2, fishing: { best: 90, records: { a: { count: 1 } } } }),
        serverRevision: 2,
        serverUpdatedAt: 1000,
      },
      onClearConflict: () => {},
      showTrigger: false,
    }))
    expect(conflictHtml).not.toContain('cloud-save-trigger')
    expect(conflictHtml).toContain('role="dialog"')
    expect(conflictHtml).toContain('Save conflict')
  })
})
