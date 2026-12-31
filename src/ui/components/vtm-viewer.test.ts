// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ok, err } from 'neverthrow'
import { CampaignBLC, VtmdError, VtmdType } from '../../domain/campaign/CampaignBLC'
import { VtmViewer } from './vtm-viewer'
import { openUrl } from '@tauri-apps/plugin-opener'

vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: vi.fn() }))
vi.mock('./vtm-map-viewer', () => ({ VtmMapViewer: class {} }))

const PATH = '/camp/a.vtmd'
const doc = (body: string) => `# vtmd:chapter\n${body}`

describe('VtmViewer.refreshFromDisk', () => {
  let disk: string | null
  let viewer: VtmViewer
  const render = vi.fn((d: { body: string }) => `<p>${d.body}</p>`)

  const text = () => viewer.shadowRoot!.querySelector('article')?.textContent
  const textarea = () => viewer.shadowRoot!.querySelector('textarea')
  const button = (label: string) =>
    Array.from(viewer.shadowRoot!.querySelectorAll('button')).find(b => b.textContent!.includes(label))

  async function editDraft(content: string) {
    button('Editar')!.click()
    await viewer.updateComplete
    textarea()!.value = content
    textarea()!.dispatchEvent(new Event('input'))
    await viewer.updateComplete
  }

  async function refresh() {
    await viewer.refreshFromDisk()
    await viewer.updateComplete
  }

  beforeEach(async () => {
    disk = doc('original')
    render.mockClear()
    const blc = {
      lastError: '',
      readAsset: async () => {
        if (disk === null) throw new Error('not found')
        return disk
      },
      openFile: async () => disk === null
        ? err(VtmdError.ReadFailed)
        : ok({ type: VtmdType.Chapter, body: disk.split('\n')[1]!, filePath: PATH, rawContent: disk }),
      render,
      renderRaw: (raw: string) => `<p>${raw}</p>`,
    }
    viewer = new VtmViewer()
    viewer.blc = blc as unknown as CampaignBLC
    document.body.append(viewer)
    await viewer.load(PATH)
    await viewer.updateComplete
  })

  afterEach(() => { viewer.remove() })

  it('keeps the draft and shows a notice while editing', async () => {
    await editDraft(doc('borrador'))
    disk = doc('externo')
    await refresh()
    expect(textarea()!.value).toBe(doc('borrador'))
    expect(viewer.shadowRoot!.querySelector('.disk-notice')).not.toBeNull()
  })

  it('loads the disk version when the user chooses to reload', async () => {
    await editDraft(doc('borrador'))
    disk = doc('externo')
    await refresh()
    button('Recargar')!.click()
    await vi.waitFor(() => expect(text()).toBe('externo'))
    expect(textarea()).toBeNull()
  })

  it('shows the new content in read mode', async () => {
    disk = doc('externo')
    await refresh()
    expect(text()).toBe('externo')
  })

  it('does nothing when the content is identical', async () => {
    await refresh()
    expect(render).toHaveBeenCalledTimes(1)
    expect(text()).toBe('original')
  })

  it('keeps the last content when the file is deleted', async () => {
    disk = null
    await refresh()
    expect(text()).toBe('original')
    expect(viewer.shadowRoot!.querySelector('.error')).toBeNull()
  })
})

describe('VtmViewer links', () => {
  let viewer: VtmViewer
  const selected = vi.fn()

  async function click(href: string) {
    const blc = {
      openFile: async (path: string) => ok({ type: null, body: '', filePath: path, rawContent: '' }),
      render: () => `<a href="${href}">link</a>`,
    }
    viewer.blc = blc as unknown as CampaignBLC
    await viewer.load('/camp/docs/index.md')
    await viewer.updateComplete
    const event = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true })
    viewer.shadowRoot!.querySelector('article a')!.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  }

  beforeEach(() => {
    selected.mockReset()
    vi.mocked(openUrl).mockReset().mockResolvedValue(undefined)
    viewer = new VtmViewer()
    viewer.addEventListener('vtmd-file-selected', e => selected((e as CustomEvent<string>).detail))
    document.body.append(viewer)
  })

  afterEach(() => { viewer.remove() })

  it.each([
    ['../npcs/morgana.vtmd', '/camp/npcs/morgana.vtmd'],
    ['guia.md#reglas', '/camp/docs/guia.md'],
    ['Acto%201/plan.md', '/camp/docs/Acto 1/plan.md'],
  ])('opens %s as a document', async (href, path) => {
    await click(href)
    expect(selected).toHaveBeenCalledWith(path)
  })

  it('never leaves the app through links to other files', async () => {
    await click('foto.png')
    expect(selected).not.toHaveBeenCalled()
  })

  it('opens web links in the browser, even those ending in .md', async () => {
    await click('https://example.com/README.md')
    expect(openUrl).toHaveBeenCalledWith('https://example.com/README.md')
    expect(selected).not.toHaveBeenCalled()
  })

  it('marks plain Markdown so it gets its own styles', async () => {
    await click('x.md')
    expect(viewer.shadowRoot!.querySelector('article')!.className).toBe('markdown')
  })
})
