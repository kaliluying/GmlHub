import { describe, expect, it } from 'vitest'
import { detectImageExtension } from './fetch-app-icons.mjs'

const bytes = (...values) => Buffer.from(values)
const text = (value) => Buffer.from(value)

describe('detectImageExtension', () => {
  it('recognizes the icon formats browsers can render', () => {
    expect(detectImageExtension(Buffer.concat([bytes(0x89), text('PNG'), bytes(0x0d, 0x0a, 0x1a, 0x0a)]))).toBe('png')
    expect(detectImageExtension(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0))).toBe('jpg')
    expect(detectImageExtension(Buffer.concat([text('RIFF'), bytes(0, 0, 0, 0), text('WEBP')]))).toBe('webp')
    expect(detectImageExtension(bytes(0, 0, 1, 0, 1, 0, 16, 16))).toBe('ico')
    expect(detectImageExtension(text('GIF89a....'))).toBe('gif')
  })

  it('rejects HTML and short responses', () => {
    expect(detectImageExtension(text('<!doctype html><html></html>'))).toBeNull()
    expect(detectImageExtension(bytes(0x89, 0x50))).toBeNull()
  })
})
