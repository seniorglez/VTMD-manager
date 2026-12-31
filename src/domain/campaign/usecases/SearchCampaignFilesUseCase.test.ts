import { describe, it, expect } from 'vitest'
import { SearchCampaignFilesUseCase } from './SearchCampaignFilesUseCase'
import { FolderNode } from '../models/FolderNode'
import { VtmdType } from '../models/VtmdType'

const folder = (path: string, names: string[], children: FolderNode[] = []): FolderNode => ({
  name: path.split('/').pop()!,
  path,
  files: names.map(n => ({ path: `${path}/${n}`, type: VtmdType.Npc })),
  children,
})

const tree = folder('/home/vtmd', ['campaign.vtmd'], [
  folder('/home/vtmd/npcs', ['morgana-duval.vtmd', 'raimundo.vtmd', 'Iñigo_Cortés.vtmd']),
  folder('/home/vtmd/duval', ['club.vtmd']),
  folder('/home/vtmd/chapters', ['el-club-duval.vtmd', 'fatamorgana.vtmd']),
])

const search = (query: string) =>
  new SearchCampaignFilesUseCase().execute(tree, query).map(f => f.path.split('/').pop())

describe('SearchCampaignFilesUseCase', () => {
  it('ignores case, accents and separators', () => {
    expect(search('INIGO cortes')).toEqual(['Iñigo_Cortés.vtmd'])
    expect(search('morgana-duval')).toEqual(['morgana-duval.vtmd'])
  })

  it('accepts the words in any order', () => {
    expect(search('duval morgana')).toEqual(['morgana-duval.vtmd'])
  })

  it('ranks the start of the name, then a word, then the inside of a word', () => {
    expect(search('morgana')).toEqual(['morgana-duval.vtmd', 'fatamorgana.vtmd'])
    expect(search('club')).toEqual(['club.vtmd', 'el-club-duval.vtmd'])
  })

  it('ranks folder matches last', () => {
    expect(search('duval').at(-1)).toBe('club.vtmd')
  })

  it('does not match folders above the campaign or the file extension', () => {
    expect(search('home')).toEqual([])
    expect(search('vtmd')).toEqual([])
  })

  it('returns nothing when some word is missing', () => {
    expect(search('morgana zzz')).toEqual([])
  })

  it('returns every file for an empty query', () => {
    expect(search('  ')).toHaveLength(7)
  })
})
