/* ==========================================================
   Hero globe: lazy Three.js Earth that geolocates the visitor
   (shared ipapi.co lookup from app.js -> timezone estimate ->
   slow rotation) and zooms to their area. Decorative only.
   Texture: assets/earth-duotone.jpg — site-palette duotone baked
   from NASA Visible Earth "Blue Marble" + land/ocean mask
   (public domain sources), 1600x800.
   three.js r187 (MIT) vendored in vendor/.
   ========================================================== */
(function () {
  'use strict';

  var debug = {
    state: 'boot',          // boot | full-view | zooming | zoomed | static | no-geo | error
    geoSource: null,        // ipapi | timezone | tz-offset | none
    lat: null,
    lng: null,
    city: null,
    zoomDone: false,
    reducedMotion: false,
    error: null
  };
  window.__globeDebug = debug;

  var reducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  debug.reducedMotion = !!reducedMotion;

  /* IANA timezone -> representative [lat, lng]. Compact table of common
     zones; anything missing falls through to a UTC-offset estimate. */
  var TZ_COORDS = {
    'America/Vancouver': [49.28, -123.12], 'America/Los_Angeles': [34.05, -118.24],
    'America/Tijuana': [32.51, -117.03], 'America/Edmonton': [53.55, -113.49],
    'America/Denver': [39.74, -104.99], 'America/Phoenix': [33.45, -112.07],
    'America/Chicago': [41.88, -87.63], 'America/Winnipeg': [49.90, -97.14],
    'America/Regina': [50.45, -104.62], 'America/Mexico_City': [19.43, -99.13],
    'America/New_York': [40.71, -74.00], 'America/Toronto': [43.65, -79.38],
    'America/Montreal': [45.50, -73.57], 'America/Halifax': [44.65, -63.57],
    'America/St_Johns': [47.56, -52.71], 'America/Anchorage': [61.22, -149.90],
    'Pacific/Honolulu': [21.31, -157.86], 'America/Sao_Paulo': [-23.55, -46.63],
    'America/Santiago': [-33.45, -70.67], 'America/Lima': [-12.05, -77.04],
    'America/Bogota': [4.71, -74.07], 'America/Caracas': [10.48, -66.90],
    'America/Argentina/Buenos_Aires': [-34.60, -58.38], 'America/Panama': [8.98, -79.52],
    'America/Costa_Rica': [9.93, -84.08], 'America/Jamaica': [18.00, -76.79],
    'Europe/London': [51.51, -0.13], 'Europe/Dublin': [53.35, -6.26],
    'Europe/Lisbon': [38.72, -9.14], 'Europe/Madrid': [40.42, -3.70],
    'Europe/Paris': [48.86, 2.35], 'Europe/Brussels': [50.85, 4.35],
    'Europe/Amsterdam': [52.37, 4.90], 'Europe/Berlin': [52.52, 13.41],
    'Europe/Zurich': [47.38, 8.54], 'Europe/Vienna': [48.21, 16.37],
    'Europe/Rome': [41.90, 12.50], 'Europe/Stockholm': [59.33, 18.07],
    'Europe/Oslo': [59.91, 10.75], 'Europe/Copenhagen': [55.68, 12.57],
    'Europe/Helsinki': [60.17, 24.94], 'Europe/Warsaw': [52.23, 21.01],
    'Europe/Prague': [50.08, 14.44], 'Europe/Budapest': [47.50, 19.04],
    'Europe/Athens': [37.98, 23.73], 'Europe/Istanbul': [41.01, 28.98],
    'Europe/Kyiv': [50.45, 30.52], 'Europe/Moscow': [55.76, 37.62],
    'Africa/Cairo': [30.04, 31.24], 'Africa/Lagos': [6.52, 3.38],
    'Africa/Nairobi': [-1.29, 36.82], 'Africa/Johannesburg': [-26.20, 28.05],
    'Africa/Casablanca': [33.57, -7.59], 'Asia/Dubai': [25.20, 55.27],
    'Asia/Riyadh': [24.71, 46.68], 'Asia/Qatar': [25.29, 51.53],
    'Asia/Jerusalem': [31.77, 35.21], 'Asia/Tehran': [35.69, 51.39],
    'Asia/Karachi': [24.86, 67.00], 'Asia/Kolkata': [19.08, 72.88],
    'Asia/Dhaka': [23.81, 90.41], 'Asia/Bangkok': [13.76, 100.50],
    'Asia/Ho_Chi_Minh': [10.82, 106.63], 'Asia/Jakarta': [-6.21, 106.85],
    'Asia/Singapore': [1.35, 103.82], 'Asia/Kuala_Lumpur': [3.14, 101.69],
    'Asia/Manila': [14.60, 120.98], 'Asia/Hong_Kong': [22.32, 114.17],
    'Asia/Taipei': [25.03, 121.57], 'Asia/Shanghai': [31.23, 121.47],
    'Asia/Seoul': [37.57, 126.98], 'Asia/Tokyo': [35.68, 139.69],
    'Australia/Perth': [-31.95, 115.86], 'Australia/Darwin': [-12.46, 130.84],
    'Australia/Brisbane': [-27.47, 153.03], 'Australia/Sydney': [-33.87, 151.21],
    'Australia/Melbourne': [-37.81, 144.96], 'Australia/Adelaide': [-34.93, 138.60],
    'Pacific/Auckland': [-36.85, 174.76], 'Pacific/Fiji': [-18.14, 178.44],
    'Pacific/Guam': [13.44, 144.79]
  };

  /* ------- geo resolution: ipapi (shared) -> timezone -> none ------- */

  function fromIpapi() {
    if (typeof window.sgFetchGeo !== 'function') return Promise.reject(new Error('no shared geo'));
    return window.sgFetchGeo().then(function (g) {
      var lat = parseFloat(g && g.geo_latitude);
      var lng = parseFloat(g && g.geo_longitude);
      if (!isFinite(lat) || !isFinite(lng)) throw new Error('no coords in geo response');
      return {
        lat: lat, lng: lng, source: 'ipapi',
        city: [g.geo_city, g.geo_region, g.geo_country_code].filter(Boolean).join(', ') || null
      };
    });
  }

  function fromTimezone() {
    var tz = null;
    try {
      if (window.Intl && Intl.DateTimeFormat) {
        tz = Intl.DateTimeFormat().resolvedOptions().timeZone || null;
      }
    } catch (e) { /* ignore */ }
    if (tz && TZ_COORDS[tz]) {
      var c = TZ_COORDS[tz];
      return { lat: c[0], lng: c[1], source: 'timezone', city: tz.replace(/_/g, ' ') };
    }
    // Bare UTC gives no location signal at all -> caller falls to "none".
    if (!tz || tz === 'UTC' || tz === 'Etc/UTC' || tz === 'Etc/Universal' || tz === 'Etc/Zulu') {
      return null;
    }
    // Last resort: estimate longitude from the UTC offset.
    var offsetMin = new Date().getTimezoneOffset();
    if (typeof offsetMin === 'number' && isFinite(offsetMin)) {
      var lng = Math.max(-180, Math.min(180, -(offsetMin / 60) * 15));
      return { lat: 39, lng: lng, source: 'tz-offset', city: tz ? tz.replace(/_/g, ' ') : null };
    }
    return null;
  }

  function resolveLocation() {
    return fromIpapi().then(function (loc) { return loc; }, function () {
      var tzLoc = fromTimezone();
      return tzLoc || { lat: null, lng: null, source: 'none', city: null };
    });
  }

  /* ------------------------- boot ------------------------- */

  function boot() {
    var container = document.getElementById('globe-container');
    var homeSection = document.getElementById('homesection');
    if (!container || !homeSection) return;

    import('./vendor/three.module.min.js').then(function (THREE) {
      try {
        initScene(THREE, container, homeSection);
      } catch (err) {
        debug.state = 'error';
        debug.error = String(err && err.message || err);
        if (container.parentNode) container.parentNode.removeChild(container);
      }
    }, function (err) {
      debug.state = 'error';
      debug.error = 'three load failed: ' + String(err && err.message || err);
      if (container.parentNode) container.parentNode.removeChild(container);
    });
  }

  function initScene(THREE, container, homeSection) {
    var isSmall = window.innerWidth <= 768;
    var dpr = Math.min(window.devicePixelRatio || 1, isSmall ? 1.5 : 2);

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch (err) {
      debug.state = 'error';
      debug.error = 'webgl unavailable';
      if (container.parentNode) container.parentNode.removeChild(container);
      return;
    }
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);

    var group = new THREE.Group();
    scene.add(group);

    var ambient = new THREE.AmbientLight(0xffffff, 0.94);
    var sun = new THREE.DirectionalLight(0xffffff, 0.5);
    sun.position.set(-2.2, 1.1, 2.4);
    scene.add(ambient, sun);

    // Earth
    var RADIUS = 1;
    var earthMat = new THREE.MeshPhongMaterial({
      color: 0x24454f,
      shininess: 9,
      specular: new THREE.Color(0x1c2b33)
    });
    var earth = new THREE.Mesh(
      new THREE.SphereGeometry(RADIUS, isSmall ? 56 : 72, isSmall ? 40 : 52),
      earthMat
    );
    group.add(earth);

    // Atmosphere rim glow (theme teal-blue)
    var atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(RADIUS * 1.055, 48, 32),
      new THREE.ShaderMaterial({
        uniforms: { glowColor: { value: new THREE.Color(0x10cfc0) } },
        vertexShader:
          'varying vec3 vNormal;' +
          'void main(){ vNormal = normalize(normalMatrix * normal);' +
          ' gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader:
          'varying vec3 vNormal; uniform vec3 glowColor;' +
          'void main(){ float i = pow(max(0.0, 0.66 - dot(vNormal, vec3(0.0, 0.0, 1.0))), 3.2);' +
          ' gl_FragColor = vec4(glowColor, 1.0) * i * 0.85; }',
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false
      })
    );
    group.add(atmosphere);

    // Marker (built lazily once we have coordinates)
    var marker = null;
    var pulseRing = null;
    var TEAL = 0x08fdd8;

    function latLngToVec3(lat, lng, r) {
      var phi = (90 - lat) * Math.PI / 180;
      var theta = (lng + 180) * Math.PI / 180;
      return new THREE.Vector3(
        -r * Math.sin(phi) * Math.cos(theta),
         r * Math.cos(phi),
         r * Math.sin(phi) * Math.sin(theta)
      );
    }

    function addMarker(lat, lng) {
      marker = new THREE.Group();
      var dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.0125, 16, 12),
        new THREE.MeshBasicMaterial({ color: TEAL })
      );
      var ring = new THREE.Mesh(
        new THREE.RingGeometry(0.021, 0.027, 40),
        new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
      );
      pulseRing = new THREE.Mesh(
        new THREE.RingGeometry(0.021, 0.026, 40),
        new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
      );
      var beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0016, 0.0016, 0.085, 6),
        new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0.55 })
      );
      beam.rotation.x = Math.PI / 2;
      beam.position.z = 0.052;
      marker.add(dot, ring, pulseRing, beam);
      marker.position.copy(latLngToVec3(lat, lng, RADIUS * 1.002));
      marker.lookAt(marker.position.clone().multiplyScalar(2));
      group.add(marker);
    }

    // Framing: the whole sphere (incl. atmosphere) always stays inside the
    // canvas with page background around it — a floating ball, never a
    // rectangle clipped by the canvas edge. Full view fills 55% of the
    // short side, the zoomed end state 80%.
    var FOV_TAN = Math.tan(camera.fov * 0.5 * Math.PI / 180);
    function distanceForFill(fill) {
      var aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
      return (RADIUS * 1.18) / (FOV_TAN * Math.min(1, aspect) * fill);
    }
    var fullZ = 6.2;
    var zoomZ = 4.3;

    function resize() {
      var w = container.clientWidth, h = container.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      fullZ = distanceForFill(0.55);
      zoomZ = distanceForFill(0.80);
      if (zoomAnim) zoomAnim.targetZ = zoomZ;
      else camera.position.z = debug.zoomDone ? zoomZ : fullZ;
      if (reducedMotion) renderer.render(scene, camera);
    }

    // Animation state
    var rafId = null;
    var lastT = 0;
    var idleSpin = 0.055;          // rad/s before geo resolves
    var driftSpin = 0.016;         // rad/s after zoom
    var zoomAnim = null;           // {startQ, targetQ, startZ, targetZ, t0, dur}
    var pulseT0 = 0;
    var WORLD_Y = new THREE.Vector3(0, 1, 0);

    function easeInOutCubic(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function renderFrame(now) {
      var dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016;
      lastT = now;

      if (zoomAnim) {
        var p = Math.min(1, (now - zoomAnim.t0) / zoomAnim.dur);
        var e = easeInOutCubic(p);
        group.quaternion.slerpQuaternions(zoomAnim.startQ, zoomAnim.targetQ, e);
        camera.position.z = zoomAnim.startZ + (zoomAnim.targetZ - zoomAnim.startZ) * e;
        if (p >= 1) {
          zoomAnim = null;
          debug.zoomDone = true;
          debug.state = 'zoomed';
          pulseT0 = now;
        }
      } else if (debug.state === 'zoomed') {
        group.rotateOnWorldAxis(WORLD_Y, driftSpin * dt);
      } else {
        group.rotation.y += idleSpin * dt;
      }

      if (pulseRing && debug.zoomDone && !reducedMotion) {
        var pt = ((now - pulseT0) / 1700) % 1;
        pulseRing.scale.setScalar(1 + pt * 1.15);
        pulseRing.material.opacity = 0.85 * (1 - pt);
      }

      renderer.render(scene, camera);
    }

    function loop(now) {
      rafId = requestAnimationFrame(loop);
      if (document.hidden) return;
      if (homeSection.classList.contains('hidden')) return;
      renderFrame(now);
    }

    function startLoop() {
      if (rafId === null && !reducedMotion) {
        lastT = 0;
        rafId = requestAnimationFrame(loop);
      }
    }
    function stopLoop() {
      if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopLoop();
      else startLoop();
    });

    if ('ResizeObserver' in window) {
      new ResizeObserver(function () { resize(); }).observe(container);
    } else {
      window.addEventListener('resize', resize);
    }

    // Initial placement: whole earth, pleasant tilt
    group.rotation.x = -0.18;
    group.rotation.y = 0.9;
    resize();
    camera.position.z = fullZ;

    var textureLoaded = false;
    var revealed = false;
    function reveal() {
      if (revealed) return;
      revealed = true;
      container.classList.add('globe-on');
      debug.state = 'full-view';
    }

    new THREE.TextureLoader().load(
      'assets/earth-duotone.jpg',
      function (tex) {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        earthMat.map = tex;
        earthMat.color.set(0xffffff);
        earthMat.needsUpdate = true;
        textureLoaded = true;
        reveal();
        if (reducedMotion) applyStaticState();
      },
      undefined,
      function () {
        // Texture failed: still show the wireframe-less globe with base color
        earthMat.color.set(0x24454f);
        textureLoaded = true;
        reveal();
        if (reducedMotion) applyStaticState();
      }
    );

    startLoop();

    // Geo: zoom to visitor once coordinates resolve
    resolveLocation().then(function (loc) {
      debug.geoSource = loc.source;
      debug.lat = loc.lat;
      debug.lng = loc.lng;
      debug.city = loc.city;

      if (loc.source === 'none' || loc.lat === null) {
        debug.state = 'no-geo'; // keep slow full-globe rotation, no marker
        if (reducedMotion) applyStaticState();
        return;
      }

      addMarker(loc.lat, loc.lng);

      if (reducedMotion) { applyStaticState(); return; }

      // Brief full-earth moment, then zoom
      setTimeout(function () {
        if (debug.state === 'no-geo' || debug.state === 'error') return;
        startZoom(loc.lat, loc.lng);
      }, 900);
    });

    function targetQuaternion(lat, lng) {
      var m = latLngToVec3(lat, lng, 1).normalize();
      var desired = new THREE.Vector3(0.10, 0.14, 1).normalize();
      var align = new THREE.Quaternion().setFromUnitVectors(m, desired);
      // Roll about the view axis so geographic north points up on screen
      var north = new THREE.Vector3(0, 1, 0).applyQuaternion(align);
      var up = new THREE.Vector3(0, 1, 0)
        .sub(desired.clone().multiplyScalar(desired.y)).normalize();
      var n = north.clone()
        .sub(desired.clone().multiplyScalar(north.dot(desired)));
      if (n.lengthSq() > 1e-6) {
        n.normalize();
        var sinA = n.clone().cross(up).dot(desired);
        var cosA = n.dot(up);
        var rollQ = new THREE.Quaternion()
          .setFromAxisAngle(desired, Math.atan2(sinA, cosA));
        return rollQ.multiply(align);
      }
      return align;
    }

    function startZoom(lat, lng) {
      debug.state = 'zooming';
      zoomAnim = {
        startQ: group.quaternion.clone(),
        targetQ: targetQuaternion(lat, lng),
        startZ: camera.position.z,
        targetZ: zoomZ,
        t0: performance.now(),
        dur: 2600
      };
    }

    function applyStaticState() {
      // Reduced motion: jump straight to the final framing, render once.
      stopLoop();
      if (debug.lat !== null && debug.lng !== null) {
        group.quaternion.copy(targetQuaternion(debug.lat, debug.lng));
        camera.position.z = zoomZ;
        debug.zoomDone = true;
        debug.state = 'static';
        if (pulseRing) pulseRing.material.opacity = 0.7;
      } else {
        debug.state = debug.state === 'no-geo' ? 'no-geo' : 'static';
      }
      // Wait for texture so the single frame isn't blank
      var tries = 0;
      (function paint() {
        renderer.render(scene, camera);
        if (!textureLoaded && tries++ < 40) setTimeout(paint, 100);
        else if (textureLoaded) renderer.render(scene, camera);
      })();
    }
  }

  // Deferred, after first paint: window load + idle callback
  function schedule() {
    var ric = window.requestIdleCallback || function (cb) { return setTimeout(cb, 900); };
    ric(function () { boot(); }, { timeout: 2200 });
  }
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule);
})();
