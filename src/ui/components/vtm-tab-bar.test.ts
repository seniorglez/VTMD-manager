// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { VtmTabBar } from './vtm-tab-bar'

describe('VtmTabBar', () => {
  let bar: VtmTabBar

  beforeEach(async () => {
    bar = new VtmTabBar()
    bar.tabs = [{ path: '/a.vtmd', label: 'a' }, { path: '/b.vtmd', label: 'b' }]
    bar.activeTab = '/b.vtmd'
    document.body.append(bar)
    await bar.updateComplete
  })

  afterEach(() => { bar.remove() })

  it('marks only the active tab', () => {
    const active = Array.from(bar.shadowRoot!.querySelectorAll('.tab.active .tab-label'))
    expect(active.map(e => e.textContent)).toEqual(['b'])
  })

  it('asks to close every tab', () => {
    const onCloseAll = vi.fn()
    bar.addEventListener('tab-close-all', onCloseAll)
    bar.shadowRoot!.querySelector<HTMLElement>('.close-all-btn')!.click()
    expect(onCloseAll).toHaveBeenCalledTimes(1)
  })
})
