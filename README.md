# VtM Campaign Manager

A desktop application for managing **Vampire: The Masquerade V20** tabletop RPG campaigns. Built with Tauri, Lit, and TypeScript using a clean layered architecture.

---

## Features

- **VTMD format** — extended Markdown for campaign documents (PCs, NPCs, chapters, modules, campaigns)
- **Plain Markdown** — `.md` files are shown, edited, linked and searched alongside your campaign documents
- **Folder tree browser** — visualise and navigate your campaign directory structure in the sidebar; colour-coded by document type
- **Quick open** — press Ctrl+P (Cmd+P on macOS) to find any document by name or folder
- **Tab system** — open multiple documents simultaneously and switch between them; unsaved changes are tracked per tab
- **File & directory creation** — create new VTMD files (with pre-populated templates) and folders directly from the sidebar
- **Internal links** — link VTMD documents to each other with standard Markdown; clicking opens the target in a new tab
- **Interactive campaign management** — blood pool tracking, dice rolls, secret reveals
- **Offline-first** — all data stored as plain files on your machine; no server, no cloud
- **Cross-platform** — macOS, Windows, Linux via Tauri

---

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop shell | [Tauri 2.0](https://tauri.app) |
| Frontend bundler | [Vite](https://vitejs.dev) |
| Language | TypeScript |
| UI components | [Lit](https://lit.dev) |
| Markdown parser | [marked](https://marked.js.org) with custom VTMD extensions |
| Testing | [Vitest](https://vitest.dev) |

---

## Prerequisites

- [Node.js](https://nodejs.org) >= 20
- [Rust](https://www.rust-lang.org/tools/install) — install with:
  ```bash
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
  ```

### Linux system dependencies

Tauri requires the following system libraries on Linux (Debian/Ubuntu):

```bash
sudo apt-get install -y \
  libwebkit2gtk-4.1-dev \
  build-essential \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev \
  pkg-config
```

For other distributions see the [Tauri prerequisites guide](https://tauri.app/start/prerequisites/).

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Run in development mode

```bash
npm run tauri dev
```

This compiles the Rust backend and opens the native Tauri window with the Vite dev server and hot reload. The app requires Tauri to function — filesystem access, dialogs, and file watching are all native APIs.

### 3. Run tests

```bash
npm run test
```

### 4. Build for production

```bash
npm run tauri build
```

The compiled native app will be in `src-tauri/target/release/bundle/`.

---

## Project Structure

```
vtm-campaign-manager/
├── src/
│   ├── domain/                        # Business logic — no framework dependencies
│   │   ├── combat/
│   │   │   ├── models/
│   │   │   ├── usecases/
│   │   │   ├── services/
│   │   │   └── CombatBLC.ts
│   │   └── campaign/
│   │       ├── models/                # FolderNode, FileEntry, VtmdDocument, VtmdType …
│   │       ├── usecases/              # OpenVtmdFile, ListFolderTree, CreateVtmdFile, CreateDirectory …
│   │       ├── services/              # VtmdParserService, VtmdTemplateService
│   │       └── CampaignBLC.ts        # Public facade for the UI
│   ├── infrastructure/
│   │   ├── repositories/              # Tauri fs abstraction
│   │   └── tauri/                     # TauriClient — invoke wrappers
│   └── ui/
│       └── components/
│           ├── vtm-app.ts             # Root layout, tab coordination
│           ├── vtm-sidebar.ts         # Folder tree, file/dir creation
│           ├── vtm-tab-bar.ts         # Tab strip with dirty indicators
│           ├── vtm-viewer.ts          # Document renderer + editor
│           └── vtm-dice-tray.ts       # Dice pool builder
├── docs/
│   └── vtmd/                          # VTMD format specification
├── .claude/
│   └── commands/
│       ├── feature.md                 # Agent workflow for features
│       └── architecture.md            # Architecture reference
└── campaigns/                         # Your campaign data (VTMD files)
```

---

## Dependency Rules

The architecture enforces a strict inward dependency direction:

```
UI → BLC → UseCases → Services → Repositories
```

- **UI** components only import from BLC facades
- **BLC** never imports anything from UI
- **Domain layers** never import from infrastructure directly
- **Repositories** are the only layer that knows about Tauri

---

## VTMD Format

Campaign documents use the `.vtmd` extension — an extended Markdown format specific to this application. Every file must declare its type on the first line:

```
# vtmd:character
# vtmd:chapter
# vtmd:module
# vtmd:npc
# vtmd:campaign
```

See [`docs/vtmd/`](./docs/vtmd/) for the full specification.

---

## Development Workflow

This project uses an agent-assisted development workflow. See [`.claude/commands/feature.md`](./.claude/commands/feature.md) for the required process when implementing new features.

All features must:
1. Have an approved plan in `.tmp/` before implementation
2. Include tests covering the cases defined in the plan
3. Pass all existing tests before merging

---

## License

MIT
