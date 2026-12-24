import { describe, expect, it } from 'vitest'
import { cloudErrorMessage, summarizeSaveJson } from './FishingCloudPanel'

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
})
