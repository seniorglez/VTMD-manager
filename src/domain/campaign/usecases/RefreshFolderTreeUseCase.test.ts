import { describe, it, expect, vi } from 'vitest'
import { RefreshFolderTreeUseCase } from './RefreshFolderTreeUseCase'
import { FolderTreeService } from '../services/FolderTreeService'
import { FolderNode } from '../models/FolderNode'
import { VtmdType } from '../models/VtmdType'

const tree = (root: string): FolderNode => ({
  name: 'camp',
  path: root,
  files: [{ path: `${root}/a.vtmd`, type: VtmdType.Campaign }],
  children: [{
    name: 'npcs',
    path: `${root}/npcs`,
    files: [{ path: `${root}/npcs/b.vtmd`, type: VtmdType.Npc }, { path: `${root}/npcs/c.vtmd`, type: VtmdType.Npc }, { path: `${root}/npcs/odd.vtmd`, type: null }],
    children: [],
  }],
})

async function knownAfter(changed: string[], root = '/camp') {
  const listFolderTree = vi.fn().mockResolvedValue(tree(root))
  await new RefreshFolderTreeUseCase({ listFolderTree }, new FolderTreeService()).execute(tree(root), changed)
  expect(listFolderTree.mock.calls[0]![0]).toBe(root)
  return [...(listFolderTree.mock.calls[0]![1] as Map<string, unknown>).keys()]
}

describe('RefreshFolderTreeUseCase', () => {
  it('reuses the known types, except those of changed files', async () => {
    expect(await knownAfter(['/camp/a.vtmd'])).toEqual(['/camp/npcs/b.vtmd', '/camp/npcs/c.vtmd'])
  })

  it('reads again everything below a changed folder, but not similarly named files', async () => {
    expect(await knownAfter(['/camp/npcs'])).toEqual(['/camp/a.vtmd'])
    expect(await knownAfter(['/camp/a'])).toHaveLength(3)
  })

  it('matches Windows paths', async () => {
    expect(await knownAfter(['C:/camp/npcs/b.vtmd'], 'C:\\camp')).toEqual(['C:\\camp/a.vtmd', 'C:\\camp/npcs/c.vtmd'])
  })

  it('tidies the new tree', async () => {
    const pdfs: FolderNode = { name: 'pdfs', path: '/camp/pdfs', files: [], children: [], hasOtherFiles: true }
    const repo = { listFolderTree: async () => ({ ...tree('/camp'), children: [pdfs] }) }
    const result = await new RefreshFolderTreeUseCase(repo, new FolderTreeService()).execute(tree('/camp'), [])
    expect(result.children).toEqual([])
  })

  it('propagates repository errors', async () => {
    const repo = { listFolderTree: async () => { throw new Error('fs error') } }
    await expect(new RefreshFolderTreeUseCase(repo, new FolderTreeService()).execute(tree('/camp'), [])).rejects.toThrow('fs error')
  })
})
