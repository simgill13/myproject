var prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

(async function () {
  // Skip the animated background for reduced-motion users and small screens
  if (prefersReducedMotion || window.innerWidth <= 768) return;
  if (typeof tsParticles === 'undefined') return;
  if (typeof loadSlim === 'function') {
    await loadSlim(tsParticles);
  }

  // Reduce particle count on mobile for better performance and readability
  var isMobile = window.innerWidth <= 1024;
  var particleCount = isMobile ? 40 : 80;
  var linkDistance = isMobile ? 120 : 140;
  
  await tsParticles.load({
    id: 'particles-js',
    options: {
      fpsLimit: 60,
      background: { color: 'transparent' },
      particles: {
        number: { value: particleCount, density: { enable: true, area: 900 } },
        color: { value: ['#ffffff', '#08fdd8', '#73fbd9'] },
        shape: { type: 'circle' },
        opacity: { value: { min: 0.3, max: 0.7 } },
        size: { value: { min: 1, max: 2.6 } },
        links: {
          enable: true,
          distance: linkDistance,
          color: '#ffffff',
          opacity: 0.35,
          width: 1
        },
        move: {
          enable: true,
          speed: 1.1,
          direction: 'none',
          outModes: { default: 'out' }
        }
      },
      interactivity: {
        detectsOn: 'window',
        events: {
          onHover: {
            enable: true,
            mode: ['grab', 'bubble'],
            parallax: { enable: true, force: 30, smooth: 12 }
          },
          onClick: { enable: true, mode: 'push' },
          resize: true
        },
        modes: {
          grab: { distance: 160, links: { opacity: 0.8 } },
          bubble: { distance: 180, size: 4.5, duration: 0.4, opacity: 1 },
          repulse: { distance: 100, duration: 0.4 },
          push: { quantity: 4 }
        }
      },
      detectRetina: true
    }
  });
})();

function clicks(){

  $('#homeid').click(function() {
    $(".fa-home").css({"color": "#00FFD7"})
    $(".fa-user-secret").css({"color": "#8d8d8d"})
    $(".fa-code").css({"color": "#8d8d8d"})
    $(".fa-picture-o").css({"color": "#8d8d8d"})
    $(".fa-envelope-o").css({"color": "#8d8d8d"})

    $('#homesection').removeClass('hidden')
    $('#aboutsection').addClass('hidden')
    $('#skillssection').addClass('hidden')
    $('#worksection').addClass('hidden')
    $('#contactsection').addClass('hidden')

  }) 
  $('#aboutid').click(function() {
    $(".fa-home").css({"color": "#8d8d8d"})
    $(".fa-user-secret").css({"color": "#00FFD7"})
    $(".fa-code").css({"color": "#8d8d8d"})
    $(".fa-picture-o").css({"color": "#8d8d8d"})
    $(".fa-envelope-o").css({"color": "#8d8d8d"})

    $('#aboutsection').removeClass('hidden')
    $('#homesection').addClass('hidden')
    $('#skillssection').addClass('hidden')
    $('#worksection').addClass('hidden')
    $('#contactsection').addClass('hidden')
  })
  $('#skillsid').click(function() {
    $(".fa-home").css({"color": "#8d8d8d"})
    $(".fa-user-secret").css({"color": "#8d8d8d"})
    $(".fa-code").css({"color": "#00FFD7"})
    $(".fa-picture-o").css({"color": "#8d8d8d"})
    $(".fa-envelope-o").css({"color": "#8d8d8d"})

    $('#skillssection').removeClass('hidden')
    $('#homesection').addClass('hidden')
    $('#aboutsection').addClass('hidden')
    $('#worksection').addClass('hidden')
    $('#contactsection').addClass('hidden')
  })
  $('#workiconid').click(function() {
     
    $(".fa-home").css({"color": "#8d8d8d"})
    $(".fa-user-secret").css({"color": "#8d8d8d"})
    $(".fa-code").css({"color": "#8d8d8d"})
    $(".fa-picture-o").css({"color": "#00FFD7"})
    $(".fa-envelope-o").css({"color": "#8d8d8d"})

    $('#worksection').removeClass('hidden')
    $('#homesection').addClass('hidden')
    $('#aboutsection').addClass('hidden')
    $('#skillssection').addClass('hidden')
    $('#contactsection').addClass('hidden')
  })
  $('#contactid').click(function() {
    $(".fa-home").css({"color": "#8d8d8d"})
    $(".fa-user-secret").css({"color": "#8d8d8d"})
    $(".fa-code").css({"color": "#8d8d8d"})
    $(".fa-picture-o").css({"color": "#8d8d8d"})
    $(".fa-envelope-o").css({"color": "#00FFD7"})

    $('#contactsection').removeClass('hidden')
    $('#homesection').addClass('hidden')
    $('#aboutsection').addClass('hidden')
    $('#skillssection').addClass('hidden')
    $('#worksection').addClass('hidden')
  })

 $('#btnanimation').click(function() {
    $(".fa-home").css({"color": "#8d8d8d"})
    $(".fa-user-secret").css({"color": "#8d8d8d"})
    $(".fa-code").css({"color": "#8d8d8d"})
    $(".fa-picture-o").css({"color": "#8d8d8d"})
    $(".fa-envelope-o").css({"color": "#00FFD7"})

    $('#contactsection').removeClass('hidden')
    $('#homesection').addClass('hidden')
    $('#aboutsection').addClass('hidden')
    $('#skillssection').addClass('hidden')
    $('#worksection').addClass('hidden')
  })


}
  

