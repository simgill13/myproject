// Exercise the production popup with no network, downloads or real clipboard writes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const html = read('index.html');
const script = new vm.Script(read('scripts/talent-pool.js'), { filename: 'talent-pool.js' });
const linkedin = 'https://www.linkedin.com/in/example';
const github = 'https://github.com/example';
const email = 'candidate@example.invalid';

function page(session = new Map()) {
  const nodes = {}, copied = [];
  function element(tag = '') {
    const events = {};
    return {
      children: [], dataset: {}, hidden: /\bhidden\b/.test(tag), isConnected: true,
      addEventListener(type, fn) { events[type] = fn; },
      fire(type, event) { return events[type](event); },
      click() { return this.fire('click', { target: this, currentTarget: this }); },
      getAttribute(k) { return this[k]; },
      setAttribute(k, value) { this[k] = value; },
      removeAttribute(k) { delete this[k]; },
      getClientRects() { return [{}]; },
      focus() { document.activeElement = this; },
      select() { this.selected = true; },
      append(text) { this.textContent = text; },
      appendChild(child) { this.children.push(child); },
      replaceChildren() { this.children = []; },
    };
  }
  for (const [tag, id] of html.matchAll(/<[^>]*\sid="([^"]+)"[^>]*>/g)) nodes[id] = element(tag);
  const panel = nodes.talentPanel;
  const choices = {};
  for (const [, key] of html.matchAll(/<button\b[^>]*data-pick="([^"]+)"/g)) {
    const button = choices[key] = element();
    button.dataset.pick = key;
    button.querySelector = () => element();
  }
  nodes.talentChooser.querySelectorAll = () => Object.values(choices);
  panel.contains = (el) => el === nodes.talentDetailTitle || Object.values(choices).includes(el);
  Object.assign(nodes.resumeBtn, { href: '/Sim-Gill-Resume.pdf', download: 'Sim-Gill-Resume.pdf' });
  const selectors = {
    'a[aria-label="LinkedIn"]': { href: linkedin },
    'a[aria-label="GitHub"]': { href: github },
    '.email a': { textContent: email },
    '.actions .resume': nodes.resumeBtn,
  };
  const window = { ...element(), scrollY: 0, innerHeight: 800 };
  const document = {
    ...element(), body: element(), getElementById: (id) => nodes[id],
    createElement: element, createTextNode: (s) => s,
    querySelector: (s) => s === 'dialog[open]' ? nodes.resumeModal.open : selectors[s],
    querySelectorAll: () => [nodes.resumeModal],
  };
  document.activeElement = document.body;
  const navigator = { clipboard: { writeText: async (text) => copied.push(text) } };
  const sessionStorage = { getItem: (k) => session.get(k), setItem: (k, v) => session.set(k, v) };
  let sync;
  class MutationObserver {
    constructor(fn) { sync = fn; }
    observe() {}
  }
  let setReading;
  class IntersectionObserver {
    constructor(fn) { setReading = (isIntersecting) => fn([{ isIntersecting }]); }
    observe(node) { assert.equal(node, nodes['case-studies']); }
  }
  script.runInNewContext({ document, window, navigator, sessionStorage, MutationObserver, IntersectionObserver });
  const scroll = (y) => { window.scrollY = y; window.fire('scroll'); };
  const choose = (name) => { choices[name].click(); return nodes.talentActions.children; };
  const escape = () => document.fire('keydown', { key: 'Escape', preventDefault() {}, stopPropagation() {} });
  return { panel, nodes, choices, document, navigator, copied, choose, scroll, escape, sync, setReading };
}

test('opens on scroll without stealing focus, remembers dismissal and reopens from Contact', () => {
  const session = new Map();
  const a = page(session);
  assert(a.panel.hidden);
  a.scroll(500);
  assert(!a.panel.hidden);
  assert.equal(a.document.activeElement, a.document.body);
  a.scroll(0);
  assert(a.panel.hidden);
  a.scroll(500);
  a.nodes.talentDismiss.click();
  assert(a.panel.hidden);
  const b = page(session);
  b.scroll(600);
  assert(b.panel.hidden);
  b.nodes.talentOpen.click();
  assert(!b.panel.hidden);
  b.escape();
  assert(b.panel.hidden);
  assert.equal(b.document.activeElement, b.nodes.talentOpen);
});

test('Greenhouse and Lever use the site PDF and yield to the résumé dialog', async () => {
  const p = page();
  p.scroll(600);
  const [profile, pdf] = p.choose('greenhouse');
  assert.equal(profile.href, github);
  assert.equal(pdf.href, p.nodes.resumeBtn.href);
  assert.equal(pdf.download, p.nodes.resumeBtn.download);
  p.nodes.resumeModal.open = true;
  p.sync();
  assert(p.panel.hidden);
  p.nodes.resumeModal.open = false;
  p.sync();
  assert(!p.panel.hidden);
  p.nodes.talentBack.click();
  assert.equal(p.document.activeElement, p.choices.greenhouse);
  const [resume, summary] = p.choose('lever');
  await summary.click();
  assert(p.copied[0].includes(email));
  assert.equal(resume.href, pdf.href);
  assert.equal(resume.download, pdf.download);
});

test('Ashby copies profile URLs and Other exports a contact card with the same links', async () => {
  const p = page();
  p.scroll(600);
  for (const action of p.choose('ashby')) await action.click();
  assert.deepEqual(p.copied, [linkedin, github]);
  p.nodes.talentBack.click();
  const [, contact] = p.choose('other');
  assert(p.nodes.talentGuide.hidden);
  assert.match(contact.download, /\.vcf$/);
  const card = decodeURIComponent(contact.href.split(',')[1]);
  for (const value of ['BEGIN:VCARD', email, github, linkedin, 'END:VCARD']) assert(card.includes(value));
});

test('blocked storage and clipboard allow manual copying and in-page dismissal', async () => {
  const p = page(null);
  p.navigator.clipboard = undefined;
  p.scroll(500);
  assert(!p.panel.hidden);
  const [copy] = p.choose('other');
  await copy.click();
  const field = p.nodes.talentManual;
  assert(!field.hidden && field.selected && field.value.includes(email));
  p.nodes.talentBack.click();
  assert(field.hidden);
  p.escape();
  p.scroll(0);
  p.scroll(600);
  assert(p.panel.hidden);
});

test('keeps the case-study list clear without interrupting a recruiter', () => {
  const p = page();
  p.setReading(true);
  p.scroll(3100);
  assert(p.panel.hidden);
  p.setReading(false);
  assert(!p.panel.hidden);
  p.setReading(true);
  assert(p.panel.hidden);
  p.nodes.talentOpen.click();
  assert(!p.panel.hidden);

  const q = page();
  q.scroll(600);
  q.choose('greenhouse');
  q.setReading(true);
  assert(!q.panel.hidden);
  assert(!q.nodes.talentDetails.hidden);
  q.nodes.talentDismiss.click();
  q.setReading(false);
  assert(q.panel.hidden);
});
