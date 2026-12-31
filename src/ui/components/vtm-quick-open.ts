import { LitElement, html, css } from 'lit'
import { customElement, property, state } from 'lit/decorators.js'
import { CampaignBLC, FileEntry, FolderNode } from '../../domain/campaign/CampaignBLC'
import { typeDotStyles } from './typeDotStyles'
import { typeDotClass } from './typeDotClass'

const MAX_RESULTS = 50

@customElement('vtm-quick-open')
export class VtmQuickOpen extends LitElement {
  static styles = [typeDotStyles, css`
    :host {
      position: fixed;
      inset: 0;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      padding-top: 12vh;
      background: rgba(0, 0, 0, 0.5);
      z-index: 100;
      font-family: Georgia, 'Times New Roman', serif;
    }
    .dialog {
      width: min(560px, 90vw);
      max-height: 60vh;
      display: flex;
      flex-direction: column;
      background: #161616;
      border: 1px solid #2a2a2a;
      border-radius: 4px;
      overflow: hidden;
    }
    input {
      margin: 10px;
      padding: 8px 10px;
      background: #0f0f0f;
      border: 1px solid #3a2a2a;
      border-radius: 2px;
      color: #c8b8a2;
      font-family: inherit;
      font-size: 0.95rem;
      outline: none;
    }
    input:focus { border-color: #8b0000; }
    ul { list-style: none; margin: 0; padding: 0 0 8px; overflow-y: auto; }
    li {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 6px 14px;
      font-size: 0.88rem;
      color: #c8b8a2;
      cursor: pointer;
    }
    li:hover { background: #1e1e1e; }
    li.active { background: rgba(139, 0, 0, 0.3); }
    .name { white-space: nowrap; }
    .folder {
      flex: 1;
      min-width: 0;
      color: #6b5e4e;
      font-size: 0.75rem;
      text-align: right;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .empty { padding: 4px 14px 14px; color: #6b5e4e; font-size: 0.85rem; font-style: italic; }
  `]

  @property({ attribute: false }) declare blc: CampaignBLC
  @property({ attribute: false }) declare tree: FolderNode

  @state() private query = ''
  @state() private activeIndex = 0

  private get _results(): FileEntry[] {
    return this.blc.searchFiles(this.tree, this.query).slice(0, MAX_RESULTS)
  }

  firstUpdated() {
    this.renderRoot.querySelector('input')!.focus()
  }

  updated() {
    this.renderRoot.querySelector('li.active')?.scrollIntoView?.({ block: 'nearest' })
  }

  private _close() {
    this.dispatchEvent(new CustomEvent('quick-open-close', { bubbles: true, composed: true }))
  }

  private _open(file: FileEntry | undefined) {
    if (!file) return
    this.dispatchEvent(
      new CustomEvent<string>('vtmd-file-selected', { detail: file.path, bubbles: true, composed: true }),
    )
    this._close()
  }

  private _onInput(e: Event) {
    this.query = (e.target as HTMLInputElement).value
    this.activeIndex = 0
  }

  private _onKeyDown(e: KeyboardEvent) {
    const count = this._results.length
    if (e.key === 'Escape') this._close()
    else if (e.key === 'Enter') this._open(this._results[this.activeIndex])
    else if (e.key === 'ArrowDown' && count) this.activeIndex = (this.activeIndex + 1) % count
    else if (e.key === 'ArrowUp' && count) this.activeIndex = (this.activeIndex - 1 + count) % count
    else return
    e.preventDefault()
  }

  render() {
    const results = this._results
    return html`
      <div class="dialog" @click=${(e: Event) => e.stopPropagation()}>
        <input
          type="text"
          placeholder="Buscar por nombre o carpeta…"
          spellcheck="false"
          .value=${this.query}
          @input=${this._onInput}
          @keydown=${this._onKeyDown}
        />
        ${results.length === 0 ? html`<div class="empty">Sin resultados</div>` : html`
          <ul>
            ${results.map((file, i) => {
              const segments = file.path.slice(this.tree.path.length + 1).split('/')
              const name = segments.pop()!.replace(/\.vtmd$/, '')
              return html`
                <li class=${i === this.activeIndex ? 'active' : ''} @click=${() => this._open(file)}>
                  <span class="type-dot ${typeDotClass(file)}"></span>
                  <span class="name">${name}</span>
                  <span class="folder">${segments.join('/')}</span>
                </li>
              `
            })}
          </ul>
        `}
      </div>
    `
  }

  connectedCallback() {
    super.connectedCallback()
    this.addEventListener('click', this._close)
  }

  disconnectedCallback() {
    super.disconnectedCallback()
    this.removeEventListener('click', this._close)
  }
}