function zindex(){
  $(".slide-in").css({"z-index": "0"})
  $('#homeid,#aboutid,#skillsid,#workiconid,#contactid,#btnanimation').css({"pointer-events": "auto"})      
  
}
function slideBack(){ 
 $('.slide-in').toggleClass('show');
 setTimeout(zindex, 1000);
}


function slide(){
  $('#homeid,#aboutid,#skillsid,#workiconid,#contactid,#btnanimation').click(function() {
    var clicked = $(this).attr('id');
    if($('#'+clicked).hasClass('active') === true){
      $('#'+clicked).addClass('activeColor')
      $(".slide-in").css({"z-index": "9"})
      $('.slide-in').toggleClass('show');
      $('#homeid,#aboutid,#skillsid,#workiconid,#contactid,#btnanimation').css({"pointer-events": "none"})      
      setTimeout(slideBack, 3000);
    }
  })    
}

function active(){

         

  $('#homeid,#aboutid,#skillsid,#workiconid,#contactid,#btnanimation').click(function() {
    var selectedicon = $(this).attr('id');
    var array= ['homeid','aboutid','skillsid','workiconid','contactid','btnanimation']
    if(selectedicon){
      for (var i = 0; i <array.length; i++) {
        if(array[i] === selectedicon){
          $('#'+array[i]).addClass('active');
          var spliced = array.splice(i, 1); 
        }
      }
      for (var i = 0; i< array.length; i++) {
        $('#'+array[i]).removeClass('active');
      }
      // Keep aria-current in sync for assistive tech (Contact CTA maps to the contact nav button)
      $('#homeid,#aboutid,#skillsid,#workiconid,#contactid').removeAttr('aria-current');
      var currentNavId = selectedicon === 'btnanimation' ? 'contactid' : selectedicon;
      $('#' + currentNavId).attr('aria-current', 'page');
    }
  })    
}


active()
slide()
clicks()


