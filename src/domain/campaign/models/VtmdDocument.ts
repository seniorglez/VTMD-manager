import { VtmdType } from './VtmdType'

export interface VtmdDocument {
  /** `null` for plain Markdown files. */
  type: VtmdType | null
  body: string
  filePath: string
  rawContent: string
}
