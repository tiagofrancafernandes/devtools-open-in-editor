# @tf2/devtools-open-in-editor

Custom Open-in-Editor integration for **Nuxt (v3 / v4)** and **Vue + Vite** projects.

> Custom Open-in-Editor integration for Nuxt DevTools (monorepo path resolution + RPC hook) and Vue + Vite (HTTP proxy middleware).

- **Nuxt (`nuxt-devtools`):** Fixes relative monorepo paths emitted by `vite-plugin-vue-tracer` (resolving against `workspaceDir` instead of `process.cwd()`) and hooks into `devtools:initialized` (`rpc.functions.openInEditor` + `openInEditorHooks`) to forward requests to an external `open-in-editor-server` with automatic fallback to local `launch-editor`.
- **Vue + Vite (Standalone):** Intercepts `/__open-in-editor` HTTP requests in Vite's dev server middleware stack and forwards them to an external `open-in-editor-server` with automatic fallback to Vite's built-in handler.

---

## Package Structure

```text
devtools-open-in-editor/
├── package.json
├── README.md
└── src/
    ├── module.ts   # Nuxt 3 / Nuxt 4 module
    └── vite.ts     # Pure Vue + Vite plugin
```

---

## Extracting & Publishing to GitHub

1. **Copy this folder to a standalone repository:**
   ```bash
   cp -r custom-open-in-editor-path ~/projects/devtools-open-in-editor
   cd ~/projects/devtools-open-in-editor
   git init
   git add .
   git commit -m "feat: initial @tf2/devtools-open-in-editor plugin"
   ```

2. **Push to GitHub (`tiagofrancafernandes/devtools-open-in-editor`):**
   ```bash
   git remote add origin git@github.com:tiagofrancafernandes/devtools-open-in-editor.git
   git branch -M main
   git push -u origin main
   ```

3. **Optional — Publish to npm:**
   ```bash
   npm login
   npm publish --access public
   ```

---

## Installation

Install directly from GitHub:

```bash
pnpm add -D github:tiagofrancafernandes/devtools-open-in-editor
```

*(Or `npm install -D github:tiagofrancafernandes/devtools-open-in-editor`)*

### Updating to the Latest Commit

Since the package is installed directly from GitHub, update to the latest commit on the default branch with:

```bash
# Single project (pnpm)
pnpm update @tf2/devtools-open-in-editor

# Monorepo workspace (pnpm)
pnpm --filter <workspace-package> update @tf2/devtools-open-in-editor

# Or using npm
npm update @tf2/devtools-open-in-editor
```

> If `pnpm` serves a cached tarball of the previous commit, force re-fetching from GitHub with:
>
> ```bash
> pnpm add -D github:tiagofrancafernandes/devtools-open-in-editor --force
> ```

---

## Usage: Nuxt (v3 / v4)

Nuxt DevTools opens files over **WebSocket RPC** (`openInEditor`), not HTTP `/__open-in-editor`. Use the Nuxt module export (`@tf2/devtools-open-in-editor` or `@tf2/devtools-open-in-editor/nuxt`).

### Basic Example (`nuxt.config.ts`)

```ts
export default defineNuxtConfig({
    devtools: { enabled: true },
    modules: [
        '@tf2/devtools-open-in-editor',
    ],
});
```

### With Custom Options (`nuxt.config.ts`)

```ts
export default defineNuxtConfig({
    devtools: { enabled: true },
    modules: [
        [
            '@tf2/devtools-open-in-editor/nuxt',
            {
                openInEditorUrl: 'http://host.docker.internal:3333',
                editor: 'code',
                // projectRoot: '/custom/monorepo/root', // defaults to nuxt.options.workspaceDir
                timeoutMs: 500,
                params: {
                    profile: 'my-app',
                },
            },
        ],
    ],
});
```

Or using the top-level `devtoolsOpenInEditor` key in `nuxt.config.ts`:

```ts
export default defineNuxtConfig({
    devtools: { enabled: true },
    modules: ['@tf2/devtools-open-in-editor/nuxt'],
    devtoolsOpenInEditor: {
        openInEditorUrl: 'http://host.docker.internal:3333?profile=my-app',
        editor: 'code',
        timeoutMs: 500,
    },
});
```

---

## Usage: Pure Vue + Vite

Pure Vue + Vite (and `vite-plugin-vue-devtools`) opens files via HTTP `GET /__open-in-editor`. Use the Vite plugin export (`@tf2/devtools-open-in-editor/vite`).

### Basic Example (`vite.config.ts`)

```ts
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueDevTools from 'vite-plugin-vue-devtools';
import customOpenInEditor from '@tf2/devtools-open-in-editor/vite';

export default defineConfig({
    plugins: [
        vue(),
        vueDevTools(),
        customOpenInEditor(),
    ],
});
```

### With Custom Options (`vite.config.ts`)

```ts
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueDevTools from 'vite-plugin-vue-devtools';
import customOpenInEditor from '@tf2/devtools-open-in-editor/vite';

export default defineConfig({
    plugins: [
        vue(),
        vueDevTools(),
        customOpenInEditor({
            openInEditorUrl: process.env.OPEN_IN_EDITOR_URL || 'http://host.docker.internal:3333',
            editor: process.env.LAUNCH_EDITOR || 'code',
            projectRoot: resolve(__dirname, '../..'), // monorepo root if needed
            timeoutMs: 500,
        }),
    ],
    server: {
        fs: {
            strict: false,
        },
    },
});
```

---

## Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `LAUNCH_EDITOR` | `code` | Editor binary/identifier used by local `launch-editor` and forwarded to the external server |
| `OPEN_IN_EDITOR_URL` | `http://host.docker.internal:3333` | External `open-in-editor-server` URL (falls back to local handler if unreachable) |

---

## Troubleshooting

### `NUXT_B8015: A Nuxt module must be a function or a string to import. Received: object`

When passing options inline inside `modules` in `nuxt.config.ts`, wrap the module name and its options object in a **tuple** `[module, options]` (nested array), not as two separate items:

```ts
// Wrong
modules: ['@tf2/devtools-open-in-editor/nuxt', { editor: 'code' }]

// Correct
modules: [['@tf2/devtools-open-in-editor/nuxt', { editor: 'code' }]]
```
