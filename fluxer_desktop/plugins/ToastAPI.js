(() => {
    "use strict";

    if (window.__TOAST_API__) return;
    window.__TOAST_API__ = true;

    const MODULE_PATH = "fluxer_app/src/features/ui/commands/ToastCommands.ts";
    const READY_TIMEOUT = 30000;
    const CHECK_INTERVAL = 50;

    let commandsPromise = null;

    function waitForAviaUI() {
        return new Promise((resolve, reject) => {
            const start = Date.now();

            const check = () => {
                const req = window.__aviaRspackRequire;

                if (typeof req === "function" && typeof req.e === "function") {
                    resolve(req);
                    return;
                }

                if (Date.now() - start >= READY_TIMEOUT) {
                    reject(new Error("[ToastAPI] Timed out waiting for AviaUI to initialize."));
                    return;
                }

                setTimeout(check, CHECK_INTERVAL);
            };

            check();
        });
    }

    async function resolveCommands() {
        if (commandsPromise) return commandsPromise;

        commandsPromise = (async () => {
            const req = await waitForAviaUI();

            const response = await fetch("/module-map.json");

            if (!response.ok) {
                throw new Error("[ToastAPI] Failed to load module map.");
            }

            const map = await response.json();
            const entry = map.modules?.[MODULE_PATH];

            if (!entry) {
                throw new Error(`[ToastAPI] Module not found: ${MODULE_PATH}`);
            }

            for (const chunkId of entry.chunkIds || []) {
                await req.e(chunkId);
            }

            const mod = req(entry.id);
            const exports = {};

            for (const [name, minifiedName] of Object.entries(entry.exportMap || {})) {
                exports[name] = mod[minifiedName];
            }

            for (const name of ["createToast", "destroyToast", "success", "error"]) {
                if (typeof exports[name] !== "function") {
                    throw new Error(`[ToastAPI] ToastCommands.${name} is unavailable.`);
                }
            }

            return exports;
        })().catch(error => {
            commandsPromise = null;
            throw error;
        });

        return commandsPromise;
    }

    const api = {
        async success(message) {
            const commands = await resolveCommands();
            return commands.success(String(message));
        },

        async error(message) {
            const commands = await resolveCommands();
            return commands.error(String(message));
        },

        async show(options = {}) {
            if (!options || typeof options !== "object") {
                throw new TypeError("[ToastAPI] Options must be an object.");
            }

            const type = options.type || "info";

            if (!["success", "error", "info"].includes(type)) {
                throw new TypeError(`[ToastAPI] Invalid toast type: ${type}`);
            }

            if (options.message === undefined || options.message === null) {
                throw new TypeError("[ToastAPI] A message is required.");
            }

            const commands = await resolveCommands();

            return commands.createToast({
                type,
                children: String(options.message),
                timeout: options.timeout,
                persistent: Boolean(options.persistent),
                onClick: options.onClick,
                onTimeout: options.onTimeout,
                onClose: options.onClose
            });
        },

        async dismiss(id) {
            const commands = await resolveCommands();
            commands.destroyToast(String(id));
        },

        async ready() {
            await resolveCommands();
            return api;
        }
    };

    window.AviaToast = Object.freeze(api);
})();
