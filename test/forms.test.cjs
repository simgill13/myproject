// node --test test/forms.test.cjs
// No browser, network, tracking, or form provider calls. Run the real script
// against controls read from the HTML and a deferred, fully virtual fetch.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const html = read('index.html');
const script = new vm.Script(read('scripts/forms.js'), { filename: 'forms.js' });
const endpoint = 'https://formsubmit.co/ajax/simgill89@gmail.com';
const pdfPath = 'Sim-Gill-Resume.pdf';
const details = { name: 'Jane Doe', email: 'jane+test@example.invalid', message: 'A < B & C + D, café' };
const settle = () => new Promise((done) => setImmediate(done));

function page(supported = true) {
  const requests = [],
    events = [],
    ids = {},
    timers = new Set();
  function element(props = {}) {
    const listeners = {};
    return {
      dataset: {},
      classList: { toggle() {} },
      setAttribute(k, v) {
        this[k] = v;
      },
      addEventListener(type, listener) {
        listeners[type] = listener;
      },
      fire(type, options) {
        const event = {
          target: this,
          currentTarget: this,
          ...options,
          preventDefault() {
            this.defaultPrevented = true;
          },
        };
        listeners[type](event);
        return event;
      },
      focus() {
        this.focused = true;
      },
      ...props,
    };
  }
  const id = (name) => (ids[name] ??= element({ id: name }));
  const download = {
    clicks: 0,
    click() {
      this.clicks++;
    },
  };
  id('resumeBtn').href = pdfPath;
  id('resumeRetry').querySelector = () => download;
  function fixture(name, modalId) {
    const modal = id(modalId);
    if (supported)
      modal.showModal = () => {
        modal.open = true;
      };
    modal.close = () => {
      modal.open = false;
    };
    const start = html.indexOf('id="' + name + '"');
    assert(start >= 0, 'Missing #' + name);
    const markup = html.slice(html.lastIndexOf('<form', start), html.indexOf('</form>', start));
    const controls = {},
      parts = {},
      form = id(name);
    for (const [, raw] of markup.matchAll(/<(?:input|textarea)\b([^>]*)>/g)) {
      const attr = Object.fromEntries([...raw.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
      const input = attr.id ? id(attr.id) : element();
      controls[attr.name] = Object.assign(input, {
        value: attr.value || '',
        original: attr.value || '',
        required: /\brequired\b/.test(raw),
        disabled: /\bdisabled\b/.test(raw),
        setCustomValidity(text) {
          this.invalid = text;
        },
      });
    }
    Object.assign(form, {
      action: markup.match(/action="([^"]+)"/)?.[1],
      elements: { ...controls, namedItem: (name) => controls[name] },
      controls,
      modal,
      querySelector(selector) {
        return (parts[selector] ??= element());
      },
      closest() {
        return modal;
      },
      reportValidity() {
        return Object.values(controls).every((c) => c.disabled || ((!c.required || c.value.trim()) && !c.invalid));
      },
      reset() {
        for (const c of Object.values(controls)) c.value = c.original;
      },
      fill(values) {
        for (const [k, v] of Object.entries(values)) controls[k].value = v;
      },
      submit() {
        assert(this.fire('submit').defaultPrevented);
      },
    });
    return form;
  }
  const compose = fixture('composeForm', 'draft'),
    resume = fixture('resumeForm', 'resumeModal');
  const buttons = [element(), element(), element()];
  const mock = {
    document: {
      getElementById: id,
      querySelectorAll: (selector) => (selector === '.book' ? buttons : []),
      dispatchEvent(event) {
        assert.equal(event.type, 'sg:outcome');
        events.push(event.detail);
      },
    },
    location: {},
    URLSearchParams,
    AbortController,
    CustomEvent: class {
      constructor(type, { detail }) {
        Object.assign(this, { type, detail });
      }
    },
    FormData: class extends Map {
      constructor(form) {
        super();
        if (!form.querySelector('fieldset').disabled) {
          for (const [k, v] of Object.entries(form.controls)) if (!v.disabled) this.set(k, v.value);
        }
      }
    },
    setTimeout(callback) {
      timers.add(callback);
      return callback;
    },
    clearTimeout(callback) {
      timers.delete(callback);
    },
    fetch(url, options) {
      return new Promise((resolve, reject) => {
        options.signal.addEventListener('abort', () => reject(new Error('timeout')));
        requests.push({
          url,
          ...options,
          reject,
          reply(success, ok = true) {
            resolve({ ok, json: async () => ({ success }) });
          },
        });
      });
    },
  };
  mock.window = mock;
  script.runInNewContext(mock, { timeout: 1000 });
  return { id, compose, resume, buttons, download, requests, events, timers, location: mock.location };
}

for (const chat of [false, true]) {
  const label = chat ? 'Chat request' : 'Contact';
  test(label + ' validates, submits once, reports a fixed label and clears only on success', async () => {
    const { id, compose: form, buttons, requests, events, timers } = page();
    (chat ? buttons[0] : id('compose')).fire('click');
    assert(form.modal.open);
    assert.equal(form.dataset.chat, String(chat));
    assert.equal(id('availability').hidden, !chat);
    assert.equal(form.elements.time.required, chat);
    assert.equal(form.elements.message.required, !chat);
    assert(!form.elements.company.required);
    form.fill({ ...details, message: '   ' });
    form.submit();
    assert.equal(requests.length, 0);
    form.fill(chat ? { time: 'Thursday 10 AM Pacific', message: '' } : details);
    form.elements.message.fire('input');
    form.submit();
    form.submit();
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, endpoint);
    assert.equal(requests[0].method, 'POST');
    assert.equal(requests[0].headers.Accept, 'application/json');
    const data = Object.fromEntries(requests[0].body);
    assert.equal(data.name, details.name);
    assert.equal(data.email, details.email);
    assert.equal(data._template, 'table');
    assert.equal(data._honey, '');
    assert.equal(data.time, chat ? 'Thursday 10 AM Pacific' : undefined);
    assert.equal(data.request_type, chat ? 'book_chat' : undefined);
    assert.equal(data.message, chat ? '' : details.message);
    assert.equal(data.company, chat ? '' : undefined);
    assert(form.querySelector('button[type="submit"]').disabled);
    assert.deepEqual(events, []);
    requests[0].reply(chat ? 'true' : true);
    await settle();
    assert.deepEqual(events, [label + ' sent']);
    assert.equal(timers.size, 0);
    assert.equal(form.elements.name.value, '');
    assert(form.querySelector('fieldset').hidden);
    form.submit();
    assert.equal(requests.length, 1);
    form.querySelector('.form-done').fire('click');
    assert(!form.modal.open);
  });

  test(
    label + ' retains drafts on false, HTTP, connection and timeout errors and retries only on demand',
    async () => {
      const { id, compose: form, buttons, requests, events, timers } = page();
      (chat ? buttons[1] : id('compose')).fire('click');
      form.fill({ ...details, company: 'Test & Co.', time: 'Thursday 10 AM Pacific' });
      for (const failure of [false, 'false', undefined, 'http', 'network', 'timeout']) {
        form.submit();
        assert.equal(requests.length, 1);
        const req = requests.shift();
        if (failure === 'network') req.reject(Error());
        else if (failure === 'timeout') [...timers].forEach((fn) => fn());
        else req.reply(failure === 'http' ? true : failure, failure !== 'http');
        await settle();
        assert.equal(timers.size, 0);
        assert.deepEqual(events.splice(0), [label + ' failed']);
        assert(!form.querySelector('button[type="submit"]').disabled);
        assert(!form.querySelector('.form-fallback').hidden);
        assert.equal(form.elements.message.value, details.message);
        assert.equal(requests.length, 0);
      }
      form.submit();
      assert.equal(requests[0].body.get('company'), chat ? 'Test & Co.' : null);
      requests[0].reply(true);
      await settle();
      assert.deepEqual(events, [label + ' sent']);
    }
  );
}

