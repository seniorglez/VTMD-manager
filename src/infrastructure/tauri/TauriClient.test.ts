import { describe, it, expect, vi, beforeEach } from 'vitest'
import { watch, WatchEvent } from '@tauri-apps/plugin-fs'
import { TauriClient } from './TauriClient'

vi.mock('@tauri-apps/plugin-fs', () => ({ watch: vi.fn() }))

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
