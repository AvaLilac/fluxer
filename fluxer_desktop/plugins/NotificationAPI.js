(function() {

    if (window.__NOTIFICATION_API__) return;
    window.__NOTIFICATION_API__ = true;

    function show(title, message, link) {
        const notification = new Notification(title, {
            body: message
        });

        if (link) {
            notification.onclick = () => {
                notification.close();
                window.open(link, "_blank", "noopener");
            };
        }
    }

    function resolvePermission() {
        if (!("Notification" in window)) {
            return Promise.resolve("unsupported");
        }

        if (Notification.permission === "granted") {
            return Promise.resolve("granted");
        }

        if (Notification.permission === "denied") {
            return Promise.resolve("denied");
        }

        return Notification.requestPermission()
            .then(permission => (permission === "granted" ? "granted" : "denied"))
            .catch(() => "denied");
    }

    window.AviaNotification = {
        send(options) {
            if (!options || typeof options !== "object") {
                console.error(
                    "[AviaNotification] send: options must be an object, got",
                    typeof options
                );
                return;
            }

            if (typeof options.title !== "string" || !options.title.trim()) {
                console.error(
                    "[AviaNotification] send: options.title must be a non-empty string, got",
                    options.title
                );
                return;
            }

            if (typeof options.message !== "string" || !options.message.trim()) {
                console.error(
                    "[AviaNotification] send: options.message must be a non-empty string, got",
                    options.message
                );
                return;
            }

            let link = null;

            if (options.link !== undefined && options.link !== null) {
                if (typeof options.link !== "string" || !options.link.trim()) {
                    console.error(
                        "[AviaNotification] send: options.link must be a non-empty string, got",
                        options.link
                    );
                    return;
                }

                let parsed;

                try {
                    parsed = new URL(options.link.trim());
                } catch (error) {
                    console.error(
                        "[AviaNotification] send: options.link must be a valid URL, got",
                        options.link
                    );
                    return;
                }

                if (parsed.protocol !== "https:") {
                    console.error(
                        "[AviaNotification] send: only HTTPS links are allowed, got",
                        parsed.protocol
                    );
                    return;
                }

                link = parsed.href;
            }

            const title = options.title;
            const message = options.message;

            resolvePermission().then(state => {
                if (state === "granted") {
                    show(title, message, link);
                } else if (state === "unsupported") {
                    console.error("[AviaNotification] Notifications are not supported.");
                }
            });
        },

        verify() {
            return resolvePermission();
        }
    };

})();
