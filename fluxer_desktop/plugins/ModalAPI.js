(() => {
    "use strict";

    if (window.__MODAL_API__) return;
    window.__MODAL_API__ = true;

    const APP_MOUNT_SELECTOR = '[data-flx="app.guilds-layout.guild-list.guild-list-content"]';

    const NATIVE_SPEC = {
        React: {
            path: "npm/react/index.js",
            required: true
        },
        Modal: {
            path: "fluxer_app/src/features/app/components/dialogs/Modal.tsx",
            required: true,
            exports: {
                Root: "bL",
                Header: "Y9",
                Content: "UC",
                Body: "s7",
                Description: "VY",
                Footer: "wi"
            }
        },
        ModalCommands: {
            path: "fluxer_app/src/features/ui/commands/ModalCommands.ts",
            required: true
        },
        Button: {
            path: "fluxer_app/src/features/ui/button/Button.tsx",
            required: true,
            exports: {
                Button: "$"
            }
        },
        FormInput: {
            path: "fluxer_app/src/features/ui/components/form/FormInput.tsx",
            exports: {
                Input: "p",
                TextArea: "T"
            }
        },
        Checkbox: {
            path: "fluxer_app/src/features/ui/checkbox/Checkbox.tsx",
            exports: {
                Checkbox: "S"
            }
        },
        RadioGroup: {
            path: "fluxer_app/src/features/ui/radio_group/RadioGroup.tsx",
            exports: {
                RadioGroup: "z"
            }
        },
        Combobox: {
            path: "fluxer_app/src/features/ui/components/form/FormCombobox.tsx",
            exports: {
                Combobox: "G"
            }
        },
        FormSwitch: {
            path: "fluxer_app/src/features/ui/components/form/FormSwitch.tsx",
            exports: {
                Switch: "d"
            }
        },
        SettingsSection: {
            path: "fluxer_app/src/features/app/components/dialogs/shared/SettingsSection.tsx",
            exports: {
                Section: "X"
            }
        },
        SettingsTabLayout: {
            path: "fluxer_app/src/features/app/components/dialogs/shared/SettingsTabLayout.tsx",
            exports: {
                Subsection: "O9"
            }
        },
        Divider: {
            path: "fluxer_app/src/features/channel/components/ChannelDivider.tsx",
            exports: {
                Divider: "c"
            }
        },
        DateTimePicker: {
            path: "fluxer_app/src/features/ui/components/form/DateTimePickerField.tsx",
            exports: {
                Field: "y"
            }
        }
    };

    const COMPONENT_MODULES = {
        heading: "SettingsTabLayout",
        subsection: "SettingsTabLayout",
        section: "SettingsSection",
        divider: "Divider",
        input: "FormInput",
        textarea: "FormInput",
        checkbox: "Checkbox",
        switch: "FormSwitch",
        radio: "RadioGroup",
        dropdown: "Combobox",
        datetime: "DateTimePicker"
    };

    const CORE_MODULES = ["React", "Modal", "ModalCommands", "Button"];
    const SUPPORTED_TYPES = new Set(["modal", "confirm"]);
    const PLANNED_TYPES = new Set(["popover", "menu", "panel"]);

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const isFn = v => typeof v === "function";
    const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

    function isRspackRequire(value) {
        return isFn(value) && isFn(value.e);
    }

    async function captureRspackRequire(timeout = 30000) {
        if (isRspackRequire(window.__aviaRspackRequire)) {
            return window.__aviaRspackRequire;
        }

        window.__aviaRspackRequire = null;

        const start = Date.now();
        const expired = () => Date.now() - start > timeout;

        while (!Array.isArray(window.rspackChunkfluxer_app)) {
            if (expired()) throw new Error('[AviaUI] Rspack chunk global "rspackChunkfluxer_app" not found.');
            await sleep(100);
        }

        let captured;

        window.rspackChunkfluxer_app.push([
            [`avia_probe_${Date.now()}`],
            {},
            require => {
                captured = require;
            }
        ]);

        while (!isRspackRequire(captured)) {
            if (expired()) {
                const keys = isFn(captured) ? Object.keys(captured).join(", ") : "none";
                throw new Error(`[AviaUI] Could not capture a valid Rspack require function. Captured properties: ${keys}`);
            }
            await sleep(50);
        }

        window.__aviaRspackRequire = captured;
        return captured;
    }

    function waitForAppMount(timeout = 60000) {
        if (document.querySelector(APP_MOUNT_SELECTOR)) return Promise.resolve();

        return new Promise((resolve, reject) => {
            const observer = new MutationObserver(() => {
                if (!document.querySelector(APP_MOUNT_SELECTOR)) return;

                clearTimeout(timer);
                observer.disconnect();
                resolve();
            });

            const timer = setTimeout(() => {
                observer.disconnect();
                reject(new Error("[AviaUI] Timed out waiting for the Fluxer app to mount."));
            }, timeout);

            observer.observe(document.documentElement, {
                childList: true,
                subtree: true
            });

            if (document.querySelector(APP_MOUNT_SELECTOR)) {
                clearTimeout(timer);
                observer.disconnect();
                resolve();
            }
        });
    }

    let moduleMapPromise = null;
    const moduleCache = new Map();
    const nativeLoadPromises = new Map();

    function loadModuleMap() {
        if (!moduleMapPromise) {
            moduleMapPromise = fetch("/module-map.json")
                .then(r => {
                    if (!r.ok) throw new Error(`[AviaUI] /module-map.json returned ${r.status}.`);
                    return r.json();
                })
                .catch(error => {
                    moduleMapPromise = null;
                    throw error;
                });
        }
        return moduleMapPromise;
    }

    function loadNativeAsset(file) {
        if (nativeLoadPromises.has(`asset:${file}`)) return nativeLoadPromises.get(`asset:${file}`);

        const promise = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            const assetPath = String(file);

            script.async = true;
            script.src = assetPath.startsWith("/") ? assetPath : `/${assetPath}`;
            script.onload = () => resolve();
            script.onerror = () => {
                script.remove();
                reject(new Error(`[AviaUI] Failed to load native asset: ${assetPath}`));
            };

            document.head.appendChild(script);
        });

        nativeLoadPromises.set(`asset:${file}`, promise);
        promise.catch(() => nativeLoadPromises.delete(`asset:${file}`));
        return promise;
    }

    async function loadModuleChunks(req, entry) {
        const files = Array.isArray(entry.files)
            ? entry.files.map(file => typeof file === "string" ? file : file && (file.file || file.path || file.name)).filter(file => typeof file === "string" && /\.js(?:$|\?)/i.test(file))
            : [];

        if (files.length) {
            await Promise.all(files.map(loadNativeAsset));
            return;
        }

        for (const chunkId of entry.chunkIds || []) {
            await req.e(chunkId);
        }
    }

    function resolveModule(req, path) {
        if (!isRspackRequire(req)) {
            throw new Error(`[AviaUI] Invalid Rspack require function while resolving "${path}".`);
        }

        if (moduleCache.has(path)) return moduleCache.get(path);

        const promise = (async () => {
            const map = await loadModuleMap();
            const entry = map.modules && map.modules[path];

            if (!entry || entry.id == null) throw new Error(`[AviaUI] Module not found in module map: ${path}`);

            await loadModuleChunks(req, entry);

            return req(entry.id);
        })();

        moduleCache.set(path, promise);
        promise.catch(() => moduleCache.delete(path));
        return promise;
    }

    let N = {};
    let React = null;
    let h = null;
    let ErrorBoundary = null;
    let ModalRoot = null;
    let readyPromise = null;
    let appMounted = false;

    async function loadNativeModule(key, req) {
        if (N[key]) return N[key];
        if (nativeLoadPromises.has(key)) return nativeLoadPromises.get(key);

        const spec = NATIVE_SPEC[key];

        if (!spec) throw new Error(`[AviaUI] Unknown native module "${key}".`);

        const promise = (async () => {
            const mod = await resolveModule(req, spec.path);
            let result = mod;

            if (spec.exports) {
                result = {};

                for (const [name, exportKey] of Object.entries(spec.exports)) {
                    if (mod == null || mod[exportKey] == null) {
                        throw new Error(`[AviaUI] Native export unavailable: ${key}.${name} (export "${exportKey}").`);
                    }

                    result[name] = mod[exportKey];
                }
            }

            N[key] = result;
            return result;
        })();

        nativeLoadPromises.set(key, promise);

        promise.catch(() => {
            nativeLoadPromises.delete(key);
        });

        return promise;
    }

    function getRequiredModules(req) {
        return Promise.all(CORE_MODULES.map(key => loadNativeModule(key, req)));
    }

    function getRequiredComponentModules(content) {
        const modules = new Set();

        walk(content, node => {
            if (!node || typeof node.type !== "string") return;

            const moduleName = COMPONENT_MODULES[node.type];
            if (moduleName) modules.add(moduleName);
        });

        return [...modules];
    }

    async function loadContentModules(content) {
        const req = await captureRspackRequire();
        const modules = getRequiredComponentModules(content);

        const results = await Promise.allSettled(
            modules.map(key => loadNativeModule(key, req))
        );

        const failed = [];

        results.forEach((result, index) => {
            if (result.status === "rejected") {
                failed.push(`${modules[index]} (${result.reason && result.reason.message})`);
            }
        });

        if (failed.length) {
            console.warn(`[AviaUI] Some requested components could not be loaded: ${failed.join(", ")}`);
        }
    }

    function ready() {
        if (readyPromise) return readyPromise;

        readyPromise = (async () => {
            const req = await captureRspackRequire();

            if (!appMounted) {
                await waitForAppMount();
                appMounted = true;
            }

            await getRequiredModules(req);

            React = N.React;
            h = React.createElement;

            buildReactParts();

            return api;
        })();

        readyPromise.catch(error => {
            console.error(error);
            readyPromise = null;
        });

        return readyPromise;
    }

    function createStore(initial) {
        let state = initial;
        const listeners = new Set();

        return {
            get: () => state,
            set(patch) {
                const next = isFn(patch) ? patch(state) : patch;
                state = {
                    ...state,
                    ...next
                };
                listeners.forEach(listener => listener());
            },
            subscribe(listener) {
                listeners.add(listener);
                return () => listeners.delete(listener);
            }
        };
    }

    function useStore(store) {
        if (isFn(React.useSyncExternalStore)) {
            return React.useSyncExternalStore(store.subscribe, store.get);
        }

        const [, force] = React.useReducer(x => x + 1, 0);
        React.useEffect(() => store.subscribe(force), [store]);
        return store.get();
    }

    const registry = new Map();

    function define(definition, builtin) {
        if (!definition || typeof definition.type !== "string" || !definition.type) {
            throw new TypeError('[AviaUI] registerComponent requires a non-empty "type" string.');
        }

        if (!isFn(definition.render)) {
            throw new TypeError(`[AviaUI] registerComponent("${definition.type}") requires a render(node, ctx) function.`);
        }

        const existing = registry.get(definition.type);

        if (existing && existing.builtin && !definition.override) {
            throw new Error(`[AviaUI] "${definition.type}" is a built-in component. Pass override: true to replace it.`);
        }

        registry.set(definition.type, {
            type: definition.type,
            input: !!definition.input,
            defaultValue: definition.defaultValue,
            render: definition.render,
            builtin: !!builtin
        });
    }

    function walk(nodes, visit) {
        (nodes || []).forEach(node => {
            if (!node || typeof node !== "object") return;
            visit(node);
            if (Array.isArray(node.children)) walk(node.children, visit);
        });
    }

    function collectValues(content, previous = {}) {
        const values = {};

        walk(content, node => {
            const entry = registry.get(node.type);
            if (!entry || !entry.input || node.id == null) return;

            if (hasOwn(previous, node.id)) values[node.id] = previous[node.id];
            else if (node.value !== undefined) values[node.id] = node.value;
            else values[node.id] = isFn(entry.defaultValue) ? entry.defaultValue(node) : entry.defaultValue;
        });

        return values;
    }

    function matchWhen(when, ctx) {
        if (when === undefined || when === null) return true;
        if (typeof when === "boolean") return when;
        if (isFn(when)) return !!when(ctx);

        if (typeof when === "object") {
            return Object.entries(when).every(([key, expected]) =>
                isFn(expected) ? !!expected(ctx.values[key], ctx) : ctx.values[key] === expected
            );
        }

        return true;
    }

    function validateValue(inst, node, value, values) {
        const label = node.label || node.id;
        const empty = value === undefined || value === null || value === "" || value === false;

        if (node.required && empty) return node.requiredMessage || `${label} is required.`;

        if (typeof value === "string" && value !== "") {
            if (node.minLength != null && value.length < node.minLength) {
                return `${label} must be at least ${node.minLength} characters.`;
            }
            if (node.maxLength != null && value.length > node.maxLength) {
                return `${label} must be at most ${node.maxLength} characters.`;
            }
        }

        if (isFn(node.validate)) {
            const result = inst.safeCall("validate", node.validate, value, values);
            if (result === true || result === undefined || result === null) return null;
            return typeof result === "string" ? result : "Invalid value.";
        }

        return null;
    }

    const instances = new Map();
    const openStack = [];
    let idSeq = 0;

    function closeTopNativeModal() {
        N.ModalCommands.pop();
    }

    function flushPendingCloses() {
        const top = openStack[openStack.length - 1];
        if (top && top.pendingClose) closeTopNativeModal();
    }

    function createInstance(rawConfig) {
        const id = rawConfig.id != null ? String(rawConfig.id) : `avia-ui-${++idSeq}`;
        const config = {
            ...rawConfig,
            id,
            type: rawConfig.type || "modal"
        };

        const inst = {
            id,
            isOpen: false,
            opening: false,
            cancelOpen: false,
            pendingClose: false,
            closeFired: false,
            settled: false,
            settle: null,
            store: createStore({
                config,
                values: collectValues(config.content),
                errors: {},
                hidden: {},
                disabled: {},
                busy: {},
                closing: false
            })
        };

        inst.ctx = () => ({
            values: inst.store.get().values,
            ui: inst.ui
        });

        inst.safeCall = (label, fn, ...args) => {
            try {
                return fn(...args);
            } catch (error) {
                console.error(`[AviaUI] [${id}] ${label} threw:`, error);
                return undefined;
            }
        };

        inst.isVisible = (node, ctx) => {
            const {
                hidden
            } = inst.store.get();
            if (node.id != null && hasOwn(hidden, node.id)) return !hidden[node.id];

            try {
                if (isFn(node.hidden) ? node.hidden(ctx) : node.hidden) return false;
                return matchWhen(node.when, ctx);
            } catch (error) {
                console.error(`[AviaUI] [${id}] visibility condition threw:`, error);
                return false;
            }
        };

        inst.isDisabled = (node, ctx) => {
            const {
                disabled
            } = inst.store.get();
            if (node.id != null && hasOwn(disabled, node.id)) return !!disabled[node.id];

            try {
                return !!(isFn(node.disabled) ? node.disabled(ctx) : node.disabled);
            } catch (error) {
                console.error(`[AviaUI] [${id}] disabled condition threw:`, error);
                return false;
            }
        };

        inst.validateAll = () => {
            const state = inst.store.get();
            const ctx = inst.ctx();
            const errors = {};

            const visit = nodes =>
                (nodes || []).forEach(node => {
                    if (!node || typeof node !== "object" || !inst.isVisible(node, ctx)) return;

                    const entry = registry.get(node.type);

                    if (entry && entry.input && node.id != null && !inst.isDisabled(node, ctx)) {
                        const error = validateValue(inst, node, state.values[node.id], state.values);
                        if (error) errors[node.id] = error;
                    }

                    if (Array.isArray(node.children)) visit(node.children);
                });

            visit(state.config.content);
            inst.store.set({
                errors
            });
            return Object.keys(errors).length === 0;
        };

        inst.writeValue = (node, value, fromUser) => {
            const state = inst.store.get();
            const values = {
                ...state.values,
                [node.id]: value
            };
            const errors = {
                ...state.errors
            };

            if (hasOwn(errors, node.id)) {
                const error = validateValue(inst, node, value, values);
                if (error) errors[node.id] = error;
                else delete errors[node.id];
            }

            inst.store.set({
                values,
                errors
            });

            if (fromUser && isFn(node.onChange)) {
                inst.safeCall("onChange", node.onChange, value, {
                    ...values
                }, inst.ui, node);
            }
        };

        inst.setBusy = (key, value) => {
            const busy = {
                ...inst.store.get().busy
            };
            if (value) busy[key] = true;
            else delete busy[key];
            inst.store.set({
                busy
            });
        };

        inst.runAction = async (key, node, fn, options = {}) => {
            if (inst.store.get().busy[key]) return;
            if (options.submit && !inst.validateAll()) return;

            const values = {
                ...inst.store.get().values
            };
            const {
                config: cfg
            } = inst.store.get();
            let result;
            let wentBusy = false;

            try {
                if (options.submit && isFn(cfg.onSubmit)) {
                    const submitResult = cfg.onSubmit(values, inst.ui);
                    if (submitResult && isFn(submitResult.then)) {
                        inst.setBusy(key, (wentBusy = true));
                        if ((await submitResult) === false) return;
                    } else if (submitResult === false) {
                        return;
                    }
                }

                result = isFn(fn) ? fn(values, inst.ui, node) : undefined;

                if (result && isFn(result.then)) {
                    if (!wentBusy) inst.setBusy(key, (wentBusy = true));
                    result = await result;
                }
            } catch (error) {
                console.error(`[AviaUI] [${id}] action threw:`, error);
                return;
            } finally {
                if (wentBusy) inst.setBusy(key, false);
            }

            if (options.close && result !== false) inst.close();
        };

        inst.open = () => {
            if (inst.isOpen || inst.opening) return;

            inst.opening = true;
            inst.cancelOpen = false;
            instances.set(id, inst);

            ready()
                .then(() => loadContentModules(inst.store.get().config.content))
                .then(() => {
                    inst.opening = false;

                    if (inst.cancelOpen) {
                        inst.cancelOpen = false;
                        if (instances.get(id) === inst) instances.delete(id);
                        return;
                    }

                    inst.isOpen = true;
                    inst.pendingClose = false;
                    inst.closeFired = false;
                    inst.store.set({
                        closing: false
                    });
                    openStack.push(inst);
                    N.ModalCommands.push(N.ModalCommands.modal(() => h(ModalRoot, {
                        inst
                    })));
                })
                .catch(error => {
                    inst.opening = false;
                    if (instances.get(id) === inst) instances.delete(id);
                    console.error(`[AviaUI] Could not open "${id}":`, error);
                });
        };

        inst.close = () => {
            if (inst.opening) {
                inst.cancelOpen = true;
                return;
            }

            if (!inst.isOpen || inst.pendingClose) return;

            inst.pendingClose = true;

            if (openStack[openStack.length - 1] === inst) closeTopNativeModal();
            else inst.store.set({
                closing: true
            });
        };

        inst.mounted = () => {
            const {
                config: cfg
            } = inst.store.get();
            if (isFn(cfg.onOpen)) inst.safeCall("onOpen", cfg.onOpen, inst.ui);
            return () => inst.unmounted();
        };

        inst.unmounted = () => {
            const index = openStack.indexOf(inst);
            if (index !== -1) openStack.splice(index, 1);

            inst.isOpen = false;
            inst.pendingClose = false;
            if (instances.get(id) === inst) instances.delete(id);

            if (!inst.closeFired) {
                inst.closeFired = true;
                const {
                    config: cfg,
                    values
                } = inst.store.get();
                if (inst.settle && !inst.settled) {
                    inst.settled = true;
                    inst.settle(false);
                }
                if (isFn(cfg.onClose)) inst.safeCall("onClose", cfg.onClose, {
                    ...values
                }, inst.ui);
            }

            flushPendingCloses();
        };

        inst.update = (patch = {}) => {
            if (!patch || typeof patch !== "object") return;

            const state = inst.store.get();
            const {
                values: valuePatch,
                id: _ignoredId,
                type: _ignoredType,
                ...configPatch
            } = patch;
            const nextConfig = {
                ...state.config,
                ...configPatch
            };
            let values = state.values;

            if (hasOwn(configPatch, "content")) values = collectValues(nextConfig.content, state.values);
            if (valuePatch && typeof valuePatch === "object") values = {
                ...values,
                ...valuePatch
            };

            inst.store.set({
                config: nextConfig,
                values
            });

            if (hasOwn(configPatch, "content")) {
                loadContentModules(nextConfig.content)
                    .then(() => inst.store.set({}))
                    .catch(error => console.error(`[AviaUI] [${id}] Could not load updated content:`, error));
            }
        };

        const findNode = nodeId => {
            let found = null;
            walk(inst.store.get().config.content, node => {
                if (!found && node.id === nodeId) found = node;
            });
            return found;
        };

        const ui = {
            id,
            get isOpen() {
                return inst.isOpen;
            },
            open: () => {
                inst.open();
                return ui;
            },
            close: () => inst.close(),
            update: patch => inst.update(patch),
            getValue: key => inst.store.get().values[key],
            getValues: () => ({
                ...inst.store.get().values
            }),
            setValue: (key, value) => inst.writeValue(findNode(key) || {
                id: key
            }, value, false),
            setDisabled: (key, disabled) =>
                inst.store.set(state => ({
                    disabled: {
                        ...state.disabled,
                        [key]: !!disabled
                    }
                })),
            setVisible: (key, visible) => inst.store.set(state => ({
                hidden: {
                    ...state.hidden,
                    [key]: !visible
                }
            })),
            setContent: content => inst.update({
                content
            }),
            setTitle: title => inst.update({
                title
            }),
            setDescription: description => inst.update({
                description
            }),
            setError: (key, message) =>
                inst.store.set(state => {
                    const errors = {
                        ...state.errors
                    };
                    if (message) errors[key] = String(message);
                    else delete errors[key];
                    return {
                        errors
                    };
                }),
            validate: () => inst.validateAll(),
            reset: () => inst.store.set(state => ({
                values: collectValues(state.config.content),
                errors: {}
            }))
        };

        if (config.type === "confirm") {
            ui.result = new Promise(resolve => {
                inst.settle = resolve;
            });
        }

        inst.ui = Object.freeze(ui);
        return inst;
    }

    function viewConfig(cfg, inst) {
        if (cfg.type !== "confirm") return cfg;

        return {
            ...cfg,
            size: cfg.size || "small",
            buttons: [{
                    label: cfg.cancelLabel || "Cancel",
                    variant: "secondary",
                    onClick: (values, ui) => {
                        if (!inst.settled) {
                            inst.settled = true;
                            inst.settle(false);
                        }
                        if (isFn(cfg.onCancel)) inst.safeCall("onCancel", cfg.onCancel, values, ui);
                        ui.close();
                    }
                },
                {
                    label: cfg.confirmLabel || "Confirm",
                    variant: cfg.danger ? "danger" : "primary",
                    submit: true,
                    onClick: async (values, ui) => {
                        if (isFn(cfg.onConfirm) && (await cfg.onConfirm(values, ui)) === false) return false;
                        if (!inst.settled) {
                            inst.settled = true;
                            inst.settle(true);
                        }
                        ui.close();
                    }
                }
            ]
        };
    }

    const warned = new Set();

    function warnOnce(key, message) {
        if (warned.has(key)) return;
        warned.add(key);
        console.warn(message);
    }

    function renderNodes(nodes, inst, path) {
        return (nodes || [])
            .map((node, index) => renderNode(node, inst, `${path}.${node && node.id != null ? node.id : index}`))
            .filter(element => element != null);
    }

    function renderNode(node, inst, key) {
        if (node === null || node === undefined || node === false) return null;
        if (typeof node === "string" || typeof node === "number") return h(React.Fragment, {
            key
        }, node);

        const ctx = inst.ctx();
        if (!inst.isVisible(node, ctx)) return null;

        const entry = registry.get(node.type);

        if (!entry) {
            warnOnce(`unknown:${inst.id}:${node.type}`, `[AviaUI] [${inst.id}] Unknown component type "${node.type}".`);
            return null;
        }

        const state = inst.store.get();

        const rctx = {
            React,
            h,
            native: N,
            ui: inst.ui,
            key,
            values: state.values,
            value: node.id != null ? state.values[node.id] : undefined,
            error: node.id != null ? state.errors[node.id] : undefined,
            disabled: inst.isDisabled(node, ctx),
            busy: !!state.busy[key],
            setValue: value => {
                if (node.id == null) {
                    console.warn(`[AviaUI] [${inst.id}] "${node.type}" has no id, so its value cannot be stored.`);
                    return;
                }
                inst.writeValue(node, value, true);
            },
            runAction: (fn, options) => inst.runAction(key, node, fn, options),
            renderChildren: (children, path = key) => renderNodes(children, inst, path),
            resolve: value => (isFn(value) ? inst.safeCall("dynamic property", value, ctx) : value),
            call: (label, fn, ...args) => inst.safeCall(label, fn, ...args)
        };

        let element;

        try {
            element = entry.render(node, rctx);
        } catch (error) {
            console.error(`[AviaUI] [${inst.id}] "${node.type}" failed to render:`, error);
            element = null;
        }

        return element == null ? null : h(React.Fragment, {
            key
        }, element);
    }

    function buildReactParts() {
        ErrorBoundary = class AviaUIErrorBoundary extends React.Component {
            constructor(props) {
                super(props);
                this.state = {
                    error: null
                };
            }

            static getDerivedStateFromError(error) {
                return {
                    error
                };
            }

            componentDidCatch(error) {
                console.error(`[AviaUI] [${this.props.inst.id}] interface crashed:`, error);
            }

            render() {
                if (this.state.error) {
                    return h(N.Modal.Description, null, `This interface failed to render: ${this.state.error.message}`);
                }
                return this.props.children;
            }
        };

        ModalRoot = function AviaUIModal({
            inst
        }) {
            const state = useStore(inst.store);

            React.useEffect(() => inst.mounted(), [inst]);

            if (state.closing) return null;

            const cfg = viewConfig(state.config, inst);
            const ctx = inst.ctx();
            const resolve = value => (isFn(value) ? inst.safeCall("dynamic property", value, ctx) : value);
            const M = N.Modal;

            const title = resolve(cfg.title);
            const description = resolve(cfg.description);
            const body = renderNodes(cfg.content, inst, "content");
            const buttons = renderNodes(
                (cfg.buttons || []).map(button => ({
                    variant: "primary",
                    ...button,
                    type: "button"
                })),
                inst,
                "footer"
            );

            return h(
                M.Root, {
                    size: cfg.size || "medium",
                    centered: cfg.centered !== false,
                    "data-flx": `avia.ui.${inst.id}`
                },
                h(M.Header, {
                    title: title == null ? "" : title
                }),
                h(
                    M.Content,
                    null,
                    h(
                        M.Body,
                        null,
                        description ? h(M.Description, null, description) : null,
                        h(ErrorBoundary, {
                            inst
                        }, ...body)
                    )
                ),
                buttons.length ? h(M.Footer, null, ...buttons) : null
            );
        };
    }

    function missing(node) {
        warnOnce(`missing:${node.type}`, `[AviaUI] "${node.type}" is unavailable in this Fluxer build.`);
        return null;
    }

    function field(ctx, node, element, nativeDescription, nativeError) {
        const Description = ctx.native.Modal.Description;
        const extras = [];

        if (!nativeDescription && node.description) extras.push(ctx.h(Description, null, ctx.resolve(node.description)));
        if (ctx.error && !nativeError) extras.push(ctx.h(Description, null, ctx.error));

        if (!extras.length) return element;

        return ctx.h(ctx.React.Fragment, null, element, ...extras);
    }

    const eventValue = v => (v && typeof v === "object" && v.target ? v.target.value : v);
    const eventChecked = (v, current) => {
        if (typeof v === "boolean") return v;
        if (v && typeof v === "object" && v.target) return !!v.target.checked;
        return !current;
    };

    function textComponent(type) {
        define({
                type,
                render(node, ctx) {
                    const content = ctx.resolve(node.content != null ? node.content : node.label);
                    return ctx.h(ctx.native.Modal.Description, null, content);
                }
            },
            true
        );
    }

    textComponent("text");
    textComponent("description");

    for (const type of ["group", "column"]) {
        define({
                type,
                render(node, ctx) {
                    return ctx.h(ctx.React.Fragment, null, ...ctx.renderChildren(node.children));
                }
            },
            true
        );
    }

    define({
            type: "heading",
            render(node, ctx) {
                const title = ctx.resolve(node.content != null ? node.content : node.label);
                const Subsection = ctx.native.SettingsTabLayout && ctx.native.SettingsTabLayout.Subsection;
                if (!Subsection) return ctx.h(ctx.native.Modal.Description, null, title);
                return ctx.h(Subsection, {
                    title,
                    description: ctx.resolve(node.description)
                });
            }
        },
        true
    );

    define({
            type: "subsection",
            render(node, ctx) {
                const Subsection = ctx.native.SettingsTabLayout && ctx.native.SettingsTabLayout.Subsection;
                if (!Subsection) return missing(node);
                return ctx.h(
                    Subsection, {
                        title: ctx.resolve(node.title),
                        description: ctx.resolve(node.description)
                    },
                    ...ctx.renderChildren(node.children)
                );
            }
        },
        true
    );

    define({
            type: "section",
            render(node, ctx) {
                const Section = ctx.native.SettingsSection && ctx.native.SettingsSection.Section;
                if (!Section) return missing(node);

                const props = {
                    title: ctx.resolve(node.title),
                    description: ctx.resolve(node.description),
                    linkable: false
                };

                if (node.advanced) props.isAdvanced = true;
                if (node.defaultExpanded === false) props.defaultExpanded = false;

                return ctx.h(Section, props, ...ctx.renderChildren(node.children));
            }
        },
        true
    );

    define({
            type: "divider",
            render(node, ctx) {
                const Divider = ctx.native.Divider && ctx.native.Divider.Divider;
                if (!Divider) return missing(node);
                return ctx.h(Divider, {
                    spacing: node.spacing != null ? node.spacing : 8
                });
            }
        },
        true
    );

    const BUTTON_SIZES = new Set(["small", "compact", "superCompact"]);
    const BUTTON_FLAGS = ["square", "fitContent", "fitContainer", "recording", "small", "compact", "superCompact"];

    define({
            type: "button",
            render(node, ctx) {
                const label = ctx.resolve(node.label);
                const props = {
                    variant: node.variant || "primary",
                    disabled: ctx.disabled,
                    submitting: !!(ctx.resolve(node.loading) || ctx.resolve(node.submitting) || ctx.busy),
                    type: node.htmlType || "button",
                    onClick: () => ctx.runAction(node.onClick, {
                        submit: !!node.submit,
                        close: !!node.close
                    }),
                    children: label != null ? label : ""
                };

                if (BUTTON_SIZES.has(node.size)) props[node.size] = true;

                for (const flag of BUTTON_FLAGS) {
                    if (node[flag]) props[flag] = true;
                }

                if (node.leftIcon) props.leftIcon = ctx.resolve(node.leftIcon);
                if (node.rightIcon) props.rightIcon = ctx.resolve(node.rightIcon);

                return ctx.h(ctx.native.Button.Button, props);
            }
        },
        true
    );

    function textInput(type, exportName) {
        define({
                type,
                input: true,
                defaultValue: "",
                render(node, ctx) {
                    const Component = ctx.native.FormInput && ctx.native.FormInput[exportName];
                    if (!Component) return missing(node);

                    const props = {
                        label: ctx.resolve(node.label),
                        placeholder: ctx.resolve(node.placeholder),
                        value: ctx.value == null ? "" : ctx.value,
                        disabled: ctx.disabled,
                        onChange: event => ctx.setValue(eventValue(event))
                    };

                    if (node.maxLength != null) props.maxLength = node.maxLength;
                    if (node.autoFocus) props.autoFocus = true;
                    if (node.inputType && type === "input") props.type = node.inputType;
                    if (ctx.error) props.error = ctx.error;

                    if (type === "input") {
                        if (node.leftIcon) props.leftIcon = ctx.resolve(node.leftIcon);
                        if (node.rightIcon) props.rightIcon = ctx.resolve(node.rightIcon);
                        if (node.labelRight) props.labelRight = ctx.resolve(node.labelRight);
                        if (node.readOnly) props.readOnly = true;
                        if (node.sensitive) props.sensitive = true;
                    } else {
                        if (node.showCharacterCount) props.showCharacterCount = true;
                        if (node.minRows != null) props.minRows = node.minRows;
                        if (node.maxRows != null) props.maxRows = node.maxRows;
                    }

                    return field(ctx, node, ctx.h(Component, props), false, true);
                }
            },
            true
        );
    }

    textInput("input", "Input");
    textInput("textarea", "TextArea");

    define({
            type: "checkbox",
            input: true,
            defaultValue: false,
            render(node, ctx) {
                const Component = ctx.native.Checkbox && ctx.native.Checkbox.Checkbox;
                if (!Component) return missing(node);

                const props = {
                    checked: !!ctx.value,
                    disabled: ctx.disabled,
                    onChange: v => ctx.setValue(eventChecked(v, ctx.value)),
                    children: ctx.resolve(node.label)
                };

                if (node.checkboxType) props.type = node.checkboxType;
                if (node.size) props.size = node.size;

                return field(ctx, node, ctx.h(Component, props), false);
            }
        },
        true
    );

    define({
            type: "switch",
            input: true,
            defaultValue: false,
            render(node, ctx) {
                const Component = ctx.native.FormSwitch && ctx.native.FormSwitch.Switch;
                if (!Component) return missing(node);

                return field(
                    ctx,
                    node,
                    ctx.h(Component, {
                        label: ctx.resolve(node.label),
                        description: ctx.resolve(node.description),
                        value: !!ctx.value,
                        disabled: ctx.disabled,
                        compact: !!node.compact,
                        onChange: v => ctx.setValue(eventChecked(v, ctx.value))
                    }),
                    true
                );
            }
        },
        true
    );

    define({
            type: "radio",
            input: true,
            defaultValue: null,
            render(node, ctx) {
                const Component = ctx.native.RadioGroup && ctx.native.RadioGroup.RadioGroup;
                if (!Component) return missing(node);

                const options = (ctx.resolve(node.options) || []).map(option => ({
                    name: option.name != null ? option.name : option.label,
                    value: option.value,
                    desc: option.desc != null ? option.desc : option.description,
                    disabled: ctx.disabled || !!option.disabled
                }));

                const label = ctx.resolve(node.label);

                const group = ctx.h(Component, {
                    options,
                    value: ctx.value,
                    onChange: v => ctx.setValue(eventValue(v)),
                    "aria-label": node.ariaLabel || label || node.id
                });

                const element = label ?
                    ctx.h(ctx.React.Fragment, null, ctx.h(ctx.native.Modal.Description, null, label), group) :
                    group;

                return field(ctx, node, element, false);
            }
        },
        true
    );

    define({
            type: "dropdown",
            input: true,
            defaultValue: null,
            render(node, ctx) {
                const Component = ctx.native.Combobox && ctx.native.Combobox.Combobox;
                if (!Component) return missing(node);

                const options = (ctx.resolve(node.options) || []).map(option => ({
                    ...option,
                    label: option.label != null ? option.label : option.name
                }));

                const props = {
                    label: ctx.resolve(node.label),
                    description: ctx.resolve(node.description),
                    placeholder: ctx.resolve(node.placeholder),
                    value: ctx.value,
                    options,
                    disabled: ctx.disabled,
                    isSearchable: !!(node.searchable != null ? node.searchable : node.isSearchable),
                    isClearable: !!(node.clearable != null ? node.clearable : node.isClearable),
                    onChange: v => ctx.setValue(eventValue(v))
                };

                if (node.density) props.density = node.density;

                return field(ctx, node, ctx.h(Component, props), true);
            }
        },
        true
    );

    const toDate = v => (v === null || v === undefined || v === "" ? null : v instanceof Date ? v : new Date(v));

    define({
            type: "datetime",
            input: true,
            defaultValue: null,
            render(node, ctx) {
                const Component = ctx.native.DateTimePicker && ctx.native.DateTimePicker.Field;
                if (!Component) return missing(node);

                const props = {
                    label: ctx.resolve(node.label),
                    description: ctx.resolve(node.description),
                    value: toDate(ctx.value),
                    disabled: ctx.disabled,
                    onChange: v => ctx.setValue(v)
                };

                if (node.minDate != null) props.minDate = toDate(ctx.resolve(node.minDate));
                if (node.maxDate != null) props.maxDate = toDate(ctx.resolve(node.maxDate));
                if (ctx.error) props.error = ctx.error;

                return field(ctx, node, ctx.h(Component, props), true, true);
            }
        },
        true
    );

    const api = {
        create(config) {
            if (!config || typeof config !== "object") {
                throw new TypeError("[AviaUI] create(config) expects a configuration object.");
            }

            const type = config.type || "modal";

            if (PLANNED_TYPES.has(type)) {
                throw new Error(`[AviaUI] "${type}" interfaces are planned but not implemented yet.`);
            }

            if (!SUPPORTED_TYPES.has(type)) {
                throw new Error(`[AviaUI] Unknown interface type "${type}".`);
            }

            if (config.id != null && instances.has(String(config.id))) {
                const existing = instances.get(String(config.id));
                existing.update(config);
                return existing.ui;
            }

            const inst = createInstance(config);
            if (config.autoOpen !== false) inst.open();
            return inst.ui;
        },

        get(id) {
            const inst = instances.get(String(id));
            return inst ? inst.ui : undefined;
        },

        close(id) {
            const inst = instances.get(String(id));
            if (inst) inst.close();
        },

        closeAll() {
            [...instances.values()].forEach(inst => {
                if (inst.opening) inst.close();
            });
            [...openStack].reverse().forEach(inst => inst.close());
        },

        notify(config) {
            console.warn("[AviaUI] notify() is not implemented yet.", config);
        },

        registerComponent(definition) {
            define(definition, false);
        },

        getComponents() {
            return [...registry.keys()];
        },

        ready() {
            return ready();
        }
    };

    Object.freeze(api);

    window.AviaUI = api;

    captureRspackRequire().catch(error => {
        console.error("[AviaUI] Failed to initialize Rspack access:", error);
    });
})();
