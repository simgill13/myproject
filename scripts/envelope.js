/* Layered airmail stationery for the contact section. */
(() => {
  let instance = 0;
  function linear(id, colors, dir = [0, 0, 1, 1]) {
    const [x1, y1, x2, y2] = dir;
    return `<linearGradient id="@-${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
      ${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c.startsWith('#') ? c : 'var(--sgmail-' + c + ')'}"/>`).join('')}
    </linearGradient>`;
  }

  function layer(name, content) {
    return `<span class="sgmail-layer sgmail-${name}"><svg aria-hidden="true" focusable="false" viewBox="0 0 900 900" xmlns="http://www.w3.org/2000/svg">${content}</svg></span>`;
  }

  const back = layer(
    'back',
    `
    <defs>
      ${linear('depth', ['high', 'low', 'edge', 'low', 'edge'])}
      ${linear('inside', ['edge', 'fold', 'mid', 'low'], [0, 0, 0, 1])}
      ${linear('flap', ['mid', 'high', 'mid', 'low'], [0, 0, 0, 1])}
      ${linear('foil', ['b', 'rim', 'a', 'b', 'a', 'rim', 'b'], [0, 0, 1, 0.3])}
      <filter id="@-grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="3" stitchTiles="stitch"/>
        <feColorMatrix type="saturate" values="0"/>
      </filter>
      <filter id="@-shadow" x="-60%" y="-60%" width="220%" height="240%">
        <feGaussianBlur stdDeviation="21"/>
      </filter>
      <filter id="@-blur" x="-30%" y="-30%" width="160%" height="180%">
        <feGaussianBlur stdDeviation="7"/>
      </filter>
    </defs>
    <rect x="31" y="360" width="845" height="512" rx="30" fill="var(--sgmail-shadow)" filter="url(#@-shadow)"/>
    <rect x="0" y="326" width="900" height="530" rx="23" fill="url(#@-depth)"/>
    <rect x="1" y="326" width="898" height="522" rx="22" fill="url(#@-inside)"/>
  `
  );
  const flap = layer(
    'flap',
    `
    <path d="M5 340 Q8 327 25 317 L425 79 Q450 63 475 79 L875 317 Q892 327 895 340Z" fill="url(#@-flap)" stroke="var(--sgmail-high)" stroke-width="3"/>
    <path d="M39 327 L431 94 Q450 83 469 94 L861 327" fill="none" stroke="url(#@-foil)" stroke-width="3"/>
    <path d="M70 326 L437 110 Q450 101 463 110 L830 326Z" fill="var(--sgmail-fold)"/>
    <path d="M50 295 L450 200 855 295V335H50Z" fill="#000" opacity=".33" filter="url(#@-blur)"/>
  `
  );

  const note = layer(
    'note',
    `
    <defs>
      ${linear('paper', ['#ffffff', '#f7f7f3', '#c7d2dc'], [0, 0, 0.18, 1])}
      ${linear('sky', ['c', 'b', 'a'], [0, 0, 0, 1])}
      <mask id="@-teeth">
        <rect width="122" height="146" fill="white"/>
        <rect width="122" height="146" fill="none" stroke="black" stroke-width="7" stroke-dasharray=".1 10" stroke-linecap="round"/>
      </mask>
      <path id="@-top" d="M-51 0 A51 51 0 1 1 51 0"/>
      <path id="@-bottom" d="M-65 0 A65 65 0 0 0 65 0"/>
    </defs>
    <rect x="44" y="149" width="814" height="505" rx="11" fill="#000" opacity=".42" filter="url(#@-blur)"/>
    <rect x="46" y="143" width="808" height="505" rx="10" fill="#98a4ad"/>
    <rect x="46" y="139" width="808" height="505" rx="10" fill="url(#@-paper)" stroke="white" stroke-width="2"/>
    <rect x="49" y="141" width="802" height="496" filter="url(#@-grain)" opacity=".16"/>
    <rect x="66" y="160" width="768" height="461" rx="3" fill="none" stroke="#34475b" stroke-opacity=".23" stroke-width="1.5"/>
    <g transform="translate(112 219) rotate(-4)" stroke="#102942" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <!-- Hand-lettered wordmark. -->
      <path stroke-width="5" d="
        M80 34 C115 -4 58 -1 24 23 C-20 55 89 44 72 75 C58 98 -7 106 4 81 C8 72 29 66 43 70
        M77 67 C92 63 103 46 101 48 C94 62 76 88 112 64 L128 45 L112 76
        C133 50 159 33 139 68 C171 34 180 36 168 56 C148 88 182 63 196 55
        M294 32 C325 -9 253 -2 219 45 C189 88 240 94 281 51 L289 40
        C281 84 217 146 212 110 C208 83 279 48 309 48
        M324 44 C315 58 297 87 339 59 C359 45 385 -1 365 12 C347 23 320 93 359 66
        C383 51 416 -3 389 12 C368 27 352 86 392 65 C402 60 410 57 420 56"/>
      <path stroke-width="6" d="M107 32l2-3 M330 29l2-3"/>
      <path stroke-width="2.4" d="M42 107 Q244 59 435 80"/>
    </g>
    <path d="M115 354 H537 M115 382 H672 M115 410 H633 M115 438 H448" stroke="#627287" stroke-width="3" opacity=".26" fill="none"/>
    <!-- A perforated Pacific coast stamp and its cancellation. -->
    <g transform="translate(689 174) rotate(5 61 73)">
      <rect x="2" y="2" width="122" height="146" fill="#1f2e49" opacity=".26" stroke="#102035" stroke-width="1" stroke-dasharray="4 6"/>
      <g mask="url(#@-teeth)">
        <rect width="122" height="146" fill="#fffef9"/>
        <rect x="10" y="10" width="102" height="126" fill="url(#@-sky)"/>
        <circle cx="77" cy="48" r="19" fill="#fff8d9"/>
        <path d="M10 77 L37 40 65 74 83 62 112 91V100H10Z" fill="var(--sgmail-b)"/>
        <path d="M22 61 L37 40 54 61 37 51 33 56 32 52Z" fill="#d9f3f6"/>
        <path d="M10 65 L35 80 55 59 78 79 112 53V97H10Z" fill="var(--sgmail-c)"/>
        <path d="M10 100 H112 M26 106 H97 M23 111 H70 M60 116 H111" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
        <path d="M10 83 Q50 97 62 111 L112 90V136H10Z" fill="var(--sgmail-c)"/>
        <text x="61" y="130" text-anchor="middle" fill="white" font-size="14" font-family="Arial,sans-serif" font-weight="700" letter-spacing="1">CANADA</text>
      </g>
    </g>
    <g transform="translate(627 262) rotate(-14)" opacity=".77" fill="#1c354f">
      <g stroke="currentColor" color="#1c354f" fill="none">
        <circle r="77" stroke-width="3.5"/><circle r="70" stroke-width="1.8"/><circle r="43" stroke-width="2.5"/>
        <path stroke-width="3" d="${[0, 13, 26, 39].map((y) => `M77 ${y - 19} q24 -12 48 0 t48 0 t35 0`).join(' ')}"/>
      </g>
      <g font-family="Arial,sans-serif" font-weight="700" font-size="17" text-anchor="middle" letter-spacing="1.8">
        <text><textPath href="#@-top" startOffset="50%">NANAIMO</textPath></text>
        <text><textPath href="#@-bottom" startOffset="50%">BC • CANADA</textPath></text>
      </g>
      <path d="M0 -31 L7 -16 14 -20 10 1 20 -10 23 -4 32 -6 29 4 33 6 17 18 19 24 2 21 2 34 -2 34 -2 21 -19 24 -17 18 -33 6 -29 4 -32 -6 -23 -4 -20 -10 -10 1 -14 -20 -7 -16Z"/>
    </g>
  `
  );

  const front = layer(
    'front',
    `
    <defs>
      ${linear('left', ['high', 'mid', 'low'], [0, 0, 0.8, 1])}
      ${linear('right', ['high', 'mid', 'low'], [1, 0.3, 0, 1])}
      ${linear('pocket', ['high', 'mid', 'low'], [0.28, 0, 0.69, 1])}
      <pattern id="@-trim" patternUnits="userSpaceOnUse" width="102" height="14" patternTransform="skewX(-32)">
        <rect width="36" height="14" fill="var(--sgmail-a)"/>
        <rect x="51" width="36" height="14" fill="#f5f8fc" opacity=".79"/>
      </pattern>
      <clipPath id="@-outline">
        <path d="M2 345 Q3 326 22 337 L450 568 878 337 Q897 326 898 345 V823 Q898 846 875 846 H25 Q2 846 2 823Z"/>
      </clipPath>
    </defs>
    <path d="M24 331 L450 560 876 331 V614 H24Z" fill="none" stroke="#0b1622" opacity=".52" stroke-width="18" filter="url(#@-blur)"/>
    <g clip-path="url(#@-outline)">
      <path d="M0 321 L525 603 0 860Z" fill="url(#@-left)"/>
      <path d="M900 321 L375 603 900 860Z" fill="url(#@-right)"/>
      <path d="M-10 328 L451 577 910 328" fill="none" stroke="#fff" opacity=".35" stroke-width="2"/>
      <path d="M0 839 L422 533 Q450 514 478 533 L900 839" fill="var(--sgmail-edge)" stroke="var(--sgmail-edge)" opacity=".57" stroke-width="19" filter="url(#@-blur)"/>
      <path d="M-8 846 L422 543 Q450 523 478 543 L908 846 V861H-8Z" fill="url(#@-pocket)" stroke="var(--sgmail-high)" stroke-width="4"/>
      <path d="M7 839 L423 545 Q450 525 477 545 L893 839" fill="none" stroke="white" opacity=".35" stroke-width="2"/>
      <path d="M49 827 L423 562 Q450 542 477 562 L851 827" fill="none" stroke="url(#@-foil)" opacity=".5" stroke-width="2"/>
      <path d="M13 336 V819 Q13 836 28 836H872 Q887 836 887 819 V336" fill="none" stroke="url(#@-foil)" stroke-width="2" opacity=".6"/>
      <rect x="47" y="807" width="806" height="14" fill="url(#@-trim)" rx="1.5"/>
      <rect width="900" height="525" y="325" filter="url(#@-grain)" opacity=".13"/>
      <circle cx="452" cy="596" r="89" fill="#010817" opacity=".64" filter="url(#@-blur)"/>
    </g>
    <path d="M1 348 Q1 324 24 337 L448 566 876 337 Q899 324 899 348" stroke="var(--sgmail-high)" stroke-width="3" fill="none"/>
  `
  );

  const seal = layer(
    'seal',
    `
    <defs>
      ${linear('seal-rim', ['b', 'rim', 'a', 'b', 'c', 'a', 'rim', 'b'])}
      ${linear('seal-core', ['a', 'rim', 'a', 'b'], [0.08, 0, 0.95, 1])}
      <linearGradient id="@-glint" x1="0" y1="0" x2="1" y2=".7">
        <stop offset=".2" stop-color="white" stop-opacity="0"/>
        <stop offset=".41" stop-color="white"/>
        <stop offset=".5" stop-color="white" stop-opacity="0"/>
      </linearGradient>
      <path id="@-mark" d="M-6 -18 C-15 -27 -37 -25 -37 -12 C-37 1 -8 -4 -8 11 C-8 25 -31 27 -40 16 M38 -15 A22 22 0 1 0 38 15 V1 H23" stroke-linecap="round" stroke-width="8" stroke-linejoin="round" fill="none"/>
    </defs>
    <g transform="translate(450 584) rotate(2)">
      <circle r="90" cy="7" fill="var(--sgmail-c)"/>
      <circle r="89" fill="url(#@-seal-rim)" stroke="var(--sgmail-b)" stroke-width="2"/>
      <circle r="81" fill="none" stroke="var(--sgmail-c)" stroke-width="7" stroke-dasharray="1.8 4" opacity=".66"/>
      <circle r="73" fill="url(#@-seal-core)" stroke="var(--sgmail-c)" stroke-width="2.5"/>
      <circle r="69" fill="none" stroke="var(--sgmail-rim)" stroke-width="2"/>
      <circle r="60" fill="none" stroke="var(--sgmail-ink)" stroke-opacity=".58" stroke-width="1.8"/>
      <circle r="72" filter="url(#@-grain)" opacity=".075"/>
      <use href="#@-mark" y="2.3" stroke="var(--sgmail-rim)"/>
      <use href="#@-mark" stroke="var(--sgmail-ink)"/>
      <circle r="89" fill="url(#@-glint)" class="sgmail-glint"/>
    </g>
  `
  );

  window.mountEnvelope = function mountEnvelope(container, onCompose) {
    const root = document.createElement('button');
    root.className = 'sgmail-root';
    root.type = 'button';
    root.setAttribute('aria-label', 'Write an email to Sim Gill');
    root.innerHTML = `<span class="sgmail-stage" aria-hidden="true">
      <span class="sgmail-ground"></span>
      <span class="sgmail-scene"><span class="sgmail-model">
        ${back}${flap}${note}${front}${seal}
      </span></span></span>`.replaceAll('@-', 'sgmail-' + ++instance + '-');
    container.appendChild(root);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let paused = false;
    function size() {
      const width = Math.min(root.clientWidth * 0.83, root.clientHeight * 0.92);
      root.style.setProperty('--sgmail-size', width + 'px');
      root.style.setProperty('--sgmail-distance', width * 2.8 + 'px');
    }
    function tilt(event) {
      if (paused || event.pointerType === 'touch') return;
      root.classList.add('sgmail-active');
      if (reduced.matches) return;
      const r = root.getBoundingClientRect();
      const x = (event.clientX - r.left) / r.width;
      const y = (event.clientY - r.top) / r.height;
      root.style.setProperty('--sgmail-rx', 16 - y * 20 + 'deg');
      root.style.setProperty('--sgmail-ry', x * 36 - 21 + 'deg');
    }
    function reset() {
      root.classList.remove('sgmail-active');
      root.style.removeProperty('--sgmail-rx');
      root.style.removeProperty('--sgmail-ry');
    }
    function compose() {
      onCompose();
    }
    const resize = new ResizeObserver(size);
    resize.observe(root);
    size();
    root.addEventListener('click', compose);
    root.addEventListener('pointermove', tilt);
    root.addEventListener('pointerleave', reset);
    root.addEventListener('pointercancel', reset);
    return {
      setPaused(value) {
        paused = !!value;
        root.classList.toggle('sgmail-paused', paused);
        if (paused) reset();
      },
      dispose() {
        resize.disconnect();
        root.removeEventListener('click', compose);
        root.removeEventListener('pointermove', tilt);
        root.removeEventListener('pointerleave', reset);
        root.removeEventListener('pointercancel', reset);
        root.remove();
      },
    };
  };
})();