function getClientContext() {
  var nav = navigator || {};
  var scr = screen || {};
  var navStart = (performance && performance.timing && performance.timing.navigationStart) || Date.now();
  var timeOnPage = Math.round((Date.now() - navStart) / 1000);
  var referrer = '';
  try {
    if (document.referrer) referrer = new URL(document.referrer).hostname;
  } catch { /* A missing or malformed referrer shouldn't block a contact request. */ }
  var intl = (Intl && Intl.DateTimeFormat) ? Intl.DateTimeFormat().resolvedOptions() : {};

  return {
    browser_userAgent: nav.userAgent || '',
    browser_language: nav.language || '',
    browser_platform: nav.platform || '',
    browser_cores: nav.hardwareConcurrency || '',
    screen_size: (scr.width || '?') + 'x' + (scr.height || '?'),
    viewport_size: window.innerWidth + 'x' + window.innerHeight,
    pixel_ratio: window.devicePixelRatio || 1,
    color_scheme: window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
    timezone: intl.timeZone || '',
    locale: intl.locale || '',
    local_time: new Date().toString(),
    page_url: location.origin + location.pathname,
    referrer: referrer || 'direct or unknown',
    time_on_page_seconds: timeOnPage
  };
}

// ipapi.co lookup is shared page-wide: the hero globe (globe.js), the contact
// form and session tracking all reuse one in-flight/cached response instead of
// double-calling. A failed lookup is NOT cached, so a later caller may retry once.
var sgGeoPromise = null;
function fetchIpGeo() {
  if (!sgGeoPromise) {
    sgGeoPromise = $.ajax({
      url: 'https://ipapi.co/json/',
      dataType: 'json',
      timeout: 3000
    }).then(function(d) {
      return {
        geo_ip: d.ip || '',
        geo_city: d.city || '',
        geo_region: d.region || '',
        geo_country: d.country_name || '',
        geo_country_code: d.country_code || '',
        geo_postal: d.postal || '',
        geo_isp: d.org || '',
        geo_latitude: d.latitude || '',
        geo_longitude: d.longitude || '',
        geo_timezone: d.timezone || ''
      };
    });
    sgGeoPromise.then(null, function() { sgGeoPromise = null; });
  }
  return sgGeoPromise;
}
window.sgFetchGeo = fetchIpGeo;

// Keep the form flow independent of the optional visit report.
function reportOutcome(label) {
  document.dispatchEvent(new CustomEvent('sg:outcome', { detail: label }));
}

// FormSubmit can return a rejection in a successful HTTP response.
function formAccepted(response) {
  return response && (response.success === true || response.success === 'true');
}

function submitForm($form, extraData) {
  var $btn = $('#sendtextbtnid');
  var $status = $('#formStatus');
  var data = $form.serializeArray();

  function failed() {
    reportOutcome('Contact failed');
    $btn.text('Send').prop('disabled', false);
    $status.css('color', '#ff6b6b').text('Something went wrong. Please try again or email simgill89@gmail.com.').show();
  }

  Object.keys(extraData).forEach(function(k) {
    data.push({ name: k, value: extraData[k] });
  });

  $.ajax({
    type: 'POST',
    url: $form.attr('action'),
    data: $.param(data),
    dataType: 'json',
    headers: { 'Accept': 'application/json' },
    success: function(response) {
      if (!formAccepted(response)) return failed();
      reportOutcome('Contact sent');
      $btn.text('Send').prop('disabled', false);
      $form[0].reset();
      $status.css('color', '#08fdd8').text('Thanks! Your message was sent.').show();
    },
    error: failed
  });
}

$('#contactForm').on('submit', function(e) {
  e.preventDefault();

  var $form = $(this);
  var $btn = $('#sendtextbtnid');
  var $status = $('#formStatus');

  $btn.text('Sending...').prop('disabled', true);
  $status.hide();

  var ctx = getClientContext();

  fetchIpGeo()
    .then(function(geo) {
      submitForm($form, $.extend({}, ctx, geo));
    }, function() {
      submitForm($form, ctx);
    });
});




/* ==========================================================
   Engagement layer: typing intro, counters, scroll reveal,
   magnetic nav. Vanilla JS with light jQuery interop.
   ========================================================== */

