interface FolderWatchRepositoryPort {
  watchFolder(folderPath: string, onPaths: (paths: string[]) => void): Promise<() => void>
}

const COALESCE_MS = 200

export class WatchCampaignFolderUseCase {
  constructor(private readonly repo: FolderWatchRepositoryPort) {}

  /** Reports bursts of changes as one `onChange` call. Resolves to a function that stops watching. */
  async execute(folderPath: string, onChange: (paths: string[]) => void): Promise<() => void> {
    const root = this._normalise(folderPath)
    const pending = new Set<string>()
    let timer: ReturnType<typeof setTimeout> | undefined
    let stopped = false

    const flush = () => {
      timer = undefined
      const paths = [...pending]
      pending.clear()
      onChange(paths)
    }

    const unwatch = await this.repo.watchFolder(folderPath, rawPaths => {
      if (stopped) return
      for (const rawPath of rawPaths) {
        const path = this._normalise(rawPath)
        if (!this._isHidden(root, path)) pending.add(path)
      }
      if (pending.size > 0 && timer === undefined) timer = setTimeout(flush, COALESCE_MS)
    })

    return () => {
      if (stopped) return
      stopped = true
      clearTimeout(timer)
      unwatch()
    }
  }

  private _normalise(path: string): string {
    return path.replace(/\\/g, '/')
  }

  /** Only segments below the root count: the campaign itself may live inside a hidden directory. */
  private _isHidden(root: string, path: string): boolean {
    if (!path.startsWith(`${root}/`)) return false
    return path.slice(root.length + 1).split('/').some(segment => segment.startsWith('.'))
  }
}
