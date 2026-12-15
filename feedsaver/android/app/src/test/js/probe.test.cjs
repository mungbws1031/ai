// node --test app/src/test/js/probe.test.cjs (no network or account)
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const src = fs.readFileSync(__dirname + '/../../main/assets/probe.js', 'utf8');
const url = 'https://www.instagram.com/api/graphql';
const body = JSON.stringify({code:'ABC', video_versions:[{url:'https://video.fbcdn.net/v.mp4'}]});

function page(path = '/reel/ABC/') {
    class XHR extends EventTarget {
        send() { this.sent = true; }
        reply() { this.dispatchEvent(new Event('load')); }
    }
    const scripts = [];
    const w = {
        location: new URL(path, url), XMLHttpRequest: XHR, URL,
        document: {querySelectorAll: () => scripts},
        fetch: async () => {
            const res = new Response(body);
            Object.defineProperty(res, 'url', {value:url});
            return res;
        }
    };
    w.window = w;
    const probe = vm.runInNewContext(src, w);
    return {w, scripts, read: () => probe('ABC', true, false)};
}

test('no hook or query outside target and login redirects are distinguished', () => {
    for (const path of ['https://evil.test/reel/ABC/', '/reel/XYZ/', '/accounts/login/?next=/p/ABC/']) {
        const {w,read} = page(path);
        const orig = w.fetch;
        assert.equal(read().state, path.includes('login') ? 'login' : 'waiting');
        assert.equal(w.fetch, orig);
    }
});

test('fetch response is still readable by the page, collected exactly once', async () => {
    const {w,read} = page();
    read();
    const hooked = w.fetch;
    read();
    assert.equal(w.fetch, hooked);
    const response = await w.fetch(url);
    assert.equal(await response.text(), body);
    let received = [];
    for (let n = 0; !received.length && n < 100; n++) {
        await new Promise(resolve => setTimeout(resolve, 10));
        received = Array.from(read().responses);
    }
    assert.deepEqual(received, [body]);
    assert.equal(read().responses.length, 0);
});

test('XHR JSON is collected only for successful same-origin media requests', () => {
    const {w,read} = page('/p/ABC/');
    read();
    for (const responseURL of [url, 'https://other.test/api/graphql', url + 'Extra', 'https://www.instagram.com/accounts/']) {
        const req = Object.assign(new w.XMLHttpRequest(), {responseURL, status:200,
            responseType:'json', response:JSON.parse(body)});
        req.send();
        assert.ok(req.sent);
        req.reply();
    }
    assert.deepEqual(Array.from(read().responses), [body]);
});

test('late and updated scripts are read once and query results are consumed', () => {
    const {w,scripts,read} = page();
    assert.equal(read().html, '');
    scripts.push({outerHTML:'<script data-sjs>{}</script>',textContent:'{}',hasAttribute: () => true});
    assert.match(read().html, /data-sjs/);
    assert.equal(read().html, '');
    scripts[0] = Object.assign(scripts[0], {textContent:body, outerHTML:'<script data-sjs>'+body+'</script>'});
    w.__feedsaver = {status:403, body:'blocked'};
    const snapshot = read();
    assert.match(snapshot.html, /video_versions/);
    assert.equal(snapshot.query.status, 403);
    assert.ok(!read().query);
});

test('subsequent navigation cannot reuse queued data', () => {
    const {w, read} = page();
    read();
    w.__feedsaver = {status:200,body};
    w.location = new URL('/accounts/login/', url);
    assert.equal(read().state, 'login');
    assert.ok(!read().query);
});

test('no network observation during the signed-in fallback', () => {
    const {w} = page();
    const original = [w.fetch, w.XMLHttpRequest.prototype.send];
    const probe = vm.runInNewContext(src, w);
    probe('ABC', false, true);
    assert.equal(probe('ABC', false, false).state, 'ready');
    assert.deepEqual([w.fetch, w.XMLHttpRequest.prototype.send], original);
});

test('an oversized or failed XHR does not bury the next good response', () => {
    const {w, read} = page();
    read();
    for (const [status, responseText] of [[200,body+' '.repeat(2097152)], [403,body], [200,body]]) {
        const req = Object.assign(new w.XMLHttpRequest(), {responseURL:url, status, responseText});
        req.send();
        req.reply();
    }
    const frame = read();
    assert.ok(frame.limited);
    assert.deepEqual(Array.from(frame.responses), [body]);
});
