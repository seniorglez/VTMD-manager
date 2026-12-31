import { Result, err } from 'neverthrow'
import { OpenVtmdFileUseCase } from './usecases/OpenVtmdFileUseCase'
import { OpenCampaignFolderUseCase } from './usecases/OpenCampaignFolderUseCase'
import { SaveVtmdFileUseCase } from './usecases/SaveVtmdFileUseCase'
import { ListFolderTreeUseCase } from './usecases/ListFolderTreeUseCase'
import { RefreshFolderTreeUseCase } from './usecases/RefreshFolderTreeUseCase'
import { CreateVtmdFileUseCase } from './usecases/CreateVtmdFileUseCase'
import { CreateDirectoryUseCase } from './usecases/CreateDirectoryUseCase'
import { ParseCampaignMapUseCase } from './usecases/ParseCampaignMapUseCase'
import { WatchCampaignFolderUseCase } from './usecases/WatchCampaignFolderUseCase'
import { SearchCampaignFilesUseCase } from './usecases/SearchCampaignFilesUseCase'
import { VtmdParserService } from './services/VtmdParserService'
import { isMarkdownPath } from './services/isMarkdownPath'
import { VtmdDocument } from './models/VtmdDocument'
import { VtmdError } from './models/VtmdError'
import { VtmdType } from './models/VtmdType'
import { FolderNode } from './models/FolderNode'
import { FileEntry } from './models/FileEntry'
import { CampaignMap } from './models/CampaignMap'

export type { VtmdDocument } from './models/VtmdDocument'
export type { FolderNode } from './models/FolderNode'
export type { FileEntry } from './models/FileEntry'
export type { CampaignMap } from './models/CampaignMap'
export type { MapArea } from './models/MapArea'
export type { Point } from './models/Point'
export type { LegendEntry } from './models/LegendEntry'
export { VtmdType } from './models/VtmdType'
export { VtmdError } from './models/VtmdError'
export { isMarkdownPath } from './services/isMarkdownPath'

interface CampaignRepositoryPort {
  pickFile(): Promise<string | null>
  readFile(path: string): Promise<string>
  writeFile(path: string, content: string): Promise<void>
  pickFolder(): Promise<string | null>
  listVtmdFiles(folderPath: string): Promise<string[]>
  listFolderTree(folderPath: string): Promise<FolderNode>
  createDirectory(path: string): Promise<void>
  saveLastFolder(path: string): Promise<void>
  loadLastFolder(): Promise<string | null>
}

export class CampaignBLC {
  lastError = ''

  constructor(
    private readonly openVtmdFile: OpenVtmdFileUseCase,
    private readonly openCampaignFolder: OpenCampaignFolderUseCase,
    private readonly saveVtmdFile: SaveVtmdFileUseCase,
    private readonly parser: VtmdParserService,
    private readonly repo: CampaignRepositoryPort,
    private readonly listFolderTreeUseCase: ListFolderTreeUseCase,
    private readonly createVtmdFile: CreateVtmdFileUseCase,
    private readonly createDirectoryUseCase: CreateDirectoryUseCase,
    private readonly parseCampaignMap: ParseCampaignMapUseCase,
    private readonly watchCampaignFolder: WatchCampaignFolderUseCase,
    private readonly searchCampaignFiles: SearchCampaignFilesUseCase,
    private readonly refreshFolderTreeUseCase: RefreshFolderTreeUseCase,
  ) {}

  pickFile(): Promise<string | null> {
    return this.repo.pickFile()
  }

  async openFile(path: string): Promise<Result<VtmdDocument, VtmdError>> {
    this.lastError = ''
    try {
      const content = await this.repo.readFile(path)
      if (typeof content !== 'string') {
        this.lastError = `readFile returned ${typeof content} instead of string`
        console.error(`[CampaignBLC.openFile] path="${path}" →`, this.lastError, content)
        return err(VtmdError.ReadFailed)
      }
      return this.openVtmdFile.execute(content, path)
    } catch (cause) {
      this.lastError = String(cause)
      console.error(`[CampaignBLC.openFile] path="${path}" → ${cause}`)
      return err(VtmdError.ReadFailed)
    }
  }

  render(doc: VtmdDocument): string {
    return doc.type === null ? this.parser.renderPlain(doc.body) : this.parser.render(doc.body)
  }

  renderRaw(rawContent: string, path: string): string {
    if (isMarkdownPath(path)) return this.parser.renderPlain(rawContent)
    const body = rawContent.split('\n').slice(1).join('\n').trimStart()
    return this.parser.render(body)
  }

  async saveFile(path: string, rawContent: string): Promise<Result<void, VtmdError>> {
    this.lastError = ''
    const result = await this.saveVtmdFile.execute(path, rawContent)
    result.mapErr(e => {
      this.lastError = `VtmdError: ${e}`
    })
    return result
  }

  pickFolder(): Promise<string | null> {
    return this.repo.pickFolder()
  }

  async listFiles(folderPath: string): Promise<string[]> {
    try {
      return await this.openCampaignFolder.execute(folderPath)
    } catch (cause) {
      console.error(`[CampaignBLC.listFiles] folderPath="${folderPath}" → ${cause}`)
      throw cause
    }
  }

  listFolderTree(folderPath: string): Promise<FolderNode> {
    return this.listFolderTreeUseCase.execute(folderPath)
  }

  refreshFolderTree(previous: FolderNode, changedPaths: string[]): Promise<FolderNode> {
    return this.refreshFolderTreeUseCase.execute(previous, changedPaths)
  }

  watchFolder(folderPath: string, onChange: (paths: string[]) => void): Promise<() => void> {
    return this.watchCampaignFolder.execute(folderPath, onChange)
  }

  searchFiles(tree: FolderNode, query: string): FileEntry[] {
    return this.searchCampaignFiles.execute(tree, query)
  }

  createFile(
    folderPath: string,
    filename: string,
    type: VtmdType,
  ): Promise<Result<string, VtmdError>> {
    return this.createVtmdFile.execute(folderPath, filename, type)
  }

  createDirectory(parentPath: string, name: string): Promise<Result<string, VtmdError>> {
    return this.createDirectoryUseCase.execute(parentPath, name)
  }

  parseMap(doc: VtmdDocument): Result<CampaignMap, VtmdError> {
    return this.parseCampaignMap.execute(doc)
  }

  readAsset(path: string): Promise<string> {
    return this.repo.readFile(path)
  }

  async saveAsset(path: string, content: string): Promise<Result<void, VtmdError>> {
    return this.saveVtmdFile.execute(path, content)
  }

  saveLastFolder(path: string): Promise<void> {
    return this.repo.saveLastFolder(path)
  }

  loadLastFolder(): Promise<string | null> {
    return this.repo.loadLastFolder()
  }
}
