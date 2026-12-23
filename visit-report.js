// One best-effort FormSubmit report per visit. Run after the site markup is ready.
(function () {
  'use strict';

  if (!['simgill.io', 'www.simgill.io'].includes(location.hostname) ||
      navigator.webdriver || /bot|crawl|spider|slurp|mediapartners|bingpreview|lighthouse|headless|phantom|semrush|ahrefs|prerender/i.test(navigator.userAgent)) return;

  const ACTIVE_WINDOW = 60 * 1000;
  const VISIT_TIMEOUT = 30 * 60 * 1000;
  const byId = id => document.getElementById(id);
  const panels = ['Home', 'About', 'Skills', 'Work', 'Contact'].map(name => ({
    name, element: byId(name.toLowerCase())
  }));
  const header = document.querySelector('header');
  const processor = document.querySelector('[data-model="processor"]');
  const project = byId('projectInfo');
  const showcase = document.querySelector('#work .showcase');
  const details = byId('case');
  const compose = byId('composeForm');
  const flight = byId('flight');
  let visit, idleTimer, scrollFrame;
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
      approximate_location: s.area || 'Unavailable',
      ...(!s.area && { location_status: s.locationStatus }),
      active_time_by_view: views.join(' · '),
      path: s.path.map(step => step ? step.name + ' (' + duration(step.ms) + ')' : '…').join(' → '),
      ...(s.depth !== null && { page_scroll: s.depth + '%' }),
      ...((s.totals.Work !== undefined || Object.keys(s.projects).length) && {
        projects_in_view: projects.join(' · ') || 'No project in view for 2s'
      }),
      ...((s.plays || s.demos) && {
        flights: s.plays + ' started · ' + s.landings + ' landed',
        sound_demos: s.demos + ' started · ' + s.demoEnds + ' completed'
      }),
      action_count: s.actionCount,
      actions: s.actions.map(action => action || '…').join(' → ') || 'None recorded',
      ...s.lead,
      visit: s.visitor + ' · ' + new Date(s.start).toISOString() + ' · ' + reason,
      viewport: window.innerWidth + ' × ' + window.innerHeight
    };
    const url = compose.action;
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
      const name = s.project;
      if (name) s.projects[name] = (s.projects[name] || 0) + ms;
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
      area: '', locationStatus: 'Lookup pending when visit ended',
      view: null, active: 0, path: [], totals: {}, projects: {}, project: null, depth: null,
      actions: [], actionCount: 0, outcome: '', lead: {},
      plays: 0, landings: 0, demos: 0, demoEnds: 0
    };
    nextSource = { label: 'Resumed visit', referrer: 'Same document' };
    checkIdle();
    syncView();
    locate(visit);
  }

  function activity() {
    if (document.hidden) return;
    const now = Date.now();
    if (visit && now - visit.input >= VISIT_TIMEOUT) finish('30 min idle');
    if (!visit) return start();
    settle(now);
    visit.input = now;
  }

  // The visible dialog owns all dwell time, even when the page behind it scrolls.
  // The flight controller updates these controls for keyboard, touch and auto play.
  function foreground() {
    if (flight.open) {
      if (!byId('briefing').hidden) return 'Flight briefing';
      if (!byId('endDemo').hidden) return 'Sound demo';
      if (!byId('flightBreak').hidden) return 'Flight paused';
      if (!byId('flightResult').hidden) return 'Flight results';
      return 'Flying';
    }
    if (byId('resumeModal').open) return 'Resume form';
    if (byId('draft').open) return compose.dataset.chat === 'true' ? 'Chat form' : 'Contact form';
    if (details.open) {
      visit.project = details.dataset.project;
      return 'Details · ' + visit.project;
    }

    const page = document.scrollingElement;
    const range = page.scrollHeight - page.clientHeight;
    if (range > 0) {
      const percent = Math.round(100 * page.scrollTop / range);
      visit.depth = Math.min(100, Math.max(visit.depth || 0, percent));
    }

    // Pick the section occupying most of the usable viewport. A tall phone
    // layout can show the Work heading well before its selected project.
    const top = Math.max(0, header.getBoundingClientRect().bottom);
    const bottom = window.innerHeight;
    const overlap = rect => Math.min(rect.bottom, bottom) - Math.max(rect.top, top);
    let name, largest = 0;
    for (const panel of panels) {
      const visible = overlap(panel.element.getBoundingClientRect());
      if (visible > largest) {
        largest = visible;
        name = panel.name;
      }
    }
    if (name === 'Home') {
      if (!byId('build').hidden) return 'Drone build';
      return processor.getAttribute('aria-pressed') === 'true' ? 'Home · Processor' : 'Home · Drone';
    }
    if (name === 'Work') {
      const rect = showcase.getBoundingClientRect();
      if (rect.height > 0 && overlap(rect) >= Math.min(rect.height, bottom - top) / 2) {
        visit.project = project.dataset.project;
      }
    }
    return name;
  }

  function syncView() {
    if (!visit) return;
    settle(Date.now());
    visit.view = null;
    visit.project = null;
    if (document.hidden) return;
    const name = foreground();
    if (!name) return;
    if (visit.path.at(-1)?.name !== name) {
      append(visit.path, { name, ms: 0 });
      visit.totals[name] ??= 0;
      if (details.open) action('Opened details · ' + visit.project, false);
    }
    visit.view = visit.path.at(-1);
  }

  function queueView() {
    if (!visit || scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = null;
      syncView();
    });
  }

  function action(label, includeView = true) {
    if (!visit) return;
    visit.actionCount++;
    const context = includeView && visit.view ? visit.view.name + ' · ' : '';
    append(visit.actions, '+' + duration(Date.now() - visit.start) + ' ' + context + label);
  }

  const controls = {
    fly: 'Opened flight', flyAlt: 'Opened flight', seeBuild: 'Explore build after flight',
    teardown: 'Explore drone build', gust: 'Tried gust', diagram: 'Requested diagram',
    allProjects: 'View my work', copy: 'Copy email', compose: 'Write a message'
  };
  function click(event) {
    const target = event.target.closest('button, a[href], #model canvas');
    if (!target || (target.hasAttribute('download') && target.id !== 'diagram')) return;
    activity();
    if (Object.hasOwn(controls, target.id)) return action(controls[target.id]);
    if (target.matches('.book')) return action('Book a chat');
    if (target.matches('#model canvas')) return action('Explored 3D model');
    if (target.dataset.study) return action('Opened case study · ' + target.dataset.study, false);
    if (target.dataset.model) return action('Selected ' + target.dataset.model);
    if (target.dataset.filter) return action('Filtered work · ' + target.dataset.filter);
    if (target.matches('.parts button')) return action('Inspected ' + target.textContent.replace(/^\d+\s*/, ''));
    if (target.matches('#skillList button, .stack button')) {
      return action(target.getAttribute('aria-label') || 'Explore ' + target.textContent.trim());
    }
    if (target.protocol === 'mailto:') return action('Clicked Email');
    if (/^https?:$/.test(target.protocol) && target.hostname !== location.hostname) {
      action('Clicked ' + target.hostname.replace(/^www\./, ''));
    }
  }

  // Count actual launches (including keyboard starts and retries), never
  // a mere visit to the briefing. Automated sound demos are a separate total.
  document.addEventListener('sg:flight', event => {
    if (!visit || !flight.open) return;
    const { phase, demo, fast } = event.detail;
    if (phase !== 'start' && phase !== 'finish') return;
    const start = phase === 'start';
    if (demo) {
      if (start) visit.demos++;
      else visit.demoEnds++;
      action(start ? 'Started sound demo' : 'Completed sound demo', false);
    } else {
      if (start) visit.plays++;
      else visit.landings++;
      action((start ? 'Started ' : 'Landed ') + (fast ? 'Sprint' : 'Cruise'), false);
    }
  });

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
    if (event.target === byId('resumeForm')) action('Resume submitted');
    if (event.target === compose) action(compose.dataset.chat === 'true' ? 'Chat submitted' : 'Contact submitted');
  }, true);
  document.addEventListener('sg:outcome', event => {
    if (!visit) return;
    // The original form is in the result label. The visitor may have moved on.
    action(event.detail, false);
    visit.outcome = event.detail;
  });

  // Observe the rendered selection instead of inferring it from a click.
  // This includes swipes, arrow keys and changes that reuse the same dialog.
  const observer = new MutationObserver(records => {
    syncView();
    if (!visit || document.hidden) return;
    if (visit.view?.name === 'Work' && records.some(r => r.target === project)) {
      action('Selected ' + project.dataset.project);
    }
    if (records.some(r => r.target.closest('#jobs'))) {
      const job = document.querySelector('#jobs button[aria-pressed="true"] span');
      if (job) action('Selected ' + job.textContent.trim());
    }
  });
  for (const dialog of [byId('draft'), byId('resumeModal'), details, flight]) {
    observer.observe(dialog, { attributeFilter: ['open'] });
  }
  for (const id of ['build', 'briefing', 'flightBreak', 'flightResult', 'endDemo']) {
    observer.observe(byId(id), { attributeFilter: ['hidden'] });
  }
  observer.observe(processor, { attributeFilter: ['aria-pressed'] });
  observer.observe(project, { attributeFilter: ['data-project'] });
  observer.observe(byId('jobs'), { subtree: true, attributeFilter: ['aria-pressed'] });
  for (const type of ['keydown', 'pointerdown', 'touchstart']) {
    document.addEventListener(type, activity, { passive: true, capture: true });
  }
  document.addEventListener('pointermove', () => {
    if (!visit || Date.now() - visit.input >= 1000) activity();
  }, { passive: true });
  document.addEventListener('scroll', () => {
    activity();
    queueView();
  }, { passive: true, capture: true });
  window.addEventListener('resize', queueView);
  window.addEventListener('load', queueView);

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

  // Keep lookup state on the visit. A page can outlive several visits, and a
  // response from a previous one must never change the next report.
  function place(value) {
    const label = typeof value === 'string' ? value.trim() : '';
    return /^[\p{L}][\p{L}\p{M} .’'()\-]{0,89}$/u.test(label) &&
      !/^(unknown|null|undefined|none|unavailable)$/i.test(label) ? label : '';
  }

  async function locate(s) {
    const failures = [];
    for (const [name, url] of [
      ['GeoJS', 'https://get.geojs.io/v1/ip/geo.json'],
      ['Country.is', 'https://api.country.is/?fields=city,subdivision']
    ]) {
      if (s !== visit) return;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch(url, {
          signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
          cache: 'no-store'
        });
        if (!response.ok) {
          failures.push(name + ' HTTP ' + response.status);
          continue;
        }
        const data = await response.json();
        const city = place(data?.city);
        const region = place(data?.region || data?.subdivision);
        let country = place(data?.country);
        if (/^[A-Z]{2}$/.test(country) && typeof Intl.DisplayNames === 'function') {
          country = new Intl.DisplayNames(['en'], { type: 'region' }).of(country) || country;
        }
        // Retain a partial result while the backup looks for a city. Never
        // mix labels from different providers or copy the entire response.
        const label = [city, region, country].filter(Boolean).join(', ');
        if (city || !s.area) s.area = label;
        if (city) return;
        if (!label) failures.push(name + ' returned no location');
      } catch {
        failures.push(name + (controller.signal.aborted ? ' timed out' : ' request failed'));
      } finally {
        clearTimeout(timer);
      }
    }
    if (!s.area) s.locationStatus = failures.join(' · ');
  }

  start();
})();
