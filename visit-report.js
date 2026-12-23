// One best-effort FormSubmit report per visit. Run after the site markup is ready.
(function () {
  'use strict';

  if (!['simgill.io', 'www.simgill.io'].includes(location.hostname) ||
      navigator.webdriver || /bot|crawl|spider|slurp|mediapartners|bingpreview|lighthouse|headless|phantom|semrush|ahrefs|prerender/i.test(navigator.userAgent)) return;

  const ACTIVE_WINDOW = 60 * 1000;
  const VISIT_TIMEOUT = 30 * 60 * 1000;
  const byId = id => document.getElementById(id);
  const panels = ['Home', 'About', 'Skills', 'Work', 'Contact'].map(name => ({
    name, element: byId(name.toLowerCase() + 'section')
  }));
  const work = byId('worksectionprojectsdiv');
  const cards = Array.from(work.querySelectorAll('.projectholder'));
  const slide = document.querySelector('.slide-in');
  const nav = document.querySelector('.nav');
  const resume = byId('resumeModal');
  const chat = byId('bookChatModal');
  let visit, idleTimer, scrollFrame;
  let area = 'Unavailable';
  let nextSource = attribution();

  function attribution() {
    const query = new URLSearchParams(location.search);
    function tag(key) {
      const value = (query.get('utm_' + key) || '').trim();
      return /^[\p{L}\p{N} ._+\-]{1,64}$/u.test(value) ? value : '';
    }
    let host = '';
    try {
      const url = new URL(document.referrer);
      if (/^https?:$/.test(url.protocol)) host = url.hostname.replace(/^www\./, '');
      if (url.protocol === 'android-app:' && url.hostname === 'com.linkedin.android') host = 'linkedin.com';
    } catch { /* Missing or withheld referrer. */ }

    const sites = {
      'linkedin.com': 'LinkedIn', 'lnkd.in': 'LinkedIn', 'github.com': 'GitHub',
      'google.com': 'Google', 'google.ca': 'Google', 'bing.com': 'Bing',
      'duckduckgo.com': 'DuckDuckGo', 't.co': 'X', 'x.com': 'X',
      'chatgpt.com': 'ChatGPT', 'simgill.io': 'Internal'
    };
    const match = Object.keys(sites).find(site => host === site || host.endsWith('.' + site));
    const source = tag('source');
    const tags = ['source', 'medium', 'campaign', 'content'].map(key => {
      const value = tag(key);
      return value && key + ' = ' + value;
    });
    return {
      label: source || sites[match] || host || 'Direct or unknown',
      referrer: host || 'Not supplied',
      campaign: tags.filter(Boolean).join(' · ')
    };
  }

  function visitorType() {
    try {
      if (localStorage.getItem('sg_visitor_id')) return 'Returning browser';
      localStorage.setItem('sg_visitor_id', '1');
      return 'First visit in this browser';
    } catch {
      return 'Storage unavailable';
    }
  }

  function duration(ms) {
    if (ms > 0 && ms < 1000) return '<1s';
    const seconds = Math.round(ms / 1000);
    return (seconds >= 60 ? Math.floor(seconds / 60) + 'm ' : '') + seconds % 60 + 's';
  }

  function ranked(totals, minimum = 0) {
    return Object.entries(totals)
      .filter(([, ms]) => ms >= minimum)
      .sort((a, b) => b[1] - a[1])
      .map(([label, ms]) => label + ' ' + duration(ms));
  }

  // Keep the landing view and the latest events even on unusually long visits.
  function append(list, item) {
    list.push(item);
    if (list.length > 25) list.splice(1, 2, null);
  }

  function report(s, end, reason) {
    const views = ranked(s.totals);
    const projects = ranked(s.projects, 2000);
    const highlight = s.outcome || views[0] || 'No view recorded';
    const fields = {
      _subject: ['simgill.io', s.source.label, duration(s.active) + ' active', highlight].join(' · '),
      _template: 'table',
      name: 'Session Tracker',
      email: 'noreply+session@simgill.io',
      message: s.source.label + ' → ' + s.path[0].name + ' · Last viewed ' + s.path.at(-1).name +
        ' · ' + duration(s.active) + ' active of ' + duration(end - s.start) + ' elapsed',
      referring_site: s.source.referrer,
      ...(s.source.campaign && { campaign_tags: s.source.campaign }),
      approximate_location: area,
      active_time_by_view: views.join(' · '),
      path: s.path.map(step => step ? step.name + ' (' + duration(step.ms) + ')' : '…').join(' → '),
      ...(s.totals.Work !== undefined && {
        projects_in_view: projects.join(' · ') || 'No project in view for 2s',
        work_scroll: s.depth === null ? 'No scroll range' : s.depth + '%'
      }),
      actions: s.actions.map(action => action || '…').join(' → ') || 'None recorded',
      ...s.lead,
      visit: s.visitor + ' · ' + new Date(s.start).toISOString() + ' · ' + reason,
      viewport: window.innerWidth + ' × ' + window.innerHeight
    };
    const url = byId('contactForm').action;
    const body = new URLSearchParams(fields);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(url, body)) return;
    } catch { /* A browser can refuse to queue a beacon. */ }
    fetch(url, { method: 'POST', body, keepalive: true, headers: { Accept: 'application/json' } })
      .catch(() => {});
  }

  // Settle the previous interval before changing visibility, view or last input.
  // A sleeping tab or delayed timer must never turn idle time into reading time.
  function settle(now) {
    const s = visit;
    if (!s) return;
    const ms = Math.max(0, Math.min(now, s.input + ACTIVE_WINDOW) - s.updated);
    if (ms && s.view) {
      s.active += ms;
      s.view.ms += ms;
      s.totals[s.view.name] += ms;
      for (const name of s.inView) s.projects[name] = (s.projects[name] || 0) + ms;
    }
    s.updated = now;
  }

  function finish(reason) {
    if (!visit) return;
    const s = visit;
    const end = Math.min(Date.now(), s.input + VISIT_TIMEOUT);
    settle(end);
    visit = null;
    clearTimeout(idleTimer);
    cancelAnimationFrame(scrollFrame);
    scrollFrame = null;
    if (s.path.length) report(s, end, reason);
  }

  function checkIdle() {
    if (!visit) return;
    const remaining = visit.input + VISIT_TIMEOUT - Date.now();
    if (remaining <= 0) finish('30 min idle');
    else idleTimer = setTimeout(checkIdle, remaining);
  }

  function start() {
    if (document.hidden || visit) return;
    const now = Date.now();
    visit = {
      source: nextSource, visitor: visitorType(), start: now, updated: now, input: now,
      view: null, active: 0, path: [], totals: {}, projects: {}, inView: [], depth: null,
      actions: [], outcome: '', lead: {}
    };
    nextSource = { label: 'Resumed visit', referrer: 'Same document' };
    checkIdle();
    syncView();
  }

  function activity() {
    if (document.hidden) return;
    const now = Date.now();
    if (visit && now - visit.input >= VISIT_TIMEOUT) finish('30 min idle');
    if (!visit) return start();
    settle(now);
    visit.input = now;
  }

  function projectName(card) {
    return card.querySelector('.workstext').textContent.trim();
  }

  function measureWork() {
    scrollFrame = null;
    if (visit?.view?.name !== 'Work') return;
    settle(Date.now());
    const range = work.scrollHeight - work.clientHeight;
    if (range > 0) {
      const percent = Math.round(100 * work.scrollTop / range);
      visit.depth = Math.min(100, Math.max(visit.depth || 0, percent));
    }
    const bounds = work.getBoundingClientRect();
    const menu = nav.getBoundingClientRect();
    const top = Math.max(0, bounds.top, menu.width > menu.height ? menu.bottom : 0);
    const bottom = Math.min(window.innerHeight, bounds.bottom);
    visit.inView = cards.filter(card => {
      const rect = card.getBoundingClientRect();
      const overlap = Math.min(rect.bottom, bottom) - Math.max(rect.top, top);
      // On a phone a single card can be taller than the entire viewport.
      return overlap > 0 && overlap >= Math.min(rect.height, bottom - top) / 2;
    }).map(projectName);
  }

  function syncView() {
    if (!visit) return;
    settle(Date.now());
    visit.view = null;
    visit.inView = [];
    if (document.hidden || slide.classList.contains('show')) return;

    let name = panels.find(panel => !panel.element.classList.contains('hidden'))?.name;
    if (resume.classList.contains('active')) name = 'Resume form';
    if (chat.classList.contains('active')) name = 'Chat form';
    if (!name) return;
    if (visit.path.at(-1)?.name !== name) {
      append(visit.path, { name, ms: 0 });
      visit.totals[name] ??= 0;
    }
    visit.view = visit.path.at(-1);
    if (name === 'Work') measureWork();
  }

  function action(label, includeView = true) {
    if (!visit) return;
    const context = includeView && visit.view ? visit.view.name + ' · ' : '';
    append(visit.actions, '+' + duration(Date.now() - visit.start) + ' ' + context + label);
  }

  function click(event) {
    if (event.target.closest('a[download]')) return;
    activity();
    const link = event.target.closest('a[href]');
    if (link) {
      const card = link.closest('.projectholder');
      const destination = link.protocol === 'mailto:' ? 'Email' : link.hostname.replace(/^www\./, '');
      if (destination) action('Clicked ' + (card ? projectName(card) + ' / ' : '') + destination);
    }
    if (event.target.closest('#btnanimation')) action('Contact me');
  }

  document.addEventListener('click', click, true);
  document.addEventListener('auxclick', event => { if (event.button === 1) click(event); }, true);
  document.addEventListener('submit', event => {
    activity();
    if (!visit) return;
    if (event.target === byId('resumeForm')) {
      // This report is the existing delivery path for resume leads only.
      const text = id => byId(id).value.replace(/[<>\r\n]/g, '').trim().slice(0, 160);
      visit.lead = { resume_name: text('resumeName'), resume_company: text('resumeCompany') };
      if (text('resumeEmail')) visit.lead.resume_email = text('resumeEmail');
    }
    const forms = { resumeForm: 'Resume', contactForm: 'Contact', bookChatForm: 'Chat' };
    if (forms[event.target.id]) action(forms[event.target.id] + ' submitted');
  }, true);
  document.addEventListener('sg:outcome', event => {
    if (!visit) return;
    // The original form is in the result label. The visitor may have moved on.
    action(event.detail, false);
    visit.outcome = event.detail;
  });

  // The panels change via CSS, including the Contact shortcut and modal overlays.
  const observer = new MutationObserver(syncView);
  for (const element of [slide, resume, chat, ...panels.map(panel => panel.element)]) {
    observer.observe(element, { attributeFilter: ['class'] });
  }
  for (const type of ['keydown', 'pointerdown', 'touchstart']) {
    document.addEventListener(type, activity, { passive: true, capture: true });
  }
  document.addEventListener('pointermove', () => {
    if (!visit || Date.now() - visit.input >= 1000) activity();
  }, { passive: true });
  document.addEventListener('scroll', () => {
    activity();
    if (visit?.view?.name === 'Work' && !scrollFrame) scrollFrame = requestAnimationFrame(measureWork);
  }, { passive: true, capture: true });
  work.addEventListener('transitionend', event => {
    if (event.propertyName === 'opacity') measureWork();
  });
  window.addEventListener('resize', measureWork);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) activity();
    syncView();
  });
  window.addEventListener('pagehide', () => finish('Page left'));
  window.addEventListener('pageshow', event => {
    if (event.persisted && !visit) {
      nextSource = { label: 'History return', referrer: 'Back/forward cache' };
      start();
    }
  });

  start();

  // Warm the same optional lookup used by the globe. Never await it on exit.
  window.sgFetchGeo?.().then(geo => {
    area = [geo.geo_city, geo.geo_region, geo.geo_country].filter(Boolean).join(', ') || area;
  }, () => {});
})();
