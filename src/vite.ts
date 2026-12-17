import { resolve } from 'node:path';

export interface ViteOpenInEditorOptions {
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
     * Root directory sent as `project_root`.
     * Defaults to `process.cwd()`.
     */
    projectRoot?: string;

    /**
     * Timeout in milliseconds before falling back to Vite's built-in handler.
     * Defaults to `500`.
     */
    timeoutMs?: number;

    /**
     * Extra query parameters appended to the open-in-editor server URL (e.g. `{ profile: 'aurea-web' }`).
     */
    params?: Record<string, string>;
}

export function customOpenInEditorVitePlugin(options: ViteOpenInEditorOptions = {}) {
    return {
        name: 'vue-devtools-custom-open-in-editor',
        configureServer(server: {
            middlewares: {
                stack: Array<{
                    route: string;
                    handle: (req: any, res: any, next: () => void) => Promise<void> | void;
                }>;
            };
        }) {
            server.middlewares.stack.unshift({
                route: '/__open-in-editor',
                handle: async (req, res, next) => {
                    const baseUrl =
                        options.openInEditorUrl || process.env.OPEN_IN_EDITOR_URL || 'http://host.docker.internal:3333';

                    try {
                        const url = new URL(req.url || '/', 'http://localhost');
                        const target = new URL(baseUrl);

                        for (const [key, value] of url.searchParams.entries()) {
                            target.searchParams.set(key, value);
                        }

                        if (options.params) {
                            for (const [key, value] of Object.entries(options.params)) {
                                target.searchParams.set(key, value);
                            }
                        }

                        target.searchParams.set('project_root', options.projectRoot || process.cwd());
                        target.searchParams.set('editor', options.editor || process.env.LAUNCH_EDITOR || 'code');

                        if (!target.searchParams.has('dry_run')) {
                            target.searchParams.set('dry_run', '0');
                        }

                        const response = await fetch(target.toString(), {
                            signal: AbortSignal.timeout(options.timeoutMs ?? 500),
                        });

                        if (!response.ok) {
                            next();
                            return;
                        }

                        res.statusCode = response.status;
                        res.end(await response.text());
                    } catch {
                        next();
                    }
                },
            });
        },
    };
}

export default customOpenInEditorVitePlugin;
