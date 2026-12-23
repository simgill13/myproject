(() => {
  'use strict';
  const get = (id) => document.getElementById(id);
  const box = get('talentPanel');
  const chooser = get('talentChooser');
  const details = get('talentDetails');
  const choices = [...chooser.querySelectorAll('button[data-pick]')];
  const actions = get('talentActions');
  const status = get('talentStatus');
  const field = get('talentManual');
  const open = get('talentOpen');
  const menu = get('menu');
  const KEY = 'sg.talent-pool.dismissed.v1';
  const linkedin = document.querySelector('a[aria-label="LinkedIn"]').href;
  const github = document.querySelector('a[aria-label="GitHub"]').href;
  const email = document.querySelector('.email a').textContent.trim();
  const pdf = document.querySelector('.actions .resume');
  const site = 'https://simgill.io/';
  const summary = [
    'Sim Gill | Principal Software & AI Engineer',
    email,
    site,
    linkedin,
    github,
    'Led React Native development at Stockpile, including Apple Pay and Samsung Pay integrations. Builds AI evaluation tools and autonomous drones.',
    'React Native, TypeScript, Swift, Kotlin, Node.js, Python',
  ].join('\n');
  const card = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'N:Gill;Sim;;;',
    'FN:Sim Gill',
    'TITLE:Principal Software & AI Engineer',
    'EMAIL;TYPE=INTERNET:' + email,
    'URL:' + site,
    'URL:' + linkedin,
    'URL:' + github,
    'END:VCARD',
    '',
  ].join('\r\n');
  const resume = { label: 'Résumé PDF', icon: 'tp-file', url: pdf.href, download: pdf.download };
  const copySummary = {
    label: 'Copy profile',
    icon: 'copy-icon',
    copy: summary,
    done: 'Profile copied. Paste it into a candidate note.',
  };
  const platforms = {
    greenhouse: {
      name: 'Greenhouse',
      hint: 'On Sim’s GitHub profile, open the Greenhouse CRM extension. Choose a pool and select <b>Upload prospect</b>. Or upload the PDF under <b>Add a Candidate → Prospect</b>.',
      guide:
        'https://support.greenhouse.io/hc/en-us/articles/8304229988635-Greenhouse-Recruiting-Chrome-extension-for-CRM',
      links: [{ label: 'Open GitHub', icon: 'github', url: github }, resume],
    },
    ashby: {
      name: 'Ashby',
      hint: 'Paste either profile URL into the Ashby Chrome extension. Select <b>Import Candidate</b> and review Sim’s details.',
      guide: 'https://docs.ashbyhq.com/adding-and-managing-candidates-using-the-chrome-extension',
      links: [
        {
          label: 'Copy LinkedIn',
          icon: 'in',
          copy: linkedin,
          done: 'LinkedIn URL copied. Paste it into Ashby.',
        },
        {
          label: 'Copy GitHub',
          icon: 'github',
          copy: github,
          done: 'GitHub URL copied. Paste it into Ashby.',
        },
      ],
    },
    lever: {
      name: 'Lever',
      hint: 'Create or open Sim’s candidate profile. Choose <b>+ Add resume</b> and upload the PDF. Check the contact details, then paste the summary into a note.',
      guide: 'https://help.lever.co/s/article/Adding-and-deleting-resumes',
      links: [
        { ...resume, label: 'Save résumé' },
        { ...copySummary, label: 'Copy summary' },
      ],
    },
    other: {
      name: 'Other recruiting tools',
      hint: 'Paste Sim’s experience, skills and links into a candidate record, or save his contact card to your address book.',
      links: [
        copySummary,
        {
          label: 'Save contact',
          icon: 'tp-file',
          url: 'data:text/vcard;charset=utf-8,' + encodeURIComponent(card),
          download: 'Sim-Gill.vcf',
        },
      ],
    },
  };

  let dismissed = false;
  try {
    dismissed = sessionStorage.getItem(KEY) === '1';
  } catch {}
  let wanted = false,
    lastChoice,
    returnTo,
    request = 0;
  let prev = Math.max(0, window.scrollY);
  function resetFeedback() {
    request++;
    status.textContent = '';
    field.hidden = true;
    field.value = '';
  }
  async function copy(value, message) {
    resetFeedback();
    const ticket = request;
    try {
      await navigator.clipboard.writeText(value);
      if (ticket === request) status.textContent = message;
    } catch {
      if (ticket !== request) return;
      status.textContent = 'Select and copy the text below.';
      field.hidden = false;
      field.value = value;
      field.focus({ preventScroll: true });
      field.select();
    }
  }
  function select(button) {
    resetFeedback();
    lastChoice = button;
    const p = platforms[button.dataset.pick];
    get('talentPlatform').textContent = p.name;
    get('talentDetailTitle').dataset.pick = button.dataset.pick;
    get('talentGlyph').setAttribute('href', button.querySelector('use').getAttribute('href'));
    get('talentHint').innerHTML = p.hint;
    const guide = get('talentGuide');
    guide.hidden = !p.guide;
    guide.removeAttribute('href');
    if (p.guide) {
      guide.href = p.guide;
      guide.setAttribute('aria-label', p.name + ' import guide, opens in a new tab');
    }
    actions.replaceChildren();
    for (const a of p.links) {
      const el = document.createElement(a.copy ? 'button' : 'a');
      el.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#' + a.icon + '"/></svg>';
      el.append(document.createTextNode(a.label));
      if (a.copy) {
        el.type = 'button';
        el.addEventListener('click', () => copy(a.copy, a.done));
      } else {
        el.href = a.url;
        if (a.download) {
          el.download = a.download;
          el.addEventListener('click', () => {
            resetFeedback();
            status.textContent = a.download.endsWith('.vcf')
              ? 'Open Sim-Gill.vcf to add the contact.'
              : 'Use Sim-Gill-Resume.pdf in ' + p.name + '.';
          });
        } else {
          el.target = '_blank';
          el.rel = 'noopener noreferrer';
        }
      }
      actions.appendChild(el);
    }
    box.setAttribute('aria-labelledby', 'talentDetailTitle');
    chooser.hidden = true;
    details.hidden = false;
    box.scrollTop = 0;
    get('talentDetailTitle').focus({ preventScroll: true });
  }
  function back(focus) {
    resetFeedback();
    box.setAttribute('aria-labelledby', 'talentHeading');
    details.hidden = true;
    chooser.hidden = false;
    box.scrollTop = 0;
    if (focus) (lastChoice || choices[0]).focus({ preventScroll: true });
  }
  const busy = () => menu.getAttribute('aria-expanded') === 'true' || !!document.querySelector('dialog[open]');
  let readingStudies = false;
  function sync() {
    // Yield only the automatic prompt. Never interrupt an import or hide a focused control.
    const autoPrompt = returnTo !== open && details.hidden && !box.contains(document.activeElement);
    const show = wanted && !busy() && !(readingStudies && autoPrompt);
    if (box.hidden !== !show) box.hidden = !show;
    open.setAttribute('aria-expanded', String(show));
  }
  function dismiss() {
    const restore = box.contains(document.activeElement);
    wanted = false;
    dismissed = true;
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {}
    sync();
    back(false);
    if (restore) {
      const previous = returnTo && returnTo.isConnected && returnTo.getClientRects().length ? returnTo : pdf;
      previous.focus({ preventScroll: true });
    }
    returnTo = null;
  }
  function onScroll() {
    const y = Math.max(0, window.scrollY);
    const triggerAt = Math.max(130, Math.min(420, window.innerHeight * 0.5));
    if (!wanted && !dismissed && y > prev && y >= triggerAt && !busy()) {
      returnTo = document.activeElement === document.body ? null : document.activeElement;
      wanted = true;
      sync();
    } else if (wanted && y < 65 && y < prev && !busy()) {
      if (box.contains(document.activeElement)) pdf.focus({ preventScroll: true });
      wanted = false;
      sync();
      back(false);
    }
    prev = y;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  const studies = get('case-studies');
  if (studies && typeof IntersectionObserver !== 'undefined') {
    new IntersectionObserver(([entry]) => {
      readingStudies = entry.isIntersecting;
      sync();
    }).observe(studies);
  }
  const overlays = new MutationObserver(sync);
  overlays.observe(menu, { attributes: true, attributeFilter: ['aria-expanded'] });
  document
    .querySelectorAll('dialog')
    .forEach((el) => overlays.observe(el, { attributes: true, attributeFilter: ['open'] }));
  choices.forEach((btn) => btn.addEventListener('click', () => select(btn)));
  get('talentBack').addEventListener('click', () => back(true));
  get('talentEmail').addEventListener('click', () => copy(email, 'Email copied.'));
  get('talentDismiss').addEventListener('click', dismiss);
  open.hidden = false;
  open.addEventListener('click', () => {
    wanted = true;
    returnTo = open;
    sync();
    back(false);
    choices[0].focus({ preventScroll: true });
  });
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && !box.hidden && !busy() && !e.defaultPrevented) {
        e.preventDefault();
        e.stopPropagation();
        dismiss();
      }
    },
    true
  );
})();
