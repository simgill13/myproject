const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const studies = {
  'react-native-engineer': 'mobile',
  'ai-engineer': 'ai',
  'autonomous-drones': 'drone',
  'fintech-engineer': 'fintech',
  'apple-pay-integration': 'wallet',
  'principal-software-engineer': 'principal',
};
const site = 'https://simgill.io';
const file = (name) => path.join(__dirname, '..', name);
const read = (name) => fs.readFileSync(file(name), 'utf8');
const home = read('index.html');
const sitemap = read('sitemap.xml');
const directory = read('llms.txt');
const slugs = Object.keys(studies);
const attr = (tag, key) => tag.match(new RegExp(`\\s${key}="([^"]+)"`))?.[1];

for (const [index, slug] of slugs.entries()) {
  const route = `/${slug}/`;
  const url = site + route;
  const html = read(route + 'index.html');

  test(`${slug} is discoverable and has consistent metadata`, () => {
    assert.match(home, new RegExp(`<a\\s[^>]*href="${route}"`));
    assert.ok(sitemap.includes(`<loc>${url}</loc>`));
    assert.ok(directory.includes(`](${url})`));
    const canonical = html.match(/<link\s[^>]*rel="canonical"[^>]*>/g);
    assert.equal(canonical?.length, 1);
    assert.equal(attr(canonical[0], 'href'), url);
    const meta = {};
    for (const tag of html.match(/<meta\s[^>]+>/g)) {
      meta[attr(tag, 'property') || attr(tag, 'name')] = attr(tag, 'content');
    }
    const data = JSON.parse(html.match(/<script\s+type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
    assert.equal(data['@type'], 'TechArticle');
    assert.equal(data.url, url);
    assert.equal(meta['og:url'], url);
    assert.ok(data.description && data.description === meta.description);
    const image = `/assets/studies/${studies[slug]}.jpg`;
    assert.equal(data.image, site + image);
    assert.equal(meta['og:image'], site + image);
    assert.equal(fs.readFileSync(file(image)).readUInt16BE(0), 0xffd8);
  });

  test(`${slug} links to the next study and resolves local assets and anchors`, () => {
    const next = slugs[(index + 1) % slugs.length];
    assert.ok(html.includes(`href="/${next}/"`));
    for (const [, link] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
      const target = new URL(link, url);
      if (target.origin !== site) continue;
      const name = target.pathname.replace(/\/$/, '/index.html');
      assert.ok(fs.statSync(file(name)).size > 0, link);
      if (target.hash) assert.ok(read(name).includes(`id="${target.hash.slice(1)}"`), link);
    }
  });

  test(`${slug} has labeled scenarios and matching live results`, () => {
    const group = html.match(/<fieldset[^>]*>([\s\S]+?)<\/fieldset>/)[1];
    assert.match(group, /<legend>\s*[^<\s]/);
    assert.match(group, /aria-live="polite"/);
    const inputs = group.match(/<input\s[^>]*type="radio"[^>]*>/g);
    assert.equal(inputs.length, 3);
    assert.equal(inputs.filter((tag) => /\schecked\b/.test(tag)).length, 1);
    const ids = inputs.map((tag) => attr(tag, 'id'));
    assert.equal(new Set(ids).size, 3);
    for (const input of inputs) {
      assert.doesNotMatch(input, /\s(?:disabled|hidden)\b/);
      assert.equal(attr(input, 'name'), 'scenario');
      const id = attr(input, 'id');
      const label = group.match(new RegExp(`<label\\s+for="${id}"\\s*>([^<]+)`))[1].trim();
      const result = group.match(new RegExp(`<ol\\s[^>]*class="path ${id}"[^>]*>`))[0];
      assert.ok(label && attr(result, 'aria-label') === label);
    }
  });
}
