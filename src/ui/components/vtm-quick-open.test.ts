// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { CampaignBLC, FileEntry, FolderNode } from '../../domain/campaign/CampaignBLC'
import { VtmQuickOpen } from './vtm-quick-open'

const file = (name: string): FileEntry => ({ path: `/camp/npcs/${name}.vtmd`, type: null })
const tree: FolderNode = { name: 'camp', path: '/camp', files: [], children: [] }

describe('VtmQuickOpen', () => {
  let el: VtmQuickOpen
  const searchFiles = vi.fn()
  const opened = vi.fn()
  const closed = vi.fn()

  const input = () => el.shadowRoot!.querySelector('input')!
  const active = () => el.shadowRoot!.querySelector('li.active .name')?.textContent

  async function press(key: string) {
    input().dispatchEvent(new KeyboardEvent('keydown', { key }))
    await el.updateComplete
  }

  beforeEach(async () => {
    searchFiles.mockReset().mockReturnValue([file('a'), file('b')])
    opened.mockReset()
    closed.mockReset()
    el = new VtmQuickOpen()
    el.blc = { searchFiles } as unknown as CampaignBLC
    el.tree = tree
    el.addEventListener('vtmd-file-selected', e => opened((e as CustomEvent<string>).detail))
    el.addEventListener('quick-open-close', closed)
    document.body.append(el)
    await el.updateComplete
  })

  afterEach(() => { el.remove() })

  it('searches what is typed and goes back to the first result', async () => {
    await press('ArrowDown')
    input().value = 'mor'
    input().dispatchEvent(new Event('input'))
    await el.updateComplete
    expect(searchFiles).toHaveBeenLastCalledWith(tree, 'mor')
    expect(active()).toBe('a')
  })

  it('moves with the arrows, wrapping around, and opens with Enter', async () => {
    await press('ArrowUp')
    expect(active()).toBe('b')
    await press('ArrowDown')
    expect(active()).toBe('a')
    await press('ArrowDown')
    await press('Enter')
    expect(opened).toHaveBeenCalledWith('/camp/npcs/b.vtmd')
    expect(closed).toHaveBeenCalledTimes(1)
  })

  it('opens the clicked file', () => {
    el.shadowRoot!.querySelectorAll('li')[1]!.click()
    expect(opened).toHaveBeenCalledWith('/camp/npcs/b.vtmd')
  })

  it('closes with Escape and by clicking outside, without opening anything', async () => {
    await press('Escape')
    el.click()
    expect(closed).toHaveBeenCalledTimes(2)
    expect(opened).not.toHaveBeenCalled()
  })

  it('does nothing on Enter when there are no results', async () => {
    searchFiles.mockReturnValue([])
    input().value = 'zzz'
    input().dispatchEvent(new Event('input'))
    await el.updateComplete
    await press('Enter')
    expect(el.shadowRoot!.textContent).toContain('Sin resultados')
    expect(opened).not.toHaveBeenCalled()
    expect(closed).not.toHaveBeenCalled()
  })
})
