import { css } from 'lit'

/** Colour of each document type, shared by the lists that show files. */
export const typeDotStyles = css`
  .type-dot {
    width: 7px;
    height: 7px;
    border-radius: 1px;
    flex-shrink: 0;
  }
  .type-character { background: #1a6b3a; }
  .type-npc       { background: #4a6b1a; }
  .type-chapter   { background: #1a3a6b; }
  .type-module    { background: #6b3a1a; }
  .type-campaign  { background: #6b1a1a; }
  .type-map       { background: #1a5a6b; }
  .type-markdown  { background: #7a7a7a; }
  .type-unknown   { background: #3a3a3a; }
`
