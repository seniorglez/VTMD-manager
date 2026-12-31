import { FileEntry, isMarkdownPath } from '../../domain/campaign/CampaignBLC'

export function typeDotClass(file: FileEntry): string {
  if (file.type) return `type-${file.type}`
  return isMarkdownPath(file.path) ? 'type-markdown' : 'type-unknown'
}
