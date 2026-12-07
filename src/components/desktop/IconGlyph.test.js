import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import IconGlyph from './IconGlyph.vue'

describe('IconGlyph', () => {
  it('uses a fetched image when one is provided', () => {
    const wrapper = mount(IconGlyph, { props: { name: 'future-app', imageSrc: '/icons/future-app.png' } })

    expect(wrapper.find('image').attributes('href')).toBe('/icons/future-app.png')
  })

  it('falls back to the dedicated glyph without an image', () => {
    const wrapper = mount(IconGlyph, { props: { name: 'fastcore' } })

    expect(wrapper.find('image').exists()).toBe(false)
    expect(wrapper.findAll('circle')).toHaveLength(2)
  })

  it('prefers a fetched image over the dedicated glyph', () => {
    const wrapper = mount(IconGlyph, { props: { name: 'fastcore', imageSrc: '/icons/fastcore.ico' } })

    expect(wrapper.find('image').attributes('href')).toBe('/icons/fastcore.ico')
    expect(wrapper.findAll('circle')).toHaveLength(0)
  })
})
