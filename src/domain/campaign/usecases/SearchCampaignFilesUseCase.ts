import { FileEntry } from '../models/FileEntry'
import { FolderNode } from '../models/FolderNode'

const NO_MATCH = -1

export class SearchCampaignFilesUseCase {
  /** Every word must appear in the file name or its folders. Best matches first. */
  execute(tree: FolderNode, query: string): FileEntry[] {
    const words = this._normalise(query).split(' ').filter(Boolean)
    const files = this._collect(tree)
    if (words.length === 0) return files

    return files
      .map(file => {
        const segments = file.path.slice(tree.path.length).split('/')
        const name = this._normalise(segments.pop()!.replace(/\.vtmd$/, ''))
        return { file, name, score: this._score(words, name, this._normalise(segments.join(' '))) }
      })
      .filter(match => match.score !== NO_MATCH)
      .sort((a, b) => a.score - b.score || a.name.length - b.name.length || a.name.localeCompare(b.name))
      .map(match => match.file)
  }

  private _collect(node: FolderNode): FileEntry[] {
    return [...node.files, ...node.children.flatMap(child => this._collect(child))]
  }

  /** Lower is better. */
  private _score(words: string[], name: string, folders: string): number {
    let total = 0
    for (const word of words) {
      if (name.startsWith(word)) total += 0
      else if (name.includes(` ${word}`)) total += 1
      else if (name.includes(word)) total += 2
      else if (folders.includes(word)) total += 3
      else return NO_MATCH
    }
    return total
  }

  private _normalise(text: string): string {
    return text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[-_\s]+/g, ' ')
      .trim()
  }
}