test('Changing modes while a request is pending preserves both drafts and labels', async () => {
  const { id, compose, buttons, requests, events } = page();
  id('compose').fire('click');
  compose.fill(details);
  compose.submit();
  compose.modal.close();
  buttons[2].fire('click');
  assert.equal(compose.elements.message.value, '');
  compose.fill({ ...details, time: 'Tuesday Pacific', message: 'Different message' });
  requests[0].reply(false);
  await settle();
  assert.equal(compose.elements.message.value, 'Different message');
  assert(!compose.querySelector('fieldset').hidden);
  compose.submit();
  compose.modal.close();
  id('compose').fire('click');
  assert.equal(compose.elements.message.value, details.message);
  requests[1].reply(true);
  await settle();
  assert.deepEqual(events, ['Contact failed', 'Chat request sent']);
  assert.equal(compose.elements.message.value, details.message);
  assert(!compose.querySelector('fieldset').hidden);
});

test('Résumé validates lead fields, checks PDF only and never POSTs lead data or repeats download', async () => {
  const { id, resume, download, requests, events } = page();
  assert(id('resumeBtn').fire('click').defaultPrevented);
  assert(resume.modal.open);
  resume.submit();
  assert.equal(requests.length, 0);
  id('resumeName').value = details.name;
  id('resumeCompany').value = 'Test';
  assert(!id('resumeEmail').required);
  for (const result of ['http', 'network', 'ok']) {
    resume.submit();
    resume.submit();
    assert.equal(requests.length, 1);
    const req = requests.shift();
    assert.equal(req.url, pdfPath);
    assert.equal(req.method, 'HEAD');
    assert(!req.body);
    if (result === 'network') req.reject(Error());
    else req.reply(null, result === 'ok');
    await settle();
    assert.deepEqual(events.splice(0), [result === 'ok' ? 'Resume download started' : 'Resume unavailable']);
    assert.equal(download.clicks, result === 'ok' ? 1 : 0);
  }
  assert.equal(download.href, pdfPath);
  assert.equal(id('resumeName').value, '');
  assert(!id('resumeRetry').hidden);
  resume.submit();
  assert.equal(requests.length, 0);
});

test('Unsupported dialogs and modified clicks keep direct fallback links', () => {
  const p = page(false);
  assert(!p.id('resumeBtn').fire('click').defaultPrevented);
  p.id('compose').fire('click');
  assert.match(p.location.href, /^mailto:/);
  assert.equal(p.requests.length, 0);
  const modern = page();
  assert(!modern.id('resumeBtn').fire('click', { metaKey: true }).defaultPrevented);
  assert(!modern.resume.modal.open);
});
