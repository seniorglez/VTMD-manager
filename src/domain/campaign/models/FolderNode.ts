import { FileEntry } from './FileEntry'

export interface FolderNode {
  name: string
  path: string
  files: FileEntry[]
  children: FolderNode[]
  /** The folder directly holds files the app cannot open. */
  hasOtherFiles?: boolean
}
