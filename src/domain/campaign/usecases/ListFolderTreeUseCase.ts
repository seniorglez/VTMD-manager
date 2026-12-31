import { FolderNode } from '../models/FolderNode'
import { FolderTreeService } from '../services/FolderTreeService'

interface FolderTreeRepositoryPort {
  listFolderTree(folderPath: string): Promise<FolderNode>
}

export class ListFolderTreeUseCase {
  constructor(
    private readonly repo: FolderTreeRepositoryPort,
    private readonly treeService: FolderTreeService,
  ) {}

  async execute(folderPath: string): Promise<FolderNode> {
    return this.treeService.tidy(await this.repo.listFolderTree(folderPath))
  }
}
