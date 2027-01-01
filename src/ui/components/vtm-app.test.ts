// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { CampaignBLC, FolderNode } from '../../domain/campaign/CampaignBLC'
import { VtmApp } from './vtm-app'

vi.mock('./vtm-sidebar', () => ({ VtmSidebar: class {} }))
vi.mock('./vtm-viewer', () => ({ VtmViewer: class {} }))
vi.mock('./vtm-dice-tray', () => ({ VtmDiceTray: class {} }))
vi.mock('./vtm-update-notifier', () => ({ VtmUpdateNotifier: class {} }))
vi.mock('./vtm-map-import', () => ({ VtmMapImport: class {} }))

const load = vi.fn()
customElements.define('vtm-viewer', class extends HTMLElement { load = load })

const tree: FolderNode = { name: 'camp', path: '/camp', files: [{ path: '/camp/a.vtmd', type: null }], children: [] }

describe('VtmApp quick open', () => {
  let app: VtmApp
  const dialog = () => app.shadowRoot!.querySelector('vtm-quick-open')
  const sidebar = () => app.shadowRoot!.querySelector('vtm-sidebar')!

  async function ctrlP() {
    const event = new KeyboardEvent('keydown', { key: 'p', ctrlKey: true, cancelable: true })
    document.dispatchEvent(event)
    await app.updateComplete
    return event
  }

  beforeEach(async () => {
    app = new VtmApp()
    app.campaignBlc = { searchFiles: () => tree.files } as unknown as CampaignBLC
    document.body.append(app)
    await app.updateComplete
    sidebar().dispatchEvent(new CustomEvent('campaign-tree-changed', { detail: tree }))
  })

  afterEach(() => { app.remove() })

  it('toggles with Ctrl+P and never lets the webview print', async () => {
    expect((await ctrlP()).defaultPrevented).toBe(true)
    expect(dialog()).not.toBeNull()
    await ctrlP()
    expect(dialog()).toBeNull()
  })

  it('stays closed while no campaign is open', async () => {
    sidebar().dispatchEvent(new CustomEvent('campaign-tree-changed', { detail: null }))
    await ctrlP()
    expect(dialog()).toBeNull()
  })

  it('opens the chosen file in a tab and closes', async () => {
    sidebar().dispatchEvent(new CustomEvent('open-quick-open'))
    await app.updateComplete
    dialog()!.dispatchEvent(new CustomEvent('vtmd-file-selected', { detail: '/camp/a.vtmd' }))
    dialog()!.dispatchEvent(new CustomEvent('quick-open-close'))
    await app.updateComplete
    expect(dialog()).toBeNull()
    const bar = app.shadowRoot!.querySelector('vtm-tab-bar') as HTMLElement & { activeTab: string }
    expect(bar.activeTab).toBe('/camp/a.vtmd')
    expect(load).toHaveBeenCalledWith('/camp/a.vtmd')
  })
})

describe('VtmApp tabs', () => {
  let app: VtmApp
  const $ = (selector: string) => app.shadowRoot!.querySelector(selector)
  const bar = () => $('vtm-tab-bar') as (HTMLElement & { activeTab: string; tabs: { path: string }[] }) | null
  const activeFile = () => ($('vtm-sidebar') as HTMLElement & { activeFile: string }).activeFile
  const viewer = (path: string) => $(`vtm-viewer[data-path="${path}"]`)
  const paths = () => bar()?.tabs.map(t => t.path) ?? []

  async function open(path: string) {
    $('vtm-sidebar')!.dispatchEvent(new CustomEvent('vtmd-file-selected', { detail: path, bubbles: true }))
    await app.updateComplete
  }

  async function emit(target: Element, type: string, detail?: unknown) {
    target.dispatchEvent(new CustomEvent(type, { detail, bubbles: true }))
    await app.updateComplete
  }

  const markDirty = (path: string) => emit(viewer(path)!, 'vtm-dirty-changed', { path, dirty: true })

  beforeEach(async () => {
    app = new VtmApp()
    document.body.append(app)
    await app.updateComplete
    await open('/a.vtmd')
    await open('/b.vtmd')
    await open('/c.vtmd')
  })

  afterEach(() => { app.remove() })

  it('tells the sidebar which file is active', async () => {
    expect(activeFile()).toBe('/c.vtmd')
    await emit(bar()!, 'tab-activate', '/a.vtmd')
    expect(activeFile()).toBe('/a.vtmd')
  })

  it('closes every tab when nothing is unsaved', async () => {
    await emit(bar()!, 'tab-close-all')
    expect(bar()).toBeNull()
    expect($('.empty-state')).not.toBeNull()
    expect(activeFile()).toBe('')
  })

  it('keeps unsaved tabs, with their viewer, and activates the first one left', async () => {
    const kept = viewer('/b.vtmd')
    await markDirty('/b.vtmd')
    await emit(bar()!, 'tab-close-all')
    expect(paths()).toEqual(['/b.vtmd'])
    expect(activeFile()).toBe('/b.vtmd')
    expect(viewer('/b.vtmd')).toBe(kept)
  })

  it('leaves the active tab active when it is unsaved', async () => {
    await markDirty('/a.vtmd')
    await markDirty('/c.vtmd')
    await emit(bar()!, 'tab-close-all')
    expect(paths()).toEqual(['/a.vtmd', '/c.vtmd'])
    expect(activeFile()).toBe('/c.vtmd')
  })

  it('closes all with Ctrl+Shift+W', async () => {
    const event = new KeyboardEvent('keydown', { key: 'W', ctrlKey: true, shiftKey: true, cancelable: true })
    document.dispatchEvent(event)
    await app.updateComplete
    expect(event.defaultPrevented).toBe(true)
    expect(bar()).toBeNull()
  })

  it('keeps each viewer with its own file when an earlier tab closes', async () => {
    const kept = viewer('/b.vtmd')
    await emit(bar()!, 'tab-close', '/a.vtmd')
    expect(viewer('/b.vtmd')).toBe(kept)
  })
})
