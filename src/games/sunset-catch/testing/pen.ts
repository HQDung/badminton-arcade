import { vi, type Mock } from 'vitest'

// A canvas context that takes every call and remembers it. Give your own methods to watch or replace some.
export function pen(own: Record<string, unknown> = {}) {
  return new Proxy(own, { get: (known, name: string) => known[name] ??= vi.fn() }) as unknown as Omit<CanvasRenderingContext2D, 'scale' | 'ellipse' | 'fillRect'> & { scale: Mock; ellipse: Mock; fillRect: Mock }
}
