const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const file = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const script = new vm.Script(file('visit-report.js'), { filename: 'visit-report.js' });

// Run the actual browser script with a virtual clock. No live FormSubmit or IP requests.
function browser(options = {}) {
  let now = 0, frame, changed;
  const timers = new Map(), lookups = [];
  const reports = [], fallbacks = [], ids = {};
  function element(props) {
    const listeners = {};
    const classes = new Set();
    return {
      addEventListener(name, handler) { (listeners[name] ??= []).push(handler); },
      fire(name, event) { (listeners[name] || []).forEach(fn => fn(event)); },
      classList: { add: name => classes.add(name), remove: name => classes.delete(name),
        contains: name => classes.has(name) },
      dataset: {}, hasAttribute: () => false, getAttribute: () => null,
      closest: () => null, matches: () => false,
      ...props
    };
  }
  const id = name => ids[name] ??= element({ id: name });
  const page = { clientHeight: 600, scrollHeight: 4000, scrollTop: 0 };
  const nav = element({ getBoundingClientRect: () => ({ bottom: 62 }) });
  const sections = ['home', 'about', 'skills', 'work', 'contact'];
  function rect(start, height) {
    const top = start - page.scrollTop;
    return { top, bottom: top + height, height };
  }
  sections.forEach((name, i) => {
    id(name).getBoundingClientRect = () => rect(i * 800, 800);
  });
  const showcase = element({ getBoundingClientRect: () => rect(2500, 600) });
  let model = 'drone';
  const processor = element({ getAttribute: () => String(model === 'processor') });
  id('projectInfo').dataset.project = 'Autonomous drone';
  id('build').hidden = true;
  for (const key of ['endDemo', 'flightBreak', 'flightResult']) id(key).hidden = true;
  id('composeForm').action = 'https://example.invalid/test';
  const document = element({
    hidden: !!options.hidden, referrer: options.referrer || '', scrollingElement: page,
    getElementById: id,
    querySelector: selector => ({
      header: nav, '[data-model="processor"]': processor, '#work .showcase': showcase
    })[selector]
  });
  const window = element({
    innerHeight: 600, innerWidth: 390, AbortController
  });
  const navigator = {
    userAgent: options.ua || 'Mobile Safari', plugins: [], mimeTypes: [],
    sendBeacon(url, body) {
      assert.equal(url, id('composeForm').action);
      if (options.beacon === 'throw') throw Error('queue failed');
      if (options.beacon === false) return false;
      reports.push(Object.fromEntries(body));
      return true;
    }
  };
  const tracked = new Map();
  function change(target, key) {
    assert.ok(tracked.get(target)?.includes(key), key + ' should be observed');
    changed([{ target }]);
  }
  function scroll(top) {
    page.scrollTop = top;
    document.fire('scroll', { target: document });
    frame?.();
  }
  function panel(name) {
    scroll(sections.indexOf(name) * 800);
  }
  vm.createContext(window);
  Object.assign(window, {
    window, navigator, document, URL, URLSearchParams,
    location: { hostname: options.hostname || 'simgill.io', search: options.search || '' },
    localStorage: {
      getItem() { if (options.blocked) throw Error('storage denied'); return options.returning; },
      setItem() {}
    },
    MutationObserver: class { constructor(fn) { changed = fn; } observe(el, cfg) { tracked.set(el, cfg.attributeFilter); } },
    Date: class extends Date { static now() { return now; } },
    setTimeout(fn, ms) { timers.set(fn, now + ms); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
    requestAnimationFrame(fn) { frame = fn; return 1; }, cancelAnimationFrame() { frame = null; },
    async fetch(url, request) {
      if (request.method !== 'POST') {
        lookups.push({ url, ...request });
        if (options.lookup) return options.lookup(url, request);
        if (options.geo) return { ok: true, json: async () => options.geo };
        return new Promise((_, reject) => request.signal.addEventListener('abort', () => reject(Error('timeout'))));
      }
      fallbacks.push({ url, ...request });
    }
  });
  script.runInContext(window);
  return {
    document, window, reports, fallbacks, lookups, id, panel, scroll,
    model(key) { model = key; change(processor, 'aria-pressed'); },
    dialog(key, open = true) { id(key).open = open; change(id(key), 'open'); },
    hide(key, hidden) { id(key).hidden = hidden; change(id(key), 'hidden'); },
    select(name) { id('projectInfo').dataset.project = name; change(id('projectInfo'), 'data-project'); },
    details(name) { id('case').dataset.project = name; this.dialog('case'); },
    click(props = {}) {
      const el = element(props);
      document.fire('click', { target: { closest: () => el } });
    },
    flight(phase, demo = false, fast = false) {
      document.fire('sg:flight', { detail: { phase, demo, fast } });
    },
    wait(seconds) { now += seconds * 1000; },
    toggle(hidden) { document.hidden = hidden; document.fire('visibilitychange'); },
    expire() {
      for (const [fn, at] of [...timers]) {
        if (now >= at && timers.delete(fn)) fn();
      }
    },
    leave() { window.fire('pagehide'); return reports.at(-1); }
  };
}

test('reports section revisits, hero models and build time while excluding hidden intervals', () => {
  const b = browser({ referrer: 'https://www.linkedin.com/feed/?private=true' });
  b.wait(8);
  b.model('processor');
  b.wait(3);
  b.model('drone');
  b.wait(2);
  b.hide('build', false);
  b.wait(5);
  b.panel('work');
  b.wait(12);
  b.toggle(true);
  b.wait(90);
  assert.equal(b.reports.length, 0);
  b.toggle(false);
  b.wait(4);
  b.panel('about');
  b.wait(7);
  b.panel('work');
  b.wait(5);
  const r = b.leave();
  assert.equal(r.path, 'Home · Drone (8s) → Home · Processor (3s) → Home · Drone (2s) → Drone build (5s) → Work (16s) → About (7s) → Work (5s)');
  assert.equal(r.active_time_by_view, 'Work 21s · Home · Drone 10s · About 7s · Drone build 5s · Home · Processor 3s');
  assert.equal(r.message, 'LinkedIn → Home · Drone · Last viewed Work · 46s active of 2m 16s elapsed');
  assert.equal(r.referring_site, 'linkedin.com');
  assert.equal(r.projects_in_view, 'Autonomous drone 21s');
  assert.doesNotMatch(JSON.stringify(r), /private/);
  b.leave();
  assert.equal(b.reports.length, 1);
});

test('credits only the selected project in a visible showcase or dialog, without counting both', () => {
  const b = browser();
  b.panel('work');
  b.wait(1);
  b.select('Stockpile');
  b.wait(6);
  b.select('Virtual Vacay');
  b.wait(3);
  b.details('Virtual Vacay');
  b.wait(7);
  b.click({ protocol: 'https:', hostname: 'github.com' });
  b.dialog('case', false);
  b.wait(1);
  b.panel('contact');
  b.wait(3);
  const r = b.leave();
  assert.equal(r.page_scroll, '94%');
  assert.equal(r.projects_in_view, 'Virtual Vacay 11s · Stockpile 6s');
  assert.match(r.path, /Work \(10s\) → Details · Virtual Vacay \(7s\) → Work \(1s\)/);
  assert.match(r.actions, /\+17s Details · Virtual Vacay · Clicked github.com/);
  assert.equal(r.action_count, '4');
});

test('an experience dialog opened from About counts without a trip to Work', () => {
  const b = browser();
  b.panel('about');
  b.wait(2);
  b.details('Hilton');
  b.wait(8);
  b.dialog('case', false);
  b.wait(4);
  const r = b.leave();
  assert.equal(r.projects_in_view, 'Hilton 8s');
  assert.match(r.path, /About \(2s\) → Details · Hilton \(8s\) → About \(4s\)/);
  assert.doesNotMatch(r.path, /Work/);
});

test('distinguishes a flight briefing, automatic demo, keyboard launches, pause and successful landing', () => {
  const b = browser();
  b.wait(3);
  b.dialog('flight');
  b.wait(2);
  b.flight('start', true, true);
  b.id('briefing').hidden = true;
  b.hide('endDemo', false);
  b.wait(8);
  b.flight('finish', true, true);
  b.id('briefing').hidden = false;
  b.hide('endDemo', true);
  b.wait(2);
  b.document.fire('keydown');
  b.flight('start');
  b.hide('briefing', true);
  b.wait(6);
  b.hide('flightBreak', false);
  b.wait(2);
  b.toggle(true);
  b.wait(18);
  b.toggle(false);
  b.hide('flightBreak', true);
  b.wait(3);
  b.flight('finish');
  b.hide('flightResult', false);
  b.wait(3);
  b.flight('start', false, true);
  b.hide('flightResult', true);
  b.wait(4);
  b.dialog('flight', false);
  b.wait(2);
  const r = b.leave();
  assert.equal(r.flights, '2 started · 1 landed');
  assert.equal(r.sound_demos, '1 started · 1 completed');
  assert.match(r.actions, /Started sound demo.*Completed sound demo.*Started Cruise.*Landed Cruise.*Started Sprint/);
  assert.match(r.active_time_by_view, /Flying 13s · Sound demo 8s/);
  assert.match(r.path, /Flying \(6s\) → Flight paused \(2s\) → Flying \(3s\) → Flight results \(3s\)/);
  assert.equal(r.action_count, '5');
});

test('opening the flight briefing alone does not count as flying', () => {
  const b = browser();
  b.dialog('flight');
  b.wait(4);
  b.dialog('flight', false);
  const r = b.leave();
  assert.match(r.path, /Flight briefing \(4s\)/);
  assert.equal(r.flights, undefined);
  assert.equal(r.sound_demos, undefined);
});

test('uses safe campaign fields and coarse geography, including tabs opened in the background', async () => {
  const b = browser({
    hidden: true, referrer: 'https://other.example/path?secret=yes', blocked: true,
    search: '?utm_source=Newsletter&utm_medium=email&utm_campaign=Winter+launch&utm_content=a%0Db&token=private',
    geo: { ip: 'secret', city: 'San Jose', region: 'California', country: 'United States' }
  });
  assert.equal(b.lookups.length, 0);
  b.wait(60);
  b.toggle(false);
  await flush();
  assert.equal(b.lookups.length, 1);
  b.wait(8);
  const r = b.leave();
  assert.equal(r._subject, 'simgill.io · Newsletter · 8s active · Home · Drone 8s');
  assert.equal(r.referring_site, 'other.example');
  assert.equal(r.campaign_tags, 'source = Newsletter · medium = email · campaign = Winter launch');
  assert.equal(r.approximate_location, 'San Jose, California, United States');
  assert.equal(r.location_status, undefined);
  assert.match(r.visit, /Storage unavailable/);
  assert.doesNotMatch(JSON.stringify(r), /secret|private|content/);
});

test('does not invent a source or a conversion and does not wait for geolocation', () => {
  const b = browser({ referrer: 'malformed', search: '?utm_source=invalid%40test.com' });
  b.wait(3);
  b.panel('contact');
  b.dialog('draft');
  b.document.fire('submit', { target: b.id('composeForm') });
  b.dialog('draft', false);
  b.panel('skills');
  b.wait(2);
  b.document.fire('sg:outcome', { detail: 'Contact failed' });
  const r = b.leave();
  assert.match(r._subject, /Direct or unknown · 5s active · Contact failed/);
  assert.match(r.actions, /Contact submitted → \+5s Contact failed/);
  assert.equal(r.approximate_location, 'Unavailable');
  assert.match(r.location_status, /pending/);
});

test('keeps the resume lead and separates the modal, submit and download request', () => {
  const b = browser();
  b.wait(4);
  b.dialog('resumeModal');
  b.wait(5);
  b.id('resumeName').value = 'Test Person';
  b.id('resumeCompany').value = 'Example';
  b.id('resumeEmail').value = '';
  b.document.fire('submit', { target: b.id('resumeForm') });
  b.document.fire('sg:outcome', { detail: 'Resume download started' });
  const r = b.leave();
  assert.equal(r.resume_company, 'Example');
  assert.equal(r.resume_email, undefined);
  assert.doesNotMatch(r._subject, /Test Person/);
  assert.equal(r.path, 'Home · Drone (4s) → Resume form (5s)');
  assert.match(r.actions, /Resume submitted.*Resume download started/);
});

test('caps reading time, expires once at idle, and accepts a new visit after idle or history restore', () => {
  const b = browser({ returning: '1' });
  b.wait(120);
  b.document.fire('keydown');
  b.wait(1800);
  b.expire();
  assert.equal(b.reports.length, 1);
  assert.match(b.reports[0].message, /2m 0s active of 32m 0s elapsed/);
  assert.match(b.reports[0].visit, /Returning browser.*30 min idle/);
  b.document.fire('pointerdown');
  b.wait(6);
  assert.match(b.leave().message, /Resumed visit.*6s active/);
  b.window.fire('pageshow', { persisted: true });
  b.wait(4);
  assert.match(b.leave().message, /History return.*4s active/);
  assert.equal(b.reports.length, 3);
});

test('falls back exactly once when sendBeacon refuses the report or throws', () => {
  for (const beacon of [false, 'throw']) {
    const b = browser({ beacon });
    b.wait(7);
    b.leave();
    b.leave();
    assert.equal(b.fallbacks.length, 1);
    const [{ method, keepalive, body }] = b.fallbacks;
    assert.equal(method, 'POST');
    assert.equal(keepalive, true);
    assert.match(body.get('message'), /7s active/);
  }
});

test('ignores bots, local previews and tabs that were never visible', () => {
  for (const option of [{ ua: 'Googlebot' }, { hostname: 'localhost' }, { hidden: true }]) {
    const b = browser(option);
    b.leave();
    assert.equal(b.reports.length + b.fallbacks.length + b.lookups.length, 0);
  }
});

test('caps a long path without losing the entry, most recent views or aggregate time', () => {
  const b = browser();
  b.wait(2);
  for (let i = 0; i < 60; i++) {
    b.document.fire('keydown');
    b.panel(i % 2 === 0 ? 'about' : 'skills');
    b.wait(1);
  }
  const r = b.leave();
  assert.equal(r.path.split(' → ').length, 25);
  assert.match(r.path, /^Home · Drone \(2s\) → … → .*Skills \(1s\)$/);
  assert.equal(r.active_time_by_view, 'About 30s · Skills 30s · Home · Drone 2s');
});

test('does not count a project obscured by the sticky header or trust an unrelated referral domain', () => {
  const b = browser({ referrer: 'https://linkedin.com.example.org/?utm_source=test' });
  b.scroll(2780);
  b.wait(6);
  const r = b.leave();
  assert.match(r._subject, /linkedin\.com\.example\.org/);
  assert.equal(r.projects_in_view, 'No project in view for 2s');
});

test('only includes submitted resume fields and keeps chat distinct from contact', () => {
  const b = browser();
  b.id('composeForm').dataset.chat = 'true';
  b.dialog('draft');
  b.id('composeForm').value = 'private visitor text';
  b.wait(4);
  b.document.fire('submit', { target: b.id('composeForm') });
  b.document.fire('sg:outcome', { detail: 'Chat request sent' });
  b.dialog('draft', false);
  b.wait(2);
  const r = b.leave();
  assert.match(r.path, /Chat form \(4s\)/);
  assert.match(r.actions, /Chat submitted.*Chat request sent/);
  assert.doesNotMatch(JSON.stringify(r), /private visitor text|Contact submitted/);
});

test('avoids counting routine in-page links and generated downloads as external actions', () => {
  const b = browser();
  b.click({ protocol: 'https:', hostname: 'simgill.io' });
  b.click({ hasAttribute: attr => attr === 'download' });
  b.click({ id: 'diagram', hasAttribute: attr => attr === 'download' });
  b.click({ id: 'gust' });
  b.click({ protocol: 'mailto:' });
  const r = b.leave();
  assert.equal(r.action_count, '3');
  assert.match(r.actions, /Requested diagram.*Tried gust.*Clicked Email/);
  assert.doesNotMatch(r.actions, /simgill\.io/);
});

test('handles delayed idle timers when a background tab becomes visible again', () => {
  const b = browser();
  b.wait(5);
  b.toggle(true);
  b.wait(3600);
  b.toggle(false);
  b.wait(6);
  b.leave();
  assert.equal(b.reports.length, 2);
  assert.match(b.reports[0].message, /5s active of 30m 0s elapsed/);
  assert.match(b.reports[1].message, /6s active of 6s elapsed/);
});

test('reports the chosen case study without attributing it to the active showcase slide', () => {
  const b = browser();
  b.click({ dataset: { study: 'AI evaluation' }, protocol: 'https:', hostname: 'simgill.io' });
  const r = b.leave();
  assert.equal(r.action_count, '1');
  assert.match(r.actions, /Opened case study · AI evaluation/);
  assert.doesNotMatch(r.actions, /Autonomous drone/);
});

const flush = () => new Promise(resolve => setImmediate(resolve));
const geoResponse = data => ({ ok: true, json: async () => data });
const geoJS = 'https://get.geojs.io/v1/ip/geo.json';
const countryIS = 'https://api.country.is/?fields=city,subdivision';

test('uses a second provider on rate limits, blocked requests, invalid JSON or missing city', async () => {
  for (const primary of [
    () => ({ ok: false, status: 429 }),
    () => { throw Error('blocked'); },
    () => ({ ok: true, json: () => { throw Error('bad JSON'); } }),
    () => geoResponse({ country: 'Canada', city: 'Unknown' })
  ]) {
    const b = browser({ lookup: url => url === geoJS ? primary() :
      geoResponse({ city: 'Nanaimo', subdivision: 'BC', country: 'CA', ip: 'secret', latitude: 49.166 }) });
    await flush();
    assert.deepEqual(b.lookups.map(r => r.url), [geoJS, countryIS]);
    for (const req of b.lookups) {
      assert.equal(req.referrerPolicy, 'no-referrer');
      assert.equal(req.credentials, 'omit');
    }
    const r = b.leave();
    assert.equal(r.approximate_location, 'Nanaimo, BC, Canada');
    assert.equal(r.location_status, undefined);
    assert.doesNotMatch(JSON.stringify(r), /secret|49\.166/);
    assert.equal(b.reports.length, 1);
  }
});

test('times out stalled requests independently and preserves the report and idle timer', async () => {
  const b = browser();
  for (let i = 0; i < 2; i++) {
    assert.equal(b.lookups.length, i + 1);
    b.wait(5);
    b.expire();
    await flush();
    assert.equal(b.lookups[i].signal.aborted, true);
  }
  b.wait(1790);
  b.expire();
  assert.equal(b.reports.length, 1);
  assert.equal(b.reports[0].approximate_location, 'Unavailable');
  assert.equal(b.reports[0].location_status, 'GeoJS timed out · Country.is timed out');
});

test('the same document can recover from failed lookups after idle and refresh on history return', async () => {
  const results = [{ ok: false, status: 429 }, { ok: false, status: 503 },
    geoResponse({ city: 'Montréal', region: 'Québec', country: 'Canada' }),
    geoResponse({ city: 'San Jose', region: 'California', country: 'United States' })];
  const b = browser({ lookup: () => results.shift() });
  await flush();
  b.wait(1800);
  b.expire();
  assert.equal(b.reports[0].location_status, 'GeoJS HTTP 429 · Country.is HTTP 503');
  b.document.fire('pointerdown');
  await flush();
  const resumed = b.leave();
  assert.match(resumed.message, /^Resumed visit/);
  assert.equal(resumed.approximate_location, 'Montréal, Québec, Canada');
  b.window.fire('pageshow', { persisted: true });
  await flush();
  assert.equal(b.leave().approximate_location, 'San Jose, California, United States');
  assert.equal(b.lookups.length, 4);
});

test('keeps partial geography if the second lookup fails and never copies raw or invalid fields', async () => {
  const b = browser({ lookup: url => url === geoJS ?
    geoResponse({ country: 'Canada', city: '<invalid>', region: {}, ip: 'secret' }) :
    { ok: false, status: 500 } });
  await flush();
  const r = b.leave();
  assert.equal(r.approximate_location, 'Canada');
  assert.doesNotMatch(JSON.stringify(r), /secret|invalid|object Object/);
});

test('a late result from a prior visit cannot overwrite a new one', async () => {
  let resolveFirst;
  const b = browser({ lookup: () => resolveFirst ? geoResponse({ city: 'Victoria' }) :
    new Promise(resolve => { resolveFirst = resolve; }) });
  b.leave();
  b.window.fire('pageshow', { persisted: true });
  await flush();
  resolveFirst(geoResponse({ city: 'Vancouver' }));
  await flush();
  assert.equal(b.leave().approximate_location, 'Victoria');
  assert.equal(b.reports.length, 2);
});
