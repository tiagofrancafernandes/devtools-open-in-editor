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

    nuxt.hook('devtools:initialized', () => {
        const rpcFunctions = nuxt.devtools?.rpc?.functions;
        const projectRoot = options.projectRoot || nuxt.options.workspaceDir;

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
                    options.openInEditorUrl ||
                    process.env.OPEN_IN_EDITOR_URL ||
                    'http://host.docker.internal:3333';

                try {
                    const target = new URL(baseUrl);
                    target.searchParams.set('file', filePath);
                    target.searchParams.set('project_root', projectRoot);
                    target.searchParams.set('editor', options.editor || process.env.LAUNCH_EDITOR || 'code');
                    target.searchParams.set('dry_run', '0');

                    const response = await fetch(target.toString(), {
                        signal: AbortSignal.timeout(options.timeoutMs ?? 500),
                    });

                    return response.ok;
                } catch {
                    return false;
                }
            });
        }
    });
}
