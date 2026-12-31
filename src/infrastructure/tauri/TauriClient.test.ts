import { describe, it, expect, vi, beforeEach } from 'vitest'
import { watch, readDir, readTextFile, DirEntry, WatchEvent } from '@tauri-apps/plugin-fs'
import { TauriClient } from './TauriClient'
import { VtmdType } from '../../domain/campaign/models/VtmdType'

vi.mock('@tauri-apps/plugin-fs', () => ({ watch: vi.fn(), readDir: vi.fn(), readTextFile: vi.fn() }))

const watchMock = vi.mocked(watch)

async function start() {
  const unwatch = vi.fn()
  watchMock.mockResolvedValue(unwatch)
  const onPaths = vi.fn()
  const stop = await new TauriClient().watchFolder('/camp', onPaths)
  const callback = watchMock.mock.calls[0]![1]
  const emit = (type: WatchEvent['type']) => callback({ type, paths: ['/camp/a.vtmd'], attrs: null })
  return { emit, onPaths, stop, unwatch }
}

describe('TauriClient.watchFolder', () => {
  beforeEach(() => { watchMock.mockReset() })

  it('ignores access events, which the app itself causes by reading', async () => {
    const { emit, onPaths } = await start()
    emit({ access: { kind: 'open', mode: 'any' } })
    expect(onPaths).not.toHaveBeenCalled()
  })

  it.each<WatchEvent['type']>([
    { create: { kind: 'file' } },
    { modify: { kind: 'data', mode: 'any' } },
    { remove: { kind: 'file' } },
    'any',
  ])('forwards the paths of %j events', async type => {
    const { emit, onPaths } = await start()
    emit(type)
    expect(onPaths).toHaveBeenCalledWith(['/camp/a.vtmd'])
  })

  it('watches recursively and returns the unwatch function', async () => {
    const { stop, unwatch } = await start()
    expect(watchMock).toHaveBeenCalledWith('/camp', expect.any(Function), { recursive: true, delayMs: 500 })
    expect(stop).toBe(unwatch)
  })

  it('throws an error with context when watching fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    watchMock.mockRejectedValue('forbidden')
    await expect(new TauriClient().watchFolder('/camp', vi.fn())).rejects.toThrow(
      '[TauriClient.watchFolder] folderPath="/camp" → forbidden',
    )
  })
})

describe('TauriClient.listFolderTree', () => {
  const readDirMock = vi.mocked(readDir)
  const dir = (name: string): DirEntry => ({ name, isDirectory: true, isFile: false, isSymlink: false })
  const file = (name: string): DirEntry => ({ name, isDirectory: false, isFile: true, isSymlink: false })

  /** Any folder missing from `folders` is rejected, as Tauri does with paths outside the scope. */
  function givenFolders(folders: Record<string, DirEntry[]>) {
    readDirMock.mockImplementation(async path => {
      const entries = folders[String(path)]
      if (!entries) throw `forbidden path: ${path}`
      return entries
    })
  }

  beforeEach(() => {
    readDirMock.mockReset()
    vi.mocked(readTextFile).mockResolvedValue('# vtmd:npc\n')
  })

  it('lists a campaign under git without reading .git', async () => {
    givenFolders({ '/camp': [dir('.git'), dir('npcs'), file('a.vtmd')], '/camp/npcs': [] })
    const tree = await new TauriClient().listFolderTree('/camp')
    expect(tree.children.map(c => c.name)).toEqual(['npcs'])
    expect(tree.files).toEqual([{ path: '/camp/a.vtmd', type: 'npc' }])
    expect(readDirMock).not.toHaveBeenCalledWith('/camp/.git')
  })

  it('skips hidden folders inside subfolders', async () => {
    givenFolders({ '/camp': [dir('npcs')], '/camp/npcs': [dir('.obsidian')] })
    const tree = await new TauriClient().listFolderTree('/camp')
    expect(tree.children[0]!.children).toEqual([])
  })

  it('skips hidden files', async () => {
    givenFolders({ '/camp': [file('.borrador.vtmd')] })
    expect((await new TauriClient().listFolderTree('/camp')).files).toEqual([])
  })

  it('lists a root that lives inside a hidden folder', async () => {
    givenFolders({ '/home/.camps/one': [file('a.vtmd')] })
    expect((await new TauriClient().listFolderTree('/home/.camps/one')).files).toHaveLength(1)
  })

  it('still throws when a visible folder cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    givenFolders({ '/camp': [dir('npcs')] })
    await expect(new TauriClient().listFolderTree('/camp')).rejects.toThrow('forbidden path: /camp/npcs')
  })

  it('lists .md files without reading them, and skips node_modules', async () => {
    vi.mocked(readTextFile).mockClear()
    givenFolders({ '/camp': [file('README.md'), dir('node_modules')] })
    const tree = await new TauriClient().listFolderTree('/camp')
    expect(tree.files).toEqual([{ path: '/camp/README.md', type: null }])
    expect(tree.children).toEqual([])
    expect(readTextFile).not.toHaveBeenCalled()
  })

  it('does not read again the files whose type is known', async () => {
    vi.mocked(readTextFile).mockClear()
    givenFolders({ '/camp': [dir('npcs'), file('a.vtmd')], '/camp/npcs': [file('b.vtmd')] })
    const tree = await new TauriClient().listFolderTree('/camp', new Map([['/camp/npcs/b.vtmd', VtmdType.Map]]))
    expect(tree.children[0]!.files).toEqual([{ path: '/camp/npcs/b.vtmd', type: 'map' }])
    expect(vi.mocked(readTextFile).mock.calls).toEqual([['/camp/a.vtmd']])
  })

  it('flags folders holding files the app cannot open', async () => {
    givenFolders({ '/camp': [dir('pdfs'), file('a.vtmd')], '/camp/pdfs': [file('core.pdf')] })
    const tree = await new TauriClient().listFolderTree('/camp')
    expect(tree.hasOtherFiles).toBe(false)
    expect(tree.children[0]!.hasOtherFiles).toBe(true)
  })
})
