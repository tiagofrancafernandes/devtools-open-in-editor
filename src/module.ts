import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

export interface ModuleOptions {
    /**
     * Custom open-in-editor HTTP server URL.
     * Defaults to `process.env.OPEN_IN_EDITOR_URL || 'http://host.docker.internal:3333'`.
     */
    openInEditorUrl?: string;

    /**
     * Editor binary/identifier passed to the external server.
     * Defaults to `process.env.LAUNCH_EDITOR || 'code'`.
     */
    editor?: string;

    /**
     * Root directory used to resolve relative paths from DevTools/Vue Tracer.
     * Defaults to `nuxt.options.workspaceDir`.
     */
    projectRoot?: string;

    /**
     * Timeout in milliseconds before falling back to local `launch-editor`.
     * Defaults to `500`.
     */
    timeoutMs?: number;

    /**
     * Extra query parameters appended to the open-in-editor server URL (e.g. `{ profile: 'aurea-web' }`).
     */
    params?: Record<string, string>;
}

interface DevToolsContext {
    rpc?: {
        functions?: {
            openInEditor?: (token: string, input: string) => Promise<boolean>;
        };
    };
    openInEditorHooks?: Array<(filepath: string) => boolean | void | Promise<boolean | void>>;
}

interface NuxtLike {
    options: {
        dev: boolean;
        workspaceDir: string;
        devtoolsOpenInEditor?: ModuleOptions;
    };
    devtools?: DevToolsContext;
    hook: (name: string, fn: () => void) => void;
}

const ABSOLUTE_PATH_RE = /^[a-z]:|^\//i;
const LINE_COL_SUFFIX_RE = /:\d+(?::\d+)?$/;

export default function customOpenInEditorPathModule(options: ModuleOptions = {}, nuxt: NuxtLike) {
    if (!nuxt.options.dev) {
        return;
    }

    const resolvedOptions: ModuleOptions = {
        ...nuxt.options.devtoolsOpenInEditor,
        ...options,
        params: {
            ...nuxt.options.devtoolsOpenInEditor?.params,
            ...options.params,
        },
    };

    nuxt.hook('devtools:initialized', () => {
        const rpcFunctions = nuxt.devtools?.rpc?.functions;
        const projectRoot = resolvedOptions.projectRoot || nuxt.options.workspaceDir;

        if (!rpcFunctions?.openInEditor) {
            return;
        }

        const originalOpenInEditor = rpcFunctions.openInEditor;

        rpcFunctions.openInEditor = async (token: string, input: string) => {
            if (input && !ABSOLUTE_PATH_RE.test(input)) {
                const cleanRelative = input.replace(LINE_COL_SUFFIX_RE, '');
                const candidate = resolve(projectRoot, cleanRelative);

                if (existsSync(candidate)) {
                    input = resolve(projectRoot, input);
                }
            }

            return originalOpenInEditor(token, input);
        };

        const openInEditorHooks = nuxt.devtools?.openInEditorHooks;

        if (Array.isArray(openInEditorHooks)) {
            openInEditorHooks.unshift(async (filePath: string) => {
                const baseUrl =
                    resolvedOptions.openInEditorUrl ||
                    process.env.OPEN_IN_EDITOR_URL ||
                    'http://host.docker.internal:3333';

                try {
                    const target = new URL(baseUrl);

                    if (resolvedOptions.params) {
                        for (const [key, value] of Object.entries(resolvedOptions.params)) {
                            target.searchParams.set(key, value);
                        }
                    }

                    target.searchParams.set('file', filePath);
                    target.searchParams.set('project_root', projectRoot);
                    target.searchParams.set('editor', resolvedOptions.editor || process.env.LAUNCH_EDITOR || 'code');

                    if (!target.searchParams.has('dry_run')) {
                        target.searchParams.set('dry_run', '0');
                    }

                    const response = await fetch(target.toString(), {
                        signal: AbortSignal.timeout(resolvedOptions.timeoutMs ?? 500),
                    });

                    return response.ok;
                } catch {
                    return false;
                }
            });
        }
    });
}
