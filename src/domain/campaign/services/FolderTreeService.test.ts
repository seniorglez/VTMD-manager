import { describe, it, expect } from 'vitest'
import { FolderTreeService } from './FolderTreeService'
import { FolderNode } from '../models/FolderNode'

const folder = (name: string, files: string[] = [], children: FolderNode[] = [], hasOtherFiles = false): FolderNode => ({
  name, path: `/${name}`, files: files.map(f => ({ path: `/${name}/${f}`, type: null })), children, hasOtherFiles,
})
const tidy = (...children: FolderNode[]) =>
  new FolderTreeService().tidy(folder('camp', [], children)).children.map(c => c.name)

describe('FolderTreeService.tidy', () => {
  it('drops folders that only hold other files, at any depth', () => {
    expect(tidy(folder('pdfs', [], [], true), folder('raw', [], [folder('deep', [], [], true), folder('empty')]))).toEqual([])
  })

  it('keeps folders with documents, even deep ones next to other files', () => {
    expect(tidy(folder('graph', ['a.md'], [], true), folder('x', [], [folder('y', ['b.vtmd'])], true))).toEqual(['graph', 'x'])
  })

  it('keeps empty folders, so files can be created in them', () => {
    expect(tidy(folder('Mapas'), folder('nested', [], [folder('empty')]))).toEqual(['Mapas', 'nested'])
  })

  it('always keeps the root', () => {
    expect(new FolderTreeService().tidy(folder('camp', [], [], true)).name).toBe('camp')
  })

  it('sorts files and folders ignoring case and accents, with natural numbers', () => {
    const tree = new FolderTreeService().tidy(
      folder('camp', ['cap-10.vtmd', 'cap-2.vtmd', 'Álamo.vtmd'], [folder('npcs'), folder('Archivo')]),
    )
    expect(tree.files.map(f => f.path)).toEqual(['/camp/Álamo.vtmd', '/camp/cap-2.vtmd', '/camp/cap-10.vtmd'])
    expect(tree.children.map(c => c.name)).toEqual(['Archivo', 'npcs'])
  })
})
