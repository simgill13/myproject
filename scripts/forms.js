(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const draft = byId('draft'),
    compose = byId('composeForm');
  const resume = byId('resumeModal'),
    resumeForm = byId('resumeForm');
  const resumeLink = byId('resumeBtn'),
    download = byId('resumeRetry').querySelector('a');
  const supported = draft.showModal && window.fetch && window.AbortController;

  // The two modes share a dialog. Save drafts in memory only and never let a
  // late response overwrite a different request opened in the meantime.
  const message = { label: 'Send message', success: 'Thanks! Your message was sent.' };
  const chat = { label: 'Request chat', success: 'Chat request sent. I’ll email you to confirm a time.' };
  const pdf = { label: 'Download PDF', success: 'Your download should start automatically.' };
  const current = (form) => (form === resumeForm ? pdf : form.dataset.chat === 'true' ? chat : message);
  const fields = (form) => form.querySelector('fieldset');
  const status = (form) => form.querySelector('.form-status');

  function render(form, state) {
    const submit = form.querySelector('button[type="submit"]');
    fields(form).disabled = submit.disabled = !!state.busy;
    fields(form).hidden = submit.hidden = !!state.done;
    form.querySelector('.form-done').hidden = !state.done;
    form.querySelector('.form-fallback').hidden = !state.error;
    submit.textContent = state.busy ? (state === pdf ? 'Checking PDF…' : 'Sending…') : state.label;
    status(form).classList.toggle('error', !!state.error);
    status(form).textContent = state.done ? state.success : state.error || '';
    if (state === pdf) byId('resumeRetry').hidden = !state.done;
  }

  function openDraft(isChat) {
    const before = current(compose);
    if (!before.busy && !before.done) before.data = new FormData(compose);
    compose.dataset.chat = String(isChat);
    const state = current(compose);
    byId('draftTitle').textContent = isChat ? 'Request a 15-min chat' : 'Write a message';
    byId('chatCompanyField').hidden = byId('availability').hidden = byId('optionalMessage').hidden = !isChat;
    const controls = compose.elements;
    controls.time.disabled = controls.company.disabled = !isChat;
    controls.time.required = isChat;
    controls.message.required = !isChat;
    controls.message.placeholder = isChat
      ? 'What would you like to discuss?'
      : 'Tell me about your project or role.';
    controls.message.setCustomValidity('');
    compose.reset();
    if (state.data) {
      for (const [name, value] of state.data) controls.namedItem(name).value = value;
    }
    state.done = false;
    render(compose, state);
    draft.showModal();
  }

  function bind(trigger, dialog, open) {
    if (supported) {
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-controls', dialog.id);
    }
    trigger.addEventListener('click', (event) => {
      if (!supported) {
        if (!trigger.href) location.href = 'mailto:simgill89@gmail.com';
        return;
      }
      if (trigger.href && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
      event.preventDefault();
      if (!dialog.open) open();
    });
  }
  bind(byId('compose'), draft, () => openDraft(false));
  document.querySelectorAll('.book').forEach((button) => bind(button, draft, () => openDraft(true)));
  bind(resumeLink, resume, () => {
    pdf.done = false;
    render(resumeForm, pdf);
    resume.showModal();
  });

  async function send(state, signal) {
    if (state === pdf) {
      const response = await fetch(resumeLink.href, { method: 'HEAD', signal });
      if (!response.ok) throw new Error();
      download.href = resumeLink.href;
      download.click();
      return;
    }

    const body = new URLSearchParams(state.data);
    if (state === chat) {
      body.set('_subject', '15-minute chat request from simgill.io');
      body.set('_captcha', 'false');
      body.set('request_type', 'book_chat');
      body.set('timestamp', new Date().toISOString());
    }
    const response = await fetch(compose.action, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body,
      signal,
    });
    if (!response.ok) throw new Error();
    const result = await response.json();
    if (result?.success !== true && result?.success !== 'true') throw new Error();
  }

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const state = current(form);
    if (state.busy || state.done) return;
    if (state === message && !form.elements.message.value.trim()) {
      form.elements.message.setCustomValidity('Please write a message.');
    }
    if (!form.reportValidity()) return;
    // The existing résumé lead listener reads #resumeForm on submit.
    // Never send a second lead or attach form values to outcome events.
    if (state !== pdf) state.data = new FormData(form);
    state.busy = true;
    state.error = '';
    render(form, state);
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), 15000);
    try {
      await send(state, abort.signal);
      state.done = true;
      state.data = null;
    } catch {
      state.error =
        state === pdf
          ? 'The résumé is unavailable right now. Please try again.'
          : 'I couldn’t confirm delivery. Please check your connection and try again.';
    } finally {
      clearTimeout(timeout);
      state.busy = false;
    }

    if (state === current(form)) {
      if (state.done) form.reset();
      render(form, state);
      if (form.closest('dialog').open) status(form).focus();
    }
    const detail =
      state === pdf
        ? state.done
          ? 'Resume download started'
          : 'Resume unavailable'
        : (state === chat ? 'Chat request' : 'Contact') + (state.done ? ' sent' : ' failed');
    document.dispatchEvent(new CustomEvent('sg:outcome', { detail }));
  }

  compose.elements.message.addEventListener('input', (event) => event.target.setCustomValidity(''));
  for (const form of [compose, resumeForm]) {
    form.addEventListener('submit', submit);
    form.querySelector('.form-done').addEventListener('click', () => form.closest('dialog').close());
  }
})();
