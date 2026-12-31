import { invoke } from '@tauri-apps/api/core'
import { appConfigDir } from '@tauri-apps/api/path'
import { readTextFile, readDir, writeTextFile, mkdir, exists, watch } from '@tauri-apps/plugin-fs'
import { FolderNode } from '../../domain/campaign/models/FolderNode'
import { FileEntry } from '../../domain/campaign/models/FileEntry'
import { VtmdType } from '../../domain/campaign/models/VtmdType'
import { isMarkdownPath } from '../../domain/campaign/services/isMarkdownPath'

export class TauriClient {
  async pickFile(): Promise<string | null> {
    try {
      const result = await invoke<string | string[] | null>('plugin:dialog|open', {
        options: {
          multiple: false,
          filters: [{ name: 'VTMD', extensions: ['vtmd'] }],
        },
      })
      if (Array.isArray(result)) return result[0] ?? null
      return result
    } catch (cause) {
      const msg = `[TauriClient.pickFile] → ${cause}`
      console.error(msg, cause)
      throw new Error(msg, { cause })
    }
  }

  async readFile(path: string): Promise<string> {
    try {
      return await readTextFile(path)
    } catch (cause) {
      const msg = `[TauriClient.readFile] path="${path}" → ${cause}`
      console.error(msg, cause)
      throw new Error(msg, { cause })
    }
  }

  async pickFolder(): Promise<string | null> {
    try {
      return await invoke<string | null>('plugin:dialog|open', {
        options: {
          directory: true,
          multiple: false,
        },
      })
    } catch (cause) {
      const msg = `[TauriClient.pickFolder] → ${cause}`
      console.error(msg, cause)
      throw new Error(msg, { cause })
    }
  }

  async writeFile(path: string, content: string): Promise<void> {
    try {
      await writeTextFile(path, content)
    } catch (cause) {
      const msg = `[TauriClient.writeFile] path="${path}" → ${cause}`
      console.error(msg, cause)
      throw new Error(msg, { cause })
    }
  }

  async listVtmdFiles(folderPath: string): Promise<string[]> {
    try {
      const entries = await readDir(folderPath)
      return entries
        .filter(e => typeof e.name === 'string' && e.name.endsWith('.vtmd'))
        .map(e => `${folderPath}/${e.name}`)
    } catch (cause) {
      const msg = `[TauriClient.listVtmdFiles] folderPath="${folderPath}" → ${cause}`
      console.error(msg, cause)
      throw new Error(msg, { cause })
    }
  }

  /** Files present in `knownTypes` are listed without reading them again. */
  async listFolderTree(
    folderPath: string,
    knownTypes: ReadonlyMap<string, VtmdType> = new Map(),
  ): Promise<FolderNode> {
    try {
      const entries = (await readDir(folderPath)).filter(
        // Tauri's scopes reject dotfiles on Unix, so descending into `.git` would fail the whole tree.
        entry => typeof entry.name === 'string' && !entry.name.startsWith('.') && entry.name !== 'node_modules',
      )
      const folders = entries.filter(entry => entry.isDirectory)
      const documents = entries.filter(entry => !entry.isDirectory && /.\.(vtmd|md)$/i.test(entry.name))
      const [files, children] = await Promise.all([
        Promise.all(documents.map(async (entry): Promise<FileEntry> => {
          const path = `${folderPath}/${entry.name}`
          const known = knownTypes.get(path)
          if (known) return { path, type: known }
          return { path, type: isMarkdownPath(path) ? null : await this._peekVtmdType(path) }
        })),
        Promise.all(folders.map(entry => this.listFolderTree(`${folderPath}/${entry.name}`, knownTypes))),
      ])
      const hasOtherFiles = folders.length + documents.length < entries.length
      const name = folderPath.split('/').pop() ?? folderPath
      return { name, path: folderPath, files, children, hasOtherFiles }
    } catch (cause) {
      const msg = `[TauriClient.listFolderTree] folderPath="${folderPath}" → ${cause}`
      console.error(msg, cause)
      throw new Error(msg, { cause })
    }
  }

  async watchFolder(folderPath: string, onPaths: (paths: string[]) => void): Promise<() => void> {
    try {
      return await watch(
        folderPath,
        event => {
          // Listing the tree reads every file, so reacting to reads would refresh forever.
          if (typeof event.type === 'object' && 'access' in event.type) return
          onPaths(event.paths)
        },
        { recursive: true, delayMs: 500 },
      )
    } catch (cause) {
      const msg = `[TauriClient.watchFolder] folderPath="${folderPath}" → ${cause}`
      console.error(msg, cause)
      throw new Error(msg, { cause })
    }
  }

  async createDirectory(path: string): Promise<void> {
    try {
      await mkdir(path)
    } catch (cause) {
      const msg = `[TauriClient.createDirectory] path="${path}" → ${cause}`
      console.error(msg, cause)
      throw new Error(msg, { cause })
    }
  }

  async saveLastFolder(path: string): Promise<void> {
    try {
      const dir = await appConfigDir()
      await mkdir(dir, { recursive: true })
      await writeTextFile(`${dir}/last-folder.txt`, path)
    } catch (cause) {
      const msg = `[TauriClient.saveLastFolder] path="${path}" → ${cause}`
      console.error(msg, cause)
      throw new Error(msg, { cause })
    }
  }

  async loadLastFolder(): Promise<string | null> {
    try {
      const dir = await appConfigDir()
      const filePath = `${dir}/last-folder.txt`
      if (!(await exists(filePath))) return null
      const content = await readTextFile(filePath)
      return content.trim() || null
    } catch (cause) {
      console.error(`[TauriClient.loadLastFolder] → ${cause}`)
      return null
    }
  }

  private async _peekVtmdType(path: string): Promise<VtmdType | null> {
    try {
      const content = await readTextFile(path)
      const firstLine = content.split('\n')[0] ?? ''
      const match = firstLine.match(/^#\s*vtmd:(\w+)/)
      if (!match) return null
      const raw = match[1] as string
      return (Object.values(VtmdType) as string[]).includes(raw) ? (raw as VtmdType) : null
    } catch {
      return null
    }
  }
}
