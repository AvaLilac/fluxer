// Created by amethyst, highly Modified by 0simp
// Hyjacks the Fluxer Websocket allowing to modify it easily on the fly, and read from it
(() => {
    if (window.AviaWebSocket) return;

    window.AviaWebSocket = new WebSocket('wss://example.com')

    const originalParse = JSON.parse;

    function hookedParse(...args) {
        const result = originalParse.apply(this, args);

        try {
            if(result?.op == 0 && result?.t){

                const message = new MessageEvent(`message`,{
                    data: {
                        t:`${result?.t}`,
                        d:result?.d
                    }
                })
                window.AviaWebSocket.dispatchEvent(message)
            }
        } catch (error) {
            console.log(error)
        }

        return result;
    }

    JSON.parse = hookedParse;
    console.log("[AviaClient] AviaWebSocket initialized.");
})();
