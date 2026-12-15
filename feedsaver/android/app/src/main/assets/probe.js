// Evaluate only in the main frame. Installation may run before the first read.
// No Java bridge, request replay, cookies, storage or console logging.
(function (code, observe, installOnly) {
    const origin = 'https://www.instagram.com';
    if (location.origin !== origin) return {state: 'waiting'};
    if (/^\/accounts\/login(\/|$)/.test(location.pathname)) return {state: 'login'};
    if (/^\/(challenge|checkpoint)(\/|$)/.test(location.pathname)) return {state: 'challenge'};

    function matches() {
        const m = /^\/(?:[\w.]+\/)?(?:p|reels?|tv)\/([\w-]+)\/?$/.exec(location.pathname);
        return location.origin === origin && m && m[1] === code;
    }
    if (!matches()) return {state: 'waiting'};
    if (window.__feedsaverProbe) return installOnly ? null : window.__feedsaverProbe.read();

    const limit = 2 * 1024 * 1024;
    const seen = new WeakMap();
    let responses = [], size = 0, limited = false;

    function eligible(url, status) {
        if (status !== 200 || !matches()) return false;
        const u = new URL(url);
        return u.origin === origin && /^\/(?:api\/graphql|graphql\/query|api\/v1\/media\/[^/]+\/info)\/?$/.test(u.pathname);
    }

    function collect(text) {
        if (!text || !matches() || !/"video_(versions|url)"/.test(text)) return;
        if (responses.length >= 8 || size + text.length > limit) {
            limited = true;
            return;
        }
        responses.push(text);
        size += text.length;
    }

    // Read copies of the page's own completed responses. Never use an arbitrary
    // mp4 request (it may be a range, an ad or a preloaded recommendation).
    if (observe) {
        const fetch = window.fetch;
        window.fetch = function (...args) {
            const pending = fetch.apply(this, args);
            pending.then(r => {
                if (!eligible(r.url, r.status)) return;
                if (Number(r.headers.get('content-length')) > limit) { limited = true; return; }
                return r.clone().text().then(collect);
            }).catch(() => {});
            return pending;
        };
        const send = XMLHttpRequest.prototype.send;
        XMLHttpRequest.prototype.send = function (...args) {
            this.addEventListener('load', function () {
                try {
                    if (!eligible(this.responseURL, this.status)) return;
                    if (this.responseType === 'json') collect(JSON.stringify(this.response));
                    else if (!this.responseType || this.responseType === 'text') collect(this.responseText);
                } catch (_) {}
            }, {once: true});
            return send.apply(this, args);
        };
    }

    function read() {
        let html = '';
        for (const s of document.querySelectorAll('script[data-sjs], script#__eqmc, script[type="application/json"]')) {
            const text = s.textContent;
            if (!text || seen.get(s) === text) continue;
            if (s.id !== '__eqmc' && !s.hasAttribute('data-sjs') && !text.includes('"LSD"')) continue;
            const tag = s.outerHTML;
            if (tag.length > limit) { limited = true; seen.set(s, text); continue; }
            if (html.length + tag.length > limit) break;
            html += tag;
            seen.set(s, text);
        }
        const out = {state: 'ready', html, responses, limited, query: window.__feedsaver};
        window.__feedsaver = null;
        responses = [];
        size = 0;
        return out;
    }

    window.__feedsaverProbe = {matches, read};
    return installOnly ? null : read();
})
