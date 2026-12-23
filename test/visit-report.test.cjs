const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const file = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const script = new vm.Script(file('visit-report.js'), { filename: 'visit-report.js' });

// Run the actual browser script with a virtual clock. No live FormSubmit or IP requests.
function browser(options = {}) {
  let now = 0, timer, frame, changed;
  const reports = [], fallbacks = [], ids = {};
  function element(props) {
    const listeners = {};
    const classes = new Set();
    return {
      addEventListener(name, handler) { (listeners[name] ??= []).push(handler); },
      fire(name, event) { (listeners[name] || []).forEach(fn => fn(event)); },
      classList: { add: name => classes.add(name), remove: name => classes.delete(name),
        contains: name => classes.has(name) },
      ...props
    };
  }
  const id = name => ids[name] ??= element({ id: name });
  const slide = element();
  const nav = element({ getBoundingClientRect: () => ({ width: 390, height: 62, bottom: 62 }) });
  const work = id('worksectionprojectsdiv');
  const cards = ['G2i', 'Stockpile', 'Virtual Vacay'].map((name, index) => ({
    querySelector: () => ({ textContent: name }),
    getBoundingClientRect() {
      const top = index * 800 - work.scrollTop;
      return { top, bottom: top + 800, height: 800 };
    }
  }));
  Object.assign(work, {
    clientHeight: 600, scrollHeight: 2400, scrollTop: 0,
    querySelectorAll: () => cards, getBoundingClientRect: () => ({ top: 0, bottom: 600 })
  });
  id('contactForm').action = 'https://example.invalid/test';
  const document = element({
    hidden: !!options.hidden, referrer: options.referrer || '',
    getElementById: id, querySelector: selector => selector === '.nav' ? nav : slide
  });
  const window = element({
    innerHeight: 600, innerWidth: 390,
    sgFetchGeo: () => ({ then(resolve) { if (options.geo) resolve(options.geo); } })
  });
  const navigator = {
    userAgent: options.ua || 'Mobile Safari', plugins: [], mimeTypes: [],
    sendBeacon(url, body) {
      assert.equal(url, id('contactForm').action);
      if (options.beacon === 'throw') throw Error('queue failed');
      if (options.beacon === false) return false;
      reports.push(Object.fromEntries(body));
      return true;
    }
  };
  function panel(name, loading = false) {
    for (const view of ['home', 'about', 'skills', 'work', 'contact']) {
      id(view + 'section').classList[view === name ? 'remove' : 'add']('hidden');
    }
    slide.classList[loading ? 'add' : 'remove']('show');
    changed?.();
  }
  panel('home');
  vm.createContext(window);
  Object.assign(window, {
    window, navigator, document, URL, URLSearchParams,
    location: { hostname: options.hostname || 'simgill.io', search: options.search || '' },
    localStorage: {
      getItem() { if (options.blocked) throw Error('storage denied'); return options.returning; },
      setItem() {}
    },
    MutationObserver: class { constructor(fn) { changed = fn; } observe() {} },
    Date: class extends Date { static now() { return now; } },
    setTimeout(fn) { timer = fn; return 1; }, clearTimeout() { timer = null; },
    requestAnimationFrame(fn) { frame = fn; return 1; }, cancelAnimationFrame() { frame = null; },
    async fetch(url, request) { fallbacks.push({ url, ...request }); }
  });
  script.runInContext(window);
  return {
    document, window, reports, fallbacks, id, cards, panel,
    wait(seconds) { now += seconds * 1000; },
    toggle(hidden) { document.hidden = hidden; document.fire('visibilitychange'); },
    scroll(top) { work.scrollTop = top; document.fire('scroll', { target: work }); frame?.(); },
    expire() { timer?.(); },
    leave() { window.fire('pagehide'); return reports.at(-1); }
  };
}

