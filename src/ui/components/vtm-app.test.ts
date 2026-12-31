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