(function () {
  var typingPlayed = false;
  var keywordTimer = null;

  /* HTML-aware tokenizer: splits a string into a stream of tags / entities /
     individual characters so we can render tags atomically (no half-tags). */
  function tokenizeHtml(html) {
    var tokens = [];
    var i = 0;
    while (i < html.length) {
      var ch = html[i];
      if (ch === '<') {
        var end = html.indexOf('>', i);
        if (end === -1) { tokens.push({ kind: 'text', value: ch }); i++; continue; }
        tokens.push({ kind: 'tag', value: html.slice(i, end + 1) });
        i = end + 1;
      } else if (ch === '&') {
        var semi = html.indexOf(';', i);
        if (semi !== -1 && semi - i <= 7) {
          tokens.push({ kind: 'text', value: html.slice(i, semi + 1) });
          i = semi + 1;
        } else {
          tokens.push({ kind: 'text', value: ch }); i++;
        }
      } else {
        tokens.push({ kind: 'text', value: ch });
        i++;
      }
    }
    return tokens;
  }

  /* LLM-style chunked streaming: variable chunk size and occasional micro-pauses */
  function typeLine(el, html, baseSpeed) {
    return new Promise(function (resolve) {
      el.classList.add('is-typing');
      var tokens = tokenizeHtml(html);
      var rendered = '';
      var idx = 0;
      function step() {
        if (idx >= tokens.length) {
          el.classList.remove('is-typing');
          resolve();
          return;
        }
        // Stream 1-3 text chars per tick to mimic LLM token streaming
        var chunkSize = 1 + Math.floor(Math.random() * 3);
        var consumed = 0;
        while (idx < tokens.length && (tokens[idx].kind === 'tag' || consumed < chunkSize)) {
          rendered += tokens[idx].value;
          if (tokens[idx].kind === 'text') consumed++;
          idx++;
        }
        el.innerHTML = rendered + '<span class="typing-cursor"></span>';
        var delay = baseSpeed + Math.random() * baseSpeed;
        if (Math.random() < 0.06) delay += 220;
        setTimeout(step, delay);
      }
      step();
    });
  }

  /* "Thinking" dots — quick AI-loading idiom shown before the first line */
  function showThinkingDots(el, ms) {
    return new Promise(function (resolve) {
      el.innerHTML = '<span class="thinking-dot"></span><span class="thinking-dot"></span><span class="thinking-dot"></span>';
      setTimeout(function () { el.innerHTML = ''; resolve(); }, ms);
    });
  }

  function runTypingIntro() {
    if (typingPlayed) return;
    typingPlayed = true;
    if (prefersReducedMotion) { showFinalText(); return; }
    var lines = Array.prototype.slice.call(document.querySelectorAll('#homesection .typing-line'));
    if (!lines.length) return;
    lines.forEach(function (l) { l.innerHTML = ''; });
    showThinkingDots(lines[0], 650).then(function () {
      (function next(idx) {
        if (idx >= lines.length) {
          var last = lines[lines.length - 1];
          last.innerHTML = last.getAttribute('data-typed') + '<span class="typing-cursor steady"></span>';
          startFloatingKeywords();
          return;
        }
        var el = lines[idx];
        var html = el.getAttribute('data-typed') || '';
        typeLine(el, html, 22).then(function () {
          el.innerHTML = html;
          next(idx + 1);
        });
      })(0);
    });
  }

  function showFinalText() {
    typingPlayed = true;
    var lines = document.querySelectorAll('#homesection .typing-line');
    lines.forEach(function (el) {
      el.innerHTML = el.getAttribute('data-typed') || '';
    });
    if (lines.length) {
      lines[lines.length - 1].innerHTML += '<span class="typing-cursor steady"></span>';
    }
    startFloatingKeywords();
  }

  /* Floating AI keywords drifting up in the home section background */
  var AI_KEYWORDS = [
    'GPT-4', 'RAG', 'embeddings', 'vector', 'LLM', 'tokens',
    'transformer', 'attention', 'inference', 'prompt',
    'fine-tune', 'context', 'agent', 'OpenAI', 'TensorFlow', 'PyTorch'
  ];

  function spawnKeyword() {
    var home = document.getElementById('homesection');
    if (!home || home.classList.contains('hidden')) return;
    var span = document.createElement('span');
    span.className = 'ai-keyword';
    span.textContent = AI_KEYWORDS[Math.floor(Math.random() * AI_KEYWORDS.length)];
    span.style.left = (40 + Math.random() * 55) + '%';
    span.style.bottom = (Math.random() * 30) + '%';
    span.style.fontSize = (11 + Math.random() * 4) + 'px';
    span.style.animationDuration = (9 + Math.random() * 7) + 's';
    home.appendChild(span);
    setTimeout(function () { span.remove(); }, 16000);
  }

  function startFloatingKeywords() {
    if (keywordTimer || prefersReducedMotion) return;
    keywordTimer = setInterval(spawnKeyword, 2200);
  }

  /* Counters --------------------------------------------------------- */

  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

  function animateCounter(el) {
    if (el.dataset.done === '1') return;
    el.dataset.done = '1';
    var target = parseFloat(el.getAttribute('data-target')) || 0;
    var prefix = el.getAttribute('data-prefix') || '';
    var suffix = el.getAttribute('data-suffix') || '';
    var duration = 1400;
    var start = performance.now();
    function tick(now) {
      var p = Math.min(1, (now - start) / duration);
      var v = Math.round(target * easeOutCubic(p));
      el.textContent = prefix + v + suffix;
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function triggerCountersIfWorkVisible() {
    var work = document.getElementById('worksection');
    if (!work || work.classList.contains('hidden')) return;
    document.querySelectorAll('#worksection .stat-num').forEach(animateCounter);
  }

  /* Scroll reveal --------------------------------------------------- */

  function setupScrollReveal() {
    var els = document.querySelectorAll('.projectholder');
    if (!('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('revealed'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  /* Magnetic nav icons ---------------------------------------------- */

  function setupMagneticNav() {
    if (prefersReducedMotion) return;
    var holders = document.querySelectorAll('.middle > button');
    holders.forEach(function (holder) {
      var icon = holder.querySelector('i');
      if (!icon) return;
      icon.classList.add('magnetic-icon');
      holder.addEventListener('mousemove', function (e) {
        var r = holder.getBoundingClientRect();
        var x = e.clientX - r.left - r.width / 2;
        var y = e.clientY - r.top - r.height / 2;
        icon.style.transform = 'translate(' + (x * 0.45) + 'px,' + (y * 0.45) + 'px)';
      });
      holder.addEventListener('mouseleave', function () {
        icon.style.transform = '';
      });
    });
  }

  /* Wire-up --------------------------------------------------------- */

  $(window).on('load', function () {
    setTimeout(runTypingIntro, 400);
    setupScrollReveal();
    setupMagneticNav();
  });

  // Re-trigger counters whenever the work section becomes visible
  $('#workiconid').on('click', function () {
    setTimeout(triggerCountersIfWorkVisible, 400);
  });

  // Skip typing if user navigates away mid-intro and back
  $('#aboutid, #skillsid, #workiconid, #contactid').on('click', function () {
    if (!typingPlayed) showFinalText();
  });

})();


/* ==========================================================
   Modal Handling & Form Tracking
   ========================================================== */

(function() {
  // Modal management
  var resumeModal = document.getElementById('resumeModal');
  var bookChatModal = document.getElementById('bookChatModal');
  var resumeBtn = document.getElementById('resumeBtn');
  var bookChatBtn = document.getElementById('bookChatBtn');
  
  // Open modals
  if (resumeBtn) {
    resumeBtn.addEventListener('click', function() {
      resumeModal.classList.add('active');
      resumeModal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    });
  }
  
  if (bookChatBtn) {
    bookChatBtn.addEventListener('click', function() {
      bookChatModal.classList.add('active');
      bookChatModal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    });
  }
  
  // Close modals
  function closeModal(modal) {
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }
  
  // Close on X button or overlay click
  [resumeModal, bookChatModal].forEach(function(modal) {
    if (!modal) return;
    
    var closeBtn = modal.querySelector('.modal-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', function() {
        closeModal(modal);
      });
    }
    
    modal.addEventListener('click', function(e) {
      if (e.target === modal) {
        closeModal(modal);
      }
    });
  });
  
  // ESC key to close
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      if (resumeModal && resumeModal.classList.contains('active')) {
        closeModal(resumeModal);
      }
      if (bookChatModal && bookChatModal.classList.contains('active')) {
        closeModal(bookChatModal);
      }
    }
  });
  
  // Resume form submission
  var resumeForm = document.getElementById('resumeForm');
  if (resumeForm) {
    resumeForm.addEventListener('submit', function(e) {
      e.preventDefault();
      
      var resumePath = 'Sim-Gill-Resume.pdf';
      
      // Check if actual resume exists, otherwise show message
      fetch(resumePath, { method: 'HEAD' })
        .then(function(response) {
          if (response.ok) {
            // Resume exists, trigger download
            var link = document.createElement('a');
            link.href = resumePath;
            link.download = 'Sim-Gill-Resume.pdf';
            document.body.appendChild(link);
            link.click();
            reportOutcome('Resume download started');
            document.body.removeChild(link);
            
            closeModal(resumeModal);
            resumeForm.reset();
          } else {
            throw new Error('Resume unavailable');
          }
        })
        .catch(function() {
          reportOutcome('Resume unavailable');
          alert('The resume is unavailable right now. Please try again or contact Sim.');
          closeModal(resumeModal);
          resumeForm.reset();
        });
    });
  }
  
  // Book chat form submission
  var bookChatForm = document.getElementById('bookChatForm');
  if (bookChatForm) {
    bookChatForm.addEventListener('submit', function(e) {
      e.preventDefault();
      
      var submitBtn = bookChatForm.querySelector('.modal-submit-btn');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';
      
      var name = document.getElementById('chatName').value;
      var email = document.getElementById('chatEmail').value;
      var company = document.getElementById('chatCompany').value || 'not provided';
      var message = document.getElementById('chatMessage').value || 'no message';
      
      function failed() {
        reportOutcome('Chat request failed');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Request Chat';
        alert('Your chat request could not be sent. Please try again or contact Sim.');
      }

      // Send immediate email to Simran with chat request
      var emailData = {
        _subject: '📅 Chat Request from ' + name + ' (' + company + ')',
        _template: 'table',
        _captcha: 'false',
        name: name,
        email: email,
        company: company,
        message: message,
        request_type: 'book_chat',
        timestamp: new Date().toString()
      };
      
      $.ajax({
        type: 'POST',
        url: 'https://formsubmit.co/ajax/simgill89@gmail.com',
        data: $.param(emailData),
        dataType: 'json',
        headers: { 'Accept': 'application/json' },
        success: function(response) {
          if (!formAccepted(response)) return failed();
          reportOutcome('Chat request sent');
          // Show confirmation
          bookChatForm.style.display = 'none';
          document.getElementById('bookChatConfirmation').style.display = 'block';
          
          setTimeout(function() {
            closeModal(bookChatModal);
            bookChatForm.style.display = 'block';
            document.getElementById('bookChatConfirmation').style.display = 'none';
            bookChatForm.reset();
            submitBtn.disabled = false;
            submitBtn.textContent = 'Request Chat';
          }, 3000);
        },
        error: failed
      });
    });
  }
})();
