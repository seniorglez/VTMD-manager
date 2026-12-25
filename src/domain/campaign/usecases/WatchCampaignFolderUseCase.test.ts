import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { WatchCampaignFolderUseCase } from './WatchCampaignFolderUseCase'

async function setup(folder = '/camp') {
  const unwatch = vi.fn()
  let emit: (paths: string[]) => void = () => {}
  const repo = {
    watchFolder: vi.fn(async (_path: string, onPaths: (paths: string[]) => void) => {
      emit = onPaths
      return unwatch
    }),
  }
  const onChange = vi.fn()
  const stop = await new WatchCampaignFolderUseCase(repo).execute(folder, onChange)
  return { emit: (...paths: string[]) => emit(paths), onChange, stop, unwatch }
}

describe('WatchCampaignFolderUseCase', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('reports a single change once', async () => {
    const { emit, onChange } = await setup()
    emit('/camp/a.vtmd')
    vi.runAllTimers()
    expect(onChange.mock.calls).toEqual([[['/camp/a.vtmd']]])
  })

  it('groups a burst into one call without duplicate paths', async () => {
    const { emit, onChange } = await setup()
    emit('/camp/a.vtmd')
    emit('/camp/a.vtmd', '/camp/b.vtmd')
    vi.runAllTimers()
    expect(onChange.mock.calls).toEqual([[['/camp/a.vtmd', '/camp/b.vtmd']]])
  })

  it('reports changes separated in time separately', async () => {
    const { emit, onChange } = await setup()
    emit('/camp/a.vtmd')
    vi.runAllTimers()
    emit('/camp/b.vtmd')
    vi.runAllTimers()
    expect(onChange.mock.calls).toEqual([[['/camp/a.vtmd']], [['/camp/b.vtmd']]])
  })

  it('ignores hidden paths', async () => {
    const { emit, onChange } = await setup()
    emit('/camp/.git/index', '/camp/sub/.a.vtmd.swp')
    vi.runAllTimers()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('reports normal files when the root is inside a hidden directory', async () => {
    const { emit, onChange } = await setup('/home/.data/camp')
    emit('/home/.data/camp/a.vtmd')
    vi.runAllTimers()
    expect(onChange).toHaveBeenCalledWith(['/home/.data/camp/a.vtmd'])
  })

  it('normalises Windows separators', async () => {
    const { emit, onChange } = await setup('C:\\camp')
    emit('C:\\camp\\sub\\a.vtmd', 'C:\\camp\\.git\\index')
    vi.runAllTimers()
    expect(onChange).toHaveBeenCalledWith(['C:/camp/sub/a.vtmd'])
  })

  it('stops the watcher and cancels the pending notification', async () => {
    const { emit, onChange, stop, unwatch } = await setup()
    emit('/camp/a.vtmd')
    stop()
    emit('/camp/b.vtmd')
    vi.runAllTimers()
    expect(unwatch).toHaveBeenCalledTimes(1)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('propagates repository errors', async () => {
    const repo = { watchFolder: vi.fn().mockRejectedValue(new Error('watch error')) }
    await expect(new WatchCampaignFolderUseCase(repo).execute('/camp', vi.fn())).rejects.toThrow('watch error')
  })
})
