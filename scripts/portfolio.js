(() => {
  'use strict';
  const $ = (s) => document.querySelector(s),
    $$ = (s) => [...document.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const icon = (name) => '<svg class="icon" aria-hidden="true"><use href="#' + name + '"/></svg>';
  const today = new Intl.DateTimeFormat('en-CA', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Los_Angeles',
    hour12: true,
  });
  function clock() {
    $$('time').forEach((t) => (t.textContent = today.format(new Date()).replace(/\./g, '').toUpperCase()));
  }
  clock();
  setInterval(clock, 15000);
  let paused = reduced.matches,
    model,
    envelope;
  const models = { drone: window.mountDrone, processor: window.mountAssembly };
  const modelButtons = $$('.hardware button');
  const stage = $('#model');
  let activeModel;
  // Each canvas is optional. A failed scene must leave the rest of the portfolio usable.
  function optionalScene(mount) {
    try {
      return mount();
    } catch (error) {
      console.warn('Scene unavailable', error);
      return null;
    }
  }
  const backdrop = optionalScene(() => window.mountBackdrop($('#home')));
  let flying = false;
  const goFlying = optionalScene(() =>
    window.mountFlight(
      () => {
        flying = true;
        syncMotion();
      },
      () => {
        flying = false;
        syncMotion();
      },
      () => {
        selectModel('drone');
        if (!inTour) enterTour();
        $('#home').scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    )
  );
  if (!goFlying) $('#home').classList.add('no-flight');
  $('#fly').onclick = $('#flyAlt').onclick = goFlying;
  const parts = $$('.parts button');
  const chapters = [
    [
      'Raspberry Pi 5',
      'I use the Pi to set a goal, like flying forward. A separate flight controller makes the constant small corrections that keep the drone stable.',
    ],
    [
      'Pixhawk flight controller',
      'A gust can tilt the drone while it’s hovering. The Pixhawk reads its motion sensors, compares the tilt with the goal and updates the four motor commands.',
    ],
    [
      'Motors and propellers',
      'Each speed controller adjusts the power to one motor. More thrust on the low side brings the frame back toward level. The sensors check the result.',
    ],
  ];
  let inTour = false,
    gustInProgress = false;
  const gustButton = $('#gust');
  function narrate(heading, body) {
    $('#partInfo h3').textContent = heading;
    $('#partInfo p').textContent = body;
  }
  function pick(index) {
    if (gustInProgress) stopGust();
    parts.forEach((b, i) => b.setAttribute('aria-pressed', index === i));
    narrate(...chapters[index]);
    model?.inspect(index);
  }
  function enterTour() {
    inTour = true;
    $('#teardown').setAttribute('aria-expanded', 'true');
    $('#profile').hidden = true;
    $('#build').hidden = false;
    $('#home').setAttribute('aria-label', 'Sim Gill, inside my drone');
    $('#home').removeAttribute('aria-labelledby');
    $('#home').classList.add('studying');
    pick(0);
    backdrop?.measure();
    $('#return').focus({ preventScroll: true });
  }
  function exitTour(focus = true) {
    if (!inTour) return;
    inTour = false;
    if (gustInProgress) stopGust();
    model?.inspect(-1);
    $('#home').removeAttribute('aria-label');
    $('#home').setAttribute('aria-labelledby', 'name');
    $('#home').classList.remove('studying');
    $('#profile').hidden = false;
    $('#build').hidden = true;
    $('#teardown').setAttribute('aria-expanded', 'false');
    backdrop?.measure();
    if (focus) $('#teardown').focus({ preventScroll: true });
  }
  function stopGust() {
    gustInProgress = false;
    gustButton.disabled = false;
    model.endGust();
  }
  function explainGust() {
    if (gustInProgress) return;
    pick(1);
    narrate(
      'What happens in a gust?',
      'Wind tips the frame. The Pixhawk detects the tilt and requests extra thrust on the low side. As the drone levels out, that correction fades.'
    );
    if (!model || paused || reduced.matches) return;
    gustInProgress = true;
    gustButton.disabled = true;
    model.gust(() => {
      gustInProgress = false;
      gustButton.disabled = false;
      narrate(
        'Back to level',
        'The Pixhawk corrected the tilt using sensor feedback. That short loop runs on the controller while the Pi handles the bigger goal.'
      );
    });
  }
  parts.forEach((b, i) => (b.onclick = () => pick(i)));
  $('#teardown').onclick = enterTour;
  $('#return').onclick = () => exitTour();
  $('#caseHook').onclick = () => openCase(experiences[1]);
  gustButton.onclick = explainGust;
  document.addEventListener('keydown', (e) => {
    if (
      e.key === 'Escape' &&
      !flying &&
      inTour &&
      !$('#case').open &&
      !$('#draft').open &&
      !$('#resumeModal').open &&
      !$('#sections').classList.contains('open')
    )
      exitTour();
  });

  function syncMotion() {
    backdrop?.setPaused(paused || flying);
    if (paused && gustInProgress) stopGust();
    model?.setPaused(paused || flying);
    envelope?.setPaused(paused || flying);
    $('#motion').setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
    $('#motion').innerHTML = icon(paused ? 'play' : 'pause');
    $('#motion').hidden = reduced.matches;
    document.body.classList.toggle('still', paused);
  }
  $('#motion').onclick = () => {
    paused = !paused;
    syncMotion();
  };
  reduced.addEventListener('change', (e) => {
    paused = e.matches;
    syncMotion();
  });
  function selectModel(key) {
    if (activeModel === key) return;
    if (inTour) exitTour(false);
    model?.dispose();
    stage.replaceChildren();
    model = optionalScene(() => models[key](stage));
    if (!model) {
      stage.innerHTML = '<img src="assets/drone.png" alt="F450 quadcopter">';
      key = 'drone';
    }
    $('#home').classList.toggle('static-model', !model);
    activeModel = key;
    $('#teardown').hidden = key !== 'drone';
    $('#caseHook').hidden = key === 'drone';
    backdrop?.change(key === 'drone' ? 'Terrain' : 'Circuit');
    $('#fly').hidden = key !== 'drone';
    $('#flyAlt').hidden = key === 'drone';
    $('#processorBook').hidden = key === 'drone';
    $('#flightBook').hidden = key !== 'drone';
    $('#allProjects').classList.toggle('primary', key !== 'drone');

    modelButtons.forEach((button) => button.setAttribute('aria-pressed', button.dataset.model === key));
    syncMotion();
    if (!paused)
      stage.animate?.(
        [
          { opacity: 0.2, transform: 'scale(.93)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        { duration: 420, easing: 'cubic-bezier(.18,.8,.32,1)' }
      );
  }
  modelButtons.forEach((button) => (button.onclick = () => selectModel(button.dataset.model)));
  const menu = $('#menu');
  function toggleMenu(open) {
    menu.setAttribute('aria-expanded', open);
    $('#sections').classList.toggle('open', open);
  }
  menu.onclick = () => {
    const open = !$('#sections').classList.contains('open');
    toggleMenu(open);
    if (open) $('#sections a').focus({ preventScroll: true });
  };
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target) && $('#sections').classList.contains('open')) toggleMenu(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#sections').classList.contains('open')) {
      toggleMenu(false);
      menu.focus({ preventScroll: true });
    }
  });
  let scheduled = false;
  function updateNav() {
    scheduled = false;
    const active =
      $$('main section')
        .reverse()
        .find((s) => s.getBoundingClientRect().top <= innerHeight * 0.42) || $('#home');
    $$('nav a').forEach((a) =>
      a.hash === '#' + active.id ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')
    );
  }
  document.addEventListener(
    'scroll',
    () => {
      if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(updateNav);
      }
    },
    { passive: true }
  );
  window.addEventListener('resize', updateNav);
  window.addEventListener('pageshow', updateNav);
  updateNav();

  function tilt(el, target, depth = 10) {
    const set = (x, y) => {
      target.style.setProperty('--x', x + 'deg');
      target.style.setProperty('--y', y + 'deg');
      target.style.setProperty('--light', 50 + y * 3 + '%');
    };
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || paused) return;
      const r = el.getBoundingClientRect();
      set((0.5 - (e.clientY - r.top) / r.height) * depth * 1.6, ((e.clientX - r.left) / r.width - 0.5) * depth * 2);
    });
    el.addEventListener('pointerleave', () => set(0, 0));
  }
  function swipe(el, callback) {
    let start;
    el.addEventListener('pointerdown', (e) => {
      if (e.isPrimary && e.button === 0) start = [e.clientX, e.clientY];
    });
    el.addEventListener('pointercancel', () => (start = null));
    el.addEventListener('pointerup', (e) => {
      if (!start) return;
      const x = e.clientX - start[0],
        y = e.clientY - start[1];
      start = null;
      if (Math.abs(x) > 36 && Math.abs(x) > Math.abs(y) * 1.25) callback(x < 0 ? 1 : -1);
    });
  }
  $$('dialog').forEach((dialog) => {
    if (dialog.id === 'flight') return;
    dialog.querySelector('.close').onclick = () => dialog.close();
    dialog.onclick = (e) => {
      if (e.target === dialog) {
        const r = dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
      }
    };
  });
  $('#copy').onclick = async () => {
    const label = $('.email span');
    try {
      await navigator.clipboard.writeText($('.email a').textContent);
      label.textContent = 'Copied';
    } catch {
      const sel = getSelection();
      sel.selectAllChildren($('.email a'));
      label.textContent = document.execCommand('copy') ? 'Copied' : 'Email selected';
    }
    setTimeout(() => (label.textContent = ''), 2400);
  };
  envelope = optionalScene(() => window.mountEnvelope($('#envelope'), () => $('#compose').click()));
  const requested = new URLSearchParams(location.search).get('model');
  selectModel(requested === 'processor' ? 'processor' : 'drone');
  if (location.hash === '#fly' || new URLSearchParams(location.search).get('flight') === '1') goFlying?.();

  // Entries are shared across the career deck and the work gallery.
  const experiences = [
    [
      'G2i',
      'Dec 2025 – Present',
      'Staff Software Engineer',
      'I build and evaluate AI workflows for a frontier AI lab through G2i.',
      'I turn research questions into working prototypes, test the results, and use structured feedback to refine model behaviour before deployment.',
      'TypeScript · Python · LLM evaluation',
      'https://www.g2i.co/',
      'AI',
      'Model evaluation',
    ],
    [
      'Stockpile',
      'Apr 2020 – Dec 2025',
      'Principal Software Engineer',
      'I led mobile engineering for an investing app that grew active usage by 300%.',
      'I integrated Apple Pay and Samsung Pay, including retries and recovery when payments timed out. Apple Pay success improved by 73%. Plaid, Forter, and Prove helped improve onboarding completion by 62%.',
      'React Native · Swift · Kotlin · Node.js',
      'https://www.stockpile.com/',
      '+300%',
      'Active user growth',
    ],
    [
      'Amelia AI',
      'Jan 2018 – Apr 2020',
      'Senior Software Engineer at IPsoft',
      'I built conversational interfaces and tools for automating business processes.',
      'I integrated a visual workflow editor, built reporting APIs and upgraded Webpack. The build time dropped from 37 minutes to about six.',
      'React · Node.js · Webpack · bpmn.io',
      'https://amelia.com/',
      '37 → 6',
      'Build time in minutes',
    ],
    [
      'eBay',
      'Apr 2017 – Jan 2018',
      'Software Engineer',
      'I led React Native development on Passport and built backend features for Hub.',
      'I created shared authentication libraries for Android and iOS so teams could use consistent sign-in flows across applications.',
      'React Native · Node.js · Angular',
      'https://www.ebay.com/',
      'Passport',
      'Mobile authentication',
    ],
    [
      'Upwork',
      'Aug 2016 – Present',
      'Independent Consultant',
      'I work with clients on web and mobile products alongside my engineering roles.',
      'My client work covers database design, backend APIs and connecting applications to cloud services such as AWS, Firebase and Cloudinary.',
      'React · Node.js · PostgreSQL · AWS',
      'https://www.upwork.com/',
      'Web + iOS',
      'Independent consulting',
    ],
    [
      'NMI',
      'Jan – May 2016',
      'Software Engineer & Senior Product Manager',
      'I worked on loan origination and mobile payments at National Mortgage Insurance.',
      'I interviewed users, managed vendor integrations and simplified mobile payment steps. Engagement improved by 60%.',
      'Product strategy · User research · Payments',
      '',
      '+60%',
      'User engagement',
    ],
    [
      'Hilton',
      'Aug 2014 – Jan 2016',
      'Lead Information Architect & Mobile Developer',
      'I helped guests use the Hilton Honors app to open their hotel room doors.',
      'I worked across iOS and Android on Straight to Room, helping design the guest experience and plan releases. Google featured the app at I/O in 2015.',
      'iOS · Android · Product design',
      'https://www.hilton.com/en/hilton-honors/',
      'Digital key',
      'Hilton Honors',
    ],
  ].map(([name, date, role, summary, detail, tech, url, metric, label], i) => ({
    name,
    date,
    role,
    summary,
    detail,
    tech,
    url,
    metric,
    label,
    i,
    type: 'career',
  }));
  const projects = [
    [
      'Hire a Human',
      'AI agents in the real world',
      'An API that lets AI agents find people nearby and request help with physical tasks.',
      'An agent searches by location, requests a delivery or an on-site check, and follows the task as the person completes it.',
      'Next.js · TypeScript · Node.js · REST',
      'https://hireahuman.ca/',
      'hireahuman',
    ],
    [
      'Virtual Vacay',
      'Travel and sound',
      'A virtual travel experience that pairs a destination with its local sounds.',
      'I connected the YouTube and SoundCloud APIs to bring video and audio from different places into one experience.',
      'React · Redux · Node.js · MongoDB',
      'https://github.com/simgill13/breaze',
      'virtualvacay',
    ],
    [
      'Mem Eye Q',
      'Language learning',
      'A vocabulary practice app built around spaced repetition.',
      'The practice schedule uses a spaced repetition algorithm to bring vocabulary back for review at intervals.',
      'React · Redux · JavaScript · MongoDB',
      'https://github.com/simgill13/memeyetwo',
      'spacerep',
    ],
    [
      'Sky High',
      'Client portal',
      'A web app for keeping construction clients up to date.',
      'I used React and Redux to organize the client experience and connected it to a Node.js backend.',
      'React · Redux · Node.js · MongoDB',
      'https://github.com/simgill13/skyhigh-construction',
      'skyhigh',
    ],
    [
      'S.D.S',
      'Social app for iOS',
      'A mobile space to start group conversations with photos and text.',
      'The app combines image uploads, messages and group chats in a React Native interface.',
      'React Native · Expo · Redux · Node.js',
      'https://github.com/simgill13/SDS-ios-app',
      'f',
    ],
    [
      'DisCover',
      'Career discovery',
      'An iOS app for exploring career paths that match a person’s interests.',
      'I built the mobile experience with Expo and React Native, backed by Node.js and MongoDB.',
      'React Native · Expo · Redux · MongoDB',
      'https://github.com/simgill13/Discover-ios-React-Native',
      'discover',
    ],
  ].map(([name, role, summary, detail, tech, url, image]) => ({
    name,
    role,
    summary,
    detail,
    tech,
    url,
    image,
    type: 'project',
  }));
  const drone = {
    name: 'Autonomous drone',
    role: 'F450 quadcopter',
    type: 'project',
    model: 'drone',
    summary:
      'I built an autonomous quadcopter on an F450 frame with a Pixhawk flight controller and a Raspberry Pi 5.',
    detail:
      'The Pixhawk keeps the aircraft stable and controls the motors. I use the Pi as a companion computer for higher-level flight software.',
    tech: 'F450 · Pixhawk · Raspberry Pi 5',
  };
  const allWork = [
    drone,
    projects[0],
    experiences[1],
    experiences[0],
    experiences[2],
    projects[1],
    experiences[3],
    projects[2],
    experiences[6],
    projects[3],
    experiences[5],
    projects[4],
    experiences[4],
    projects[5],
  ];
  const badgeArt = Array.from(
    { length: 40 },
    (_, i) =>
      '<path opacity="' +
      (0.19 + i * 0.011) +
      '" d="M-60 ' +
      (205 + i * 5) +
      ' Q110 ' +
      (12 + i * 6) +
      ' 260 ' +
      (172 + i * 3.5) +
      ' T600 ' +
      (52 + i * 6) +
      '"/>'
  ).join('');
  function badge(job) {
    return (
      '<div class="badge" style="--tone:' +
      job.i +
      '"><svg class="wave" viewBox="0 0 500 300" fill="none" stroke="currentColor" aria-hidden="true">' +
      badgeArt +
      '</svg>' +
      '<div class="badgeTop"><svg aria-hidden="true"><use href="#smark"/></svg><span>Sim Gill</span><b>' +
      job.date +
      '</b></div>' +
      '<strong>' +
      job.name +
      '</strong><div class="barcode"></div><span class="badgeRole">' +
      job.role +
      '</span></div>'
    );
  }
  const jobs = $('#jobs'),
    pile = $('.passStack');
  let jobIndex = 0;
  jobs.innerHTML = experiences
    .map((j) => '<button><span>' + j.name + '</span><span>' + j.date + '</span></button>')
    .join('');
  function setJob(i) {
    jobIndex = (i + experiences.length) % experiences.length;
    [...jobs.children].forEach((b, n) => b.setAttribute('aria-pressed', n === jobIndex));
    const j = experiences[jobIndex];
    pile.innerHTML =
      '<div class="sheet bottom"></div><div class="sheet middle"></div><div class="topBadge">' +
      badge(j) +
      '</div>';
    $('.passDetail').innerHTML = '<p>' + j.summary + '</p><button class="lineLink">View experience</button>';
    $('.passDetail button').setAttribute('aria-haspopup', 'dialog');
    $('.passDetail button').onclick = () => openCase(j);
    if (!paused)
      $('.topBadge').animate?.(
        [
          { opacity: 0.05, transform: 'translate3d(16%,0,60px) rotate(7deg)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 385, easing: 'cubic-bezier(.14,.76,.3,1)' }
      );
  }
  [...jobs.children].forEach((b, i) => (b.onclick = () => setJob(i)));
  tilt($('.passes'), pile, 14);
  swipe($('.passes'), (d) => setJob(jobIndex + d));
  setJob(0);

  const skills = [
    [
      'AI & LLMs',
      'I build and evaluate AI workflows with retrieval, tool calling and structured feedback.',
      'Python · OpenAI API · Claude API · RAG · Embeddings · Vector search',
      '<path d="m20 4 4.8 11.2L36 20l-11.2 4.8L20 36l-4.8-11.2L4 20l11.2-4.8zM32 2v8M28 6h8"/>',
      'AI',
    ],
    [
      'Web & mobile',
      'I build for the web, iOS and Android, including native wallet integrations.',
      'React · React Native · Next.js · Redux · Expo · Swift · Kotlin',
      '<rect x="10" y="3" width="20" height="34" rx="4"/><path d="M17 7h6M18 32h4"/>',
      'UI',
    ],
    [
      'Backend & cloud',
      'I connect apps to cloud infrastructure, APIs and data stores.',
      'Node.js · GraphQL · FastAPI · PostgreSQL · Redis · MongoDB · AWS · Docker',
      '<ellipse cx="20" cy="8" rx="14" ry="5"/><path d="M6 8v24c0 7 28 7 28 0V8M6 20c0 7 28 7 28 0"/>',
      'API',
    ],
    [
      'Languages',
      'I use TypeScript across the stack, Python for AI, and native code for platform features.',
      'TypeScript · JavaScript · Python · Swift · Kotlin · Go · C++ · Rust · Java · SQL',
      '<path d="m12 10-10 10 10 10m16-20 10 10-10 10M24 5l-8 30"/>',
      'Code',
    ],
    [
      'Leadership',
      'I work with teams to define the product, design systems and plan releases.',
      'Technical strategy · Architecture · Mentoring · Hiring · Product discovery',
      '<circle cx="20" cy="10" r="6"/><path d="M9 35v-5c0-11 22-11 22 0v5M5 10a5 5 0 0 0 2 10m26 0a5 5 0 0 0 2-10M2 35v-6l3-3m33 9v-6l-3-3"/>',
      'Team',
    ],
  ];
  const list = $('#skillList'),
    stack = $('.stack');
  const glyph = (path) =>
    '<svg class="glyph" aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">' +
    path +
    '</svg>';
  list.innerHTML = skills
    .map(
      ([name, description, tools, path], i) =>
        '<div><button aria-controls="tools' +
        i +
        '">' +
        glyph(path) +
        name +
        '<i></i></button><div id="tools' +
        i +
        '" class="facts"><p>' +
        description +
        '</p><p>' +
        tools +
        '</p></div></div>'
    )
    .join('');
  stack.innerHTML = skills
    .map(
      ([name, , , path, label], i) =>
        '<button class="layer" style="--n:' +
        i +
        ';z-index:' +
        (5 - i) +
        '" aria-label="Explore ' +
        name +
        '"><span class="tile">' +
        glyph(path) +
        '</span><span class="layerTag">' +
        label +
        '</span></button>'
    )
    .join('');
  function setSkill(i) {
    [...list.children].forEach((row, n) => {
      row.firstElementChild.setAttribute('aria-expanded', n === i);
      row.lastElementChild.hidden = n !== i;
      const layer = stack.children[n];
      layer.setAttribute('aria-pressed', n === i);
      layer.style.setProperty('--move', n < i ? '-6%' : n > i ? '6%' : '0%');
    });
  }
  [...list.children].forEach((row, i) => {
    row.firstElementChild.onclick = stack.children[i].onclick = () => setSkill(i);
  });
  setSkill(0);
  tilt($('.machine'), stack, 7);
  function techLine(item) {
    return (
      '<div class="tech">' +
      item.tech
        .split(' · ')
        .map((t) => '<span>' + t + '</span>')
        .join('') +
      '</div>'
    );
  }
  function visual(item) {
    if (item.model === 'drone') {
      return '<img class="workDrone" src="assets/drone.png" loading="lazy" decoding="async" alt="3D illustration of the F450 quadcopter">';
    }
    if (item.type === 'career') {
      return (
        '<div class="workcard">' +
        badge(item) +
        '<div class="metric"><strong>' +
        item.metric +
        '</strong><span>' +
        item.label +
        '</span></div></div>'
      );
    }
    const mobile = ['f', 'discover'].includes(item.image);
    const frame = mobile ? 'phone' : item.image === 'hireahuman' ? 'web' : 'screen';
    return (
      '<div class="showDevice ' +
      frame +
      '"><img decoding="async" src="' +
      item.image +
      '.webp" alt="' +
      item.name +
      ' project screenshot"></div>'
    );
  }
  function openCase(item) {
    $('#case').dataset.project = item.name;
    const article = $('#case article');
    const live = item.url?.includes('github.com') ? 'View on GitHub' : 'Visit ' + item.name;
    article.innerHTML =
      '<div class="eyebrow">' +
      (item.date || 'Project') +
      '</div><h3 id="caseTitle">' +
      item.name +
      '</h3><h4>' +
      item.role +
      '</h4><p>' +
      item.summary +
      '</p><p>' +
      item.detail +
      '</p>' +
      techLine(item) +
      (item.url
        ? '<a class="btn primary" target="_blank" rel="noopener" href="' + item.url + '">' + live + '</a>'
        : '');
    if (item.model) {
      const link = document.createElement('a');
      link.href = '#home';
      link.className = 'btn primary';
      link.textContent = 'Explore the 3D drone';
      link.onclick = () => {
        $('#case').close();
        selectModel(item.model);
        if (!inTour) enterTour();
        stage.querySelector('canvas')?.focus({ preventScroll: true });
      };
      article.append(link);
    }
    $('#case').showModal();
  }
  let work = allWork,
    index = 0;
  function showWork(to, direction = 1) {
    index = (to + work.length) % work.length;
    const item = work[index];
    $('#projectInfo').dataset.project = item.name;
    $('#projectInfo').innerHTML =
      '<div class="category">' +
      (item.date || 'Independent project') +
      '</div><h3>' +
      item.name +
      '</h3><h4>' +
      item.role +
      '</h4><p>' +
      item.summary +
      '</p>' +
      techLine(item) +
      '<button class="btn primary">' +
      (item.date ? 'View experience' : 'View project') +
      '</button>';
    $('#projectInfo button').setAttribute('aria-haspopup', 'dialog');
    $('#projectInfo button').onclick = () => openCase(item);
    $('#projectVisual').innerHTML = visual(item);
    if (!paused) {
      $('#projectVisual').firstElementChild.animate?.(
        [
          { transform: 'translateX(' + direction * 20 + '%) rotateY(' + direction * 30 + 'deg)', opacity: 0.05 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 530, easing: 'cubic-bezier(.12,.85,.38,1)' }
      );
      $('#projectInfo').animate?.(
        [
          { opacity: 0.2, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 350 }
      );
    }
    const reel = $('.reel');
    [...reel.children].forEach((b, i) => b.setAttribute('aria-pressed', index === i));
    const b = reel.children[index];
    reel.scrollTo({
      left: b.offsetLeft + b.offsetWidth / 2 - reel.clientWidth / 2,
      behavior: reduced.matches ? 'instant' : 'smooth',
    });
  }
  function filter(key) {
    $$('.toggle button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.filter === key));
    work = key === 'all' ? allWork : allWork.filter((w) => w.type === key);
    $('.reel').innerHTML = work.map((w) => '<button>' + w.name + '</button>').join('');
    $$('.reel button').forEach((b, i) => (b.onclick = () => showWork(i, i >= index ? 1 : -1)));
    showWork(0);
  }
  $$('.toggle button').forEach((b) => (b.onclick = () => filter(b.dataset.filter)));
  filter('all');
  $('#prev').onclick = () => showWork(index - 1, -1);
  $('#next').onclick = () => showWork(index + 1);
  swipe($('.stage'), (dir) => showWork(index + dir, dir));
  tilt($('.stage'), $('#projectVisual'), 12);
  $('.progress').onkeydown = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const dir = e.key === 'ArrowLeft' ? -1 : 1;
    showWork(index + dir, dir);
    $('.reel').children[index].focus({ preventScroll: true });
  };
})();
