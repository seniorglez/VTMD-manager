/** Plain Markdown files: shown as they are, without a `# vtmd:` header or VTMD tags. */
export function isMarkdownPath(path: string): boolean {
  return /\.md$/i.test(path)
}