test('reports the ordered path with revisits, excluding hidden and loading time', () => {
  const b = browser({ referrer: 'https://www.linkedin.com/feed/?private=true' });
  b.wait(8);
  b.panel('work', true);
  b.wait(3);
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
  assert.equal(r.path, 'Home (8s) → Work (16s) → About (7s) → Work (5s)');
  assert.equal(r.active_time_by_view, 'Work 21s · Home 8s · About 7s');
  assert.equal(r.message, 'LinkedIn → Home · Last viewed Work · 36s active of 2m 9s elapsed');
  assert.equal(r.referring_site, 'linkedin.com');
  assert.equal(r.projects_in_view, 'G2i 21s');
  assert.doesNotMatch(JSON.stringify(r), /private/);
  b.leave();
  assert.equal(b.reports.length, 1);
});

test('counts nested Work scroll, tall mobile cards and named project clicks', () => {
  const b = browser();
  b.panel('work');
  b.wait(1);
  b.scroll(900);
  b.wait(6);
  b.scroll(1600);
  b.wait(3);
  const link = { hostname: 'github.com', closest: () => b.cards[2] };
  b.document.fire('click', { target: { closest: selector => selector === 'a[href]' ? link : null } });
  const r = b.leave();
  assert.equal(r.work_scroll, '89%');
  assert.equal(r.projects_in_view, 'Stockpile 6s · Virtual Vacay 3s');
  assert.equal(r.actions, '+10s Work · Clicked Virtual Vacay / github.com');
});

test('uses safe campaign fields and coarse geography, including tabs opened in the background', () => {
  const b = browser({
    hidden: true, referrer: 'https://other.example/path?secret=yes', blocked: true,
    search: '?utm_source=Newsletter&utm_medium=email&utm_campaign=Winter+launch&utm_content=a%0Db&token=private',
    geo: { geo_ip: 'secret', geo_city: 'San Jose', geo_region: 'California', geo_country: 'US' }
  });
  b.wait(60);
  b.toggle(false);
  b.wait(8);
  const r = b.leave();
  assert.equal(r._subject, 'simgill.io · Newsletter · 8s active · Home 8s');
  assert.equal(r.referring_site, 'other.example');
  assert.equal(r.campaign_tags, 'source = Newsletter · medium = email · campaign = Winter launch');
  assert.equal(r.approximate_location, 'San Jose, California, US');
  assert.match(r.visit, /Storage unavailable/);
  assert.doesNotMatch(JSON.stringify(r), /secret|private|content/);
});

test('does not invent a source or a conversion and does not wait for geolocation', () => {
  const b = browser({ referrer: 'malformed', search: '?utm_source=invalid%40test.com' });
  b.wait(3);
  b.panel('contact');
  b.document.fire('submit', { target: b.id('contactForm') });
  b.panel('skills');
  b.wait(2);
  b.document.fire('sg:outcome', { detail: 'Contact failed' });
  const r = b.leave();
  assert.match(r._subject, /Direct or unknown · 5s active · Contact failed/);
  assert.match(r.actions, /Contact submitted → \+5s Contact failed/);
  assert.equal(r.approximate_location, 'Unavailable');
});

test('keeps the resume lead and separates the modal, submit and download request', () => {
  const b = browser();
  b.wait(4);
  b.id('resumeModal').classList.add('active');
  b.panel('home');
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
  assert.equal(r.path, 'Home (4s) → Resume form (5s)');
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
    assert.equal(b.reports.length + b.fallbacks.length, 0);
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
  assert.match(r.path, /^Home \(2s\) → … → .*Skills \(1s\)$/);
  assert.equal(r.active_time_by_view, 'About 30s · Skills 30s · Home 2s');
});

test('does not credit a card hidden by the mobile header or an unrelated referral domain', () => {
  const b = browser({ referrer: 'https://linkedin.com.example.org/?utm_source=test' });
  b.panel('work');
  b.scroll(490);
  b.wait(6);
  const r = b.leave();
  assert.match(r._subject, /linkedin\.com\.example\.org/);
  assert.equal(r.projects_in_view, 'Stockpile 6s');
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
