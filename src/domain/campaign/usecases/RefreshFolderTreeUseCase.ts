import { FolderNode } from '../models/FolderNode'
import { VtmdType } from '../models/VtmdType'
import { FolderTreeService } from '../services/FolderTreeService'

interface FolderTreeRepositoryPort {
  listFolderTree(folderPath: string, knownTypes: ReadonlyMap<string, VtmdType>): Promise<FolderNode>
}

export class RefreshFolderTreeUseCase {
  constructor(
    private readonly repo: FolderTreeRepositoryPort,
    private readonly treeService: FolderTreeService,
  ) {}

  /** Lists the folder again, reading only files that are new or affected by `changedPaths`. */
  async execute(previous: FolderNode, changedPaths: string[]): Promise<FolderNode> {
    const changed = changedPaths.map(path => this._normalise(path))
    const known = new Map<string, VtmdType>()
    this._collectUnchanged(previous, changed, known)
    return this.treeService.tidy(await this.repo.listFolderTree(previous.path, known))
  }

  private _collectUnchanged(node: FolderNode, changed: string[], known: Map<string, VtmdType>) {
    for (const file of node.files) {
      // Unknown types are not remembered: the last read may have failed.
      if (file.type === null) continue
      const path = this._normalise(file.path)
      // A changed path may also be a folder that was moved or replaced.
      if (!changed.some(c => path === c || path.startsWith(`${c}/`))) known.set(file.path, file.type)
    }
    for (const child of node.children) this._collectUnchanged(child, changed, known)
  }

  private _normalise(path: string): string {
    return path.replace(/\\/g, '/')
  }
}
