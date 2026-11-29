(() => {
  const feature = document.querySelector('[data-gallery-showcase]');
  if (!feature) return;
  const trigger = feature.querySelector('[data-lightbox]');
  const images = [...feature.querySelectorAll('.gallery-showcase-image')];
  const caption = feature.querySelector('figcaption');
  const category = caption?.querySelector('span');
  const title = caption?.querySelector('strong');
  const toggle = feature.querySelector('[data-gallery-showcase-toggle]');
  if (!trigger || images.length !== 2 || !category || !title || !toggle) return;

  const sizes = '(max-width: 880px) 100vw, 50vw';
  const photos = [
    {
      src: '/images/projects/client-work/cct-update-2026-11/residential/coventry-garage/coventry-garage-after-03-480.webp',
      srcset: '/images/projects/client-work/cct-update-2026-11/residential/coventry-garage/coventry-garage-after-03-480.webp 480w, /images/projects/client-work/cct-update-2026-11/residential/coventry-garage/coventry-garage-after-03-hero-800.webp 800w, /images/projects/client-work/cct-update-2026-11/residential/coventry-garage/coventry-garage-after-03-full.webp 1200w',
      full: '/images/projects/client-work/cct-update-2026-11/residential/coventry-garage/coventry-garage-after-03-full.webp',
      alt: 'Completed flake floor coating in a residential garage, Coventry, RI.',
      category: 'RESIDENTIAL / COVENTRY, RI', title: 'Garage Floor', width: 1200, height: 900, position: 50
    },
    {
      src: '/images/projects/client-work/cct-update-2026-11/commercial/cranston-manufacturing/cranston-after-02-480.webp',
      srcset: '/images/projects/client-work/cct-update-2026-11/commercial/cranston-manufacturing/cranston-after-02-480.webp 480w, /images/projects/client-work/cct-update-2026-11/commercial/cranston-manufacturing/cranston-after-02-full.webp 900w',
      full: '/images/projects/client-work/cct-update-2026-11/commercial/cranston-manufacturing/cranston-after-02-full.webp',
      alt: 'Completed floor coating in a manufacturing facility, Cranston, RI.',
      category: 'COMMERCIAL / CRANSTON, RI', title: 'Manufacturing Floor', width: 900, height: 1200, position: 62
    },
    {
      src: '/images/projects/client-work/cct-update-2026-11/residential/little-compton-basement/little-compton-basement-after-01-480.webp',
      srcset: '/images/projects/client-work/cct-update-2026-11/residential/little-compton-basement/little-compton-basement-after-01-480.webp 480w, /images/projects/client-work/cct-update-2026-11/residential/little-compton-basement/little-compton-basement-after-01-hero-800.webp 800w, /images/projects/client-work/cct-update-2026-11/residential/little-compton-basement/little-compton-basement-after-01-full.webp 900w',
      full: '/images/projects/client-work/cct-update-2026-11/residential/little-compton-basement/little-compton-basement-after-01-full.webp',
      alt: 'Completed flake floor coating in a basement, Little Compton, RI.',
      category: 'RESIDENTIAL / LITTLE COMPTON, RI', title: 'Basement Floor', width: 900, height: 1200, position: 75
    },
    {
      src: '/images/projects/client-work/cct-update-2026-11/commercial/golf-facility/golf-after-main-480.webp',
      srcset: '/images/projects/client-work/cct-update-2026-11/commercial/golf-facility/golf-after-main-480.webp 480w, /images/projects/client-work/cct-update-2026-11/commercial/golf-facility/golf-after-main-hero-800.webp 800w, /images/projects/client-work/cct-update-2026-11/commercial/golf-facility/golf-after-main-full.webp 900w',
      full: '/images/projects/client-work/cct-update-2026-11/commercial/golf-facility/golf-after-main-full.webp',
      alt: 'Completed dark floor coating in a commercial golf facility.',
      category: 'COMMERCIAL PROJECT', title: 'Golf Facility', width: 900, height: 1200, position: 58
    },
    {
      src: '/images/projects/client-work/poolside-patio/poolside-patio-480.webp',
      srcset: '/images/projects/client-work/poolside-patio/poolside-patio-480.webp 480w, /images/projects/client-work/poolside-patio/poolside-patio-800.webp 800w',
      full: '/images/projects/client-work/poolside-patio/poolside-patio-800.webp',
      alt: 'Completed gray flake coating across a poolside patio.',
      category: 'RESIDENTIAL PROJECT', title: 'Poolside Patio', width: 576, height: 768, position: 70
    },
    {
      src: '/images/projects/client-work/office-breakroom-floor/office-breakroom-floor-480.webp',
      srcset: '/images/projects/client-work/office-breakroom-floor/office-breakroom-floor-480.webp 480w, /images/projects/client-work/office-breakroom-floor/office-breakroom-floor-800.webp 800w, /images/projects/client-work/office-breakroom-floor/office-breakroom-floor-1200.webp 1200w',
      full: '/images/projects/client-work/office-breakroom-floor/office-breakroom-floor-1200.webp',
      alt: 'Completed gray flake floor in an office breakroom.',
      category: 'COMMERCIAL PROJECT', title: 'Office Breakroom', width: 1200, height: 1600, position: 85
    },
    {
      src: '/images/projects/client-work/cct-update-2026-11/residential/warwick-garage/warwick-after-4-480.webp',
      srcset: '/images/projects/client-work/cct-update-2026-11/residential/warwick-garage/warwick-after-4-480.webp 480w, /images/projects/client-work/cct-update-2026-11/residential/warwick-garage/warwick-after-4-hero-800.webp 800w, /images/projects/client-work/cct-update-2026-11/residential/warwick-garage/warwick-after-4-full.webp 1152w',
      full: '/images/projects/client-work/cct-update-2026-11/residential/warwick-garage/warwick-after-4-full.webp',
      alt: 'Completed gray flake floor coating in a residential garage, Warwick, RI.',
      category: 'RESIDENTIAL / WARWICK, RI', title: 'Garage Floor', width: 1152, height: 1536, position: 68
    },
    {
      src: '/images/projects/client-work/commercial-room-flake/commercial-room-flake-480.webp',
      srcset: '/images/projects/client-work/commercial-room-flake/commercial-room-flake-480.webp 480w, /images/projects/client-work/commercial-room-flake/commercial-room-flake-800.webp 800w, /images/projects/client-work/commercial-room-flake/commercial-room-flake-1200.webp 1200w',
      full: '/images/projects/client-work/commercial-room-flake/commercial-room-flake-1200.webp',
      alt: 'Completed flake floor coating in a commercial interior room.',
      category: 'COMMERCIAL PROJECT', title: 'Interior Floor', width: 1200, height: 1600, position: 66
    }
  ];

  let current = 0;
  let front = 0;
  let interval = null;
  let manuallyPaused = false;
  let hoverPaused = false;
  let focusPaused = false;
  let userStarted = false;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = reducedMotion.matches;
  let reducedMotionActive = prefersReducedMotion;
  let paused = reducedMotionActive;
  feature.classList.toggle('is-showcase-paused', paused);

  const updateToggle = () => {
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.setAttribute('aria-label', paused ? 'Play project photo slideshow' : 'Pause project photo slideshow');
    toggle.textContent = paused ? 'Play' : 'Pause';
  };
  const preload = photo => {
    const nextImage = new Image();
    nextImage.decoding = 'async';
    nextImage.sizes = sizes;
    nextImage.srcset = photo.srcset;
    nextImage.src = photo.src;
  };
  const setMetadata = photo => {
    trigger.dataset.lightboxFull = photo.full;
    trigger.dataset.lightboxCaption = `${photo.category} | ${photo.title}`;
    trigger.setAttribute('aria-label', `Enlarge photo: ${photo.alt}`);
    category.textContent = photo.category;
    title.textContent = photo.title;
  };
  const setSlide = index => {
    current = (index + photos.length) % photos.length;
    const next = photos[current];
    const back = 1 - front;
    const incoming = images[back];
    incoming.onload = () => {
      incoming.alt = next.alt;
      incoming.width = next.width;
      incoming.height = next.height;
      incoming.classList.add('is-active');
      images[front].classList.remove('is-active');
      front = back;
      setMetadata(next);
      incoming.onload = null;
      if (!paused) preload(photos[(current + 1) % photos.length]);
    };
    incoming.onerror = () => { incoming.onload = null; };
    incoming.sizes = sizes;
    incoming.dataset.position = String(next.position);
    incoming.srcset = next.srcset;
    incoming.src = next.src;
  };
  const stop = () => { if (interval) window.clearInterval(interval); interval = null; };
  const start = () => {
    stop();
    if (!paused && !document.hidden) interval = window.setInterval(() => setSlide(current + 1), 5000);
  };
  const pause = () => { paused = true; stop(); feature.classList.add('is-showcase-paused'); updateToggle(); };
  const resume = () => {
    if (manuallyPaused || hoverPaused || focusPaused || (reducedMotionActive && !userStarted)) return;
    paused = false;
    feature.classList.remove('is-showcase-paused');
    updateToggle();
    start();
  };

  images[0].classList.add('is-active');
  images[0].dataset.position = String(photos[0].position);
  setMetadata(photos[0]);
  updateToggle();
  if (!paused) preload(photos[1]);
  if (!paused) start();
  toggle.addEventListener('click', () => {
    if (paused) {
      manuallyPaused = false;
      userStarted = true;
      focusPaused = false;
    } else {
      manuallyPaused = true;
    }
    paused = manuallyPaused || hoverPaused || focusPaused || (reducedMotionActive && !userStarted);
    feature.classList.toggle('is-showcase-paused', paused);
    updateToggle();
    start();
  });
  feature.addEventListener('mouseenter', () => { hoverPaused = true; pause(); });
  feature.addEventListener('mouseleave', () => { hoverPaused = false; resume(); });
  feature.addEventListener('focusin', () => { focusPaused = true; pause(); });
  feature.addEventListener('focusout', event => {
    if (!feature.contains(event.relatedTarget)) { focusPaused = false; resume(); }
  });
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  reducedMotion.addEventListener?.('change', event => {
    reducedMotionActive = event.matches;
    if (event.matches) { userStarted = false; pause(); }
    else if (!manuallyPaused) resume();
  });
})();
