(() => {
    "use strict";

    if (window.__UPDATE_CHECKER__) return;
    window.__UPDATE_CHECKER__ = true;

    const CURRENT_VERSION = "1.0.0";
    const UPDATE_URL = "https://api.github.com/repos/AvaLilac/fluxer/contents/AviaClientVersion.json";
    const RELEASE_URL = "https://github.com/AvaLilac/fluxer/releases/latest";
    const STORAGE_KEY = "avia_update_auto_check";

    let autoCheck = localStorage.getItem(STORAGE_KEY) !== "false";

    async function checkUpdates(manual = false) {
        try {
            const response = await fetch(UPDATE_URL);
            if (!response.ok) return;

            const result = await response.json();
            const content = atob(result.content.replace(/\s/g, ""));
            const bytes = Uint8Array.from(content, c => c.charCodeAt(0));
            const data = JSON.parse(new TextDecoder().decode(bytes));

            if (!data.version) return;

            await window.AviaUI.ready();

            if (data.version === CURRENT_VERSION) {
                if (!manual) return;

                window.AviaUI.create({
                    id: "avia_update_available",
                    type: "modal",
                    title: "AviaClient",
                    description: "Avia Client is already on the latest version",
                    size: "small",
                    content: [
                        {
                            type: "switch",
                            id: "avia_update_auto_check",
                            label: "Auto Check",
                            description: "Decide if AviaClient Checks for updates on startup.",
                            value: autoCheck,
                            onChange: value => {
                                autoCheck = value;
                                localStorage.setItem(STORAGE_KEY, String(value));
                            }
                        }
                    ],
                    buttons: [
                        {
                            label: "Close",
                            variant: "primary",
                            close: true
                        }
                    ]
                });

                return;
            }

            window.AviaUI.create({
                id: "avia_update_available",
                type: "modal",
                title: "AviaClient Update Available",
                description: `You're currently using AviaClient ${CURRENT_VERSION}. A new version ${data.version} is available!`,
                size: "small",
                content: [
                    {
                        type: "switch",
                        id: "avia_update_auto_check",
                        label: "Auto Check",
                        description: "Decide if AviaClient Checks for updates on startup.",
                        value: autoCheck,
                        onChange: value => {
                            autoCheck = value;
                            localStorage.setItem(STORAGE_KEY, String(value));
                        }
                    }
                ],
                buttons: [
                    {
                        label: "View Release",
                        variant: "primary",
                        onClick: () => {
                            window.open(RELEASE_URL, "_blank", "noopener");
                        },
                        close: true
                    },
                    {
                        label: "Later",
                        variant: "secondary",
                        close: true
                    }
                ]
            });
        } catch (error) {
            console.error("[Updater]", error);
        }
    }

    window.AviaCategory.register({
        id: "update_checker",
        name: "Check for Updates",
        svg: "M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.93 9h-2.02A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4z",
        viewBox: "0 0 24 24",
        onClick: () => checkUpdates(true)
    });

    if (autoCheck) {
        checkUpdates(false);
    }
})();
