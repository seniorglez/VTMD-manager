import { FolderNode } from '../models/FolderNode'

const byName = new Intl.Collator('es', { numeric: true, sensitivity: 'base' })

export class FolderTreeService {
  /** Sorts by name and drops folders that only hold files the app cannot open. Empty folders stay. */
  tidy(node: FolderNode): FolderNode {
    return {
      ...node,
      files: [...node.files].sort((a, b) => byName.compare(this._fileName(a.path), this._fileName(b.path))),
      children: node.children
        .filter(child => this._hasDocuments(child) || !this._hasOtherFiles(child))
        .map(child => this.tidy(child))
        .sort((a, b) => byName.compare(a.name, b.name)),
    }
  }

  private _fileName(path: string): string {
    return path.split('/').pop()!
  }

  private _hasDocuments(node: FolderNode): boolean {
    return node.files.length > 0 || node.children.some(child => this._hasDocuments(child))
  }

  private _hasOtherFiles(node: FolderNode): boolean {
    return !!node.hasOtherFiles || node.children.some(child => this._hasOtherFiles(child))
  }
}
