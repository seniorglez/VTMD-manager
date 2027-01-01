// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { CampaignBLC, FolderNode, VtmdType } from '../../domain/campaign/CampaignBLC'
import { VtmSidebar } from './vtm-sidebar'

const tree = (root: string, ...names: string[]): FolderNode => ({
  name: 'camp',
  path: root,
  files: [],
  children: [{
    name: 'sub',
    path: `${root}/sub`,
    children: [],
    files: names.map(n => ({ path: `${root}/sub/${n}.vtmd`, type: VtmdType.Npc })),
  }],
})

describe('VtmSidebar auto refresh', () => {
  let sidebar: VtmSidebar
  let emit: (paths: string[]) => void
  const stops: ReturnType<typeof vi.fn>[] = []
  const listFolderTree = vi.fn()
  const blc = {
    loadLastFolder: vi.fn(),
    saveLastFolder: vi.fn(),
    pickFolder: vi.fn(),
    listFolderTree,
    refreshFolderTree: vi.fn((previous: FolderNode, _changed: string[]) => listFolderTree(previous.path)),
    watchFolder: vi.fn(),
  }

  const names = () =>
    Array.from(sidebar.shadowRoot!.querySelectorAll('.file-name')).map(e => e.textContent)

  beforeEach(async () => {
    stops.length = 0
    blc.loadLastFolder.mockReset().mockResolvedValue('/camp')
    blc.saveLastFolder.mockReset().mockResolvedValue(undefined)
    blc.pickFolder.mockReset()
    blc.listFolderTree.mockReset().mockImplementation(async (root: string) => tree(root, 'a'))
    blc.watchFolder.mockReset().mockImplementation(async (_: string, cb: typeof emit) => {
      emit = cb
      const stop = vi.fn()
      stops.push(stop)
      return stop
    })
    sidebar = new VtmSidebar()
    sidebar.blc = blc as unknown as CampaignBLC
    document.body.append(sidebar)
    await vi.waitFor(() => expect(blc.watchFolder).toHaveBeenCalled())
    await sidebar.updateComplete
    const rows = sidebar.shadowRoot!.querySelectorAll<HTMLElement>('.dir-row')
    rows[1]!.click()
    await sidebar.updateComplete
  })

  afterEach(() => { sidebar.remove() })

  it('marks only the active file and follows it', async () => {
    blc.listFolderTree.mockResolvedValue(tree('/camp', 'a', 'b'))
    emit(['/camp/sub/b.vtmd'])
    await vi.waitFor(() => expect(names()).toEqual(['a', 'b']))
    const marked = async (path: string) => {
      sidebar.activeFile = path
      await sidebar.updateComplete
      return Array.from(sidebar.shadowRoot!.querySelectorAll('.file-item.active .file-name')).map(e => e.textContent)
    }
    expect(await marked('/camp/sub/a.vtmd')).toEqual(['a'])
    expect(await marked('/camp/sub/b.vtmd')).toEqual(['b'])
    expect(await marked('')).toEqual([])
  })

  it('keeps folders expanded when the tree refreshes', async () => {
    expect(names()).toEqual(['a'])
    blc.listFolderTree.mockResolvedValue(tree('/camp', 'a', 'b'))
    const onChanged = vi.fn()
    sidebar.addEventListener('campaign-files-changed', onChanged)
    emit(['/camp/sub/b.vtmd'])
    await vi.waitFor(() => expect(names()).toEqual(['a', 'b']))
    expect(onChanged).toHaveBeenCalledTimes(1)
  })

  it('runs one more refresh, without overlap, when changes arrive during one', async () => {
    blc.listFolderTree.mockClear()
    let finishFirst: (node: FolderNode) => void = () => {}
    blc.listFolderTree
      .mockImplementationOnce(() => new Promise<FolderNode>(resolve => { finishFirst = resolve }))
      .mockResolvedValue(tree('/camp', 'c'))
    emit(['/camp/x.vtmd'])
    emit(['/camp/y.vtmd'])
    emit(['/camp/z.vtmd'])
    expect(blc.listFolderTree).toHaveBeenCalledTimes(1)
    finishFirst(tree('/camp', 'b'))
    await vi.waitFor(() => expect(names()).toEqual(['c']))
    expect(blc.listFolderTree).toHaveBeenCalledTimes(2)
  })

  it('passes on the changed paths, and retries them if the refresh fails', async () => {
    blc.refreshFolderTree.mockClear()
    blc.listFolderTree.mockRejectedValueOnce(new Error('vanished'))
    emit(['/camp/x.vtmd'])
    await new Promise(resolve => setTimeout(resolve))
    expect(names()).toEqual(['a'])
    emit(['/camp/y.vtmd'])
    await new Promise(resolve => setTimeout(resolve))
    emit(['/camp/z.vtmd'])
    expect(blc.refreshFolderTree.mock.calls.map(call => call[1])).toEqual([
      ['/camp/x.vtmd'],
      ['/camp/x.vtmd', '/camp/y.vtmd'],
      ['/camp/z.vtmd'],
    ])
  })

  it('stops watching the previous folder when another one is opened', async () => {
    blc.pickFolder.mockResolvedValue('/other')
    sidebar.shadowRoot!.querySelector<HTMLElement>('.open-btn')!.click()
    await vi.waitFor(() => expect(blc.watchFolder).toHaveBeenCalledTimes(2))
    expect(stops[0]).toHaveBeenCalledTimes(1)
    expect(stops[1]).not.toHaveBeenCalled()
  })
})

describe('VtmSidebar last campaign', () => {
  async function mount(blc: object) {
    const sidebar = new VtmSidebar()
    sidebar.blc = blc as CampaignBLC
    document.body.append(sidebar)
    await new Promise(resolve => setTimeout(resolve))
    await sidebar.updateComplete
    const error = sidebar.shadowRoot!.querySelector('pre')?.textContent
    sidebar.remove()
    return error
  }

  it('explains why the last campaign could not be opened', async () => {
    const error = await mount({
      loadLastFolder: async () => '/gone',
      listFolderTree: async () => { throw new Error('not found') },
    })
    expect(error).toContain('/gone')
    expect(error).toContain('not found')
  })

  it('shows no error when there is no last campaign', async () => {
    expect(await mount({ loadLastFolder: async () => null })).toBeUndefined()
  })
})
