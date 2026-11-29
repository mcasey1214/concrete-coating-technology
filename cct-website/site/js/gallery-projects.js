(() => {
  const source = document.querySelector('#gallery-photo-source');
  const grid = document.querySelector('#project-cards');
  const filters = document.querySelector('.gallery-filters');
  if (!source || !grid || !filters) return;

  const projectOrder = [
    'basement-floor', 'somerset-garage', 'little-compton-basement', 'lincoln-garage',
    'coventry-garage', 'warwick-garage', 'tiverton-garage', 'garage-floor-transformation',
    'residential-patio-unspecified', 'poolside-patio-unspecified', 'golf-facility',
    'cranston-manufacturing', 'hallway-flake', 'interior-room-flake',
    'commercial-kitchen-east-greenwich', 'commercial-interior-unspecified', 'office-breakroom-unspecified'
  ];
  const projects = new Map();

  for (const figure of source.content.querySelectorAll('figure[data-project-id]')) {
    const image = figure.querySelector('img');
    const trigger = figure.querySelector('[data-lightbox-full]');
    if (!image || !trigger) continue;
    const id = figure.dataset.projectId;
    if (!projects.has(id)) {
      projects.set(id, {
        id,
        title: figure.dataset.projectName,
        location: figure.dataset.projectLocation || '',
        category: figure.dataset.projectCategory,
        photos: []
      });
    }
    projects.get(id).photos.push({
      thumb: image.getAttribute('src'),
      srcset: image.getAttribute('srcset') || '',
      sizes: image.getAttribute('sizes') || '',
      full: trigger.dataset.lightboxFull,
      alt: image.alt,
      stage: figure.dataset.photoStage,
      cover: figure.dataset.projectCover === 'true',
      width: Number(image.getAttribute('width')) || 1200,
      height: Number(image.getAttribute('height')) || 900
    });
  }

  const orderedProjects = projectOrder.map(id => projects.get(id)).filter(Boolean);
  const status = filters.querySelector('.gallery-filter-status');
  for (const project of orderedProjects) {
    const cover = project.photos.find(photo => photo.cover)
      || project.photos.find(photo => photo.stage === 'After')
      || project.photos[0];
    const before = project.photos.find(photo => photo.stage.startsWith('Before'));
    const after = project.photos.find(photo => photo.stage === 'After');
    project.cover = cover;
    project.before = before;
    project.after = after;
    project.hasBeforeAfter = Boolean(before && after);

    const card = document.createElement('figure');
    card.className = 'project-card';
    card.dataset.galleryCategories = project.category;
    card.dataset.projectId = project.id;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'project-card-trigger';
    button.setAttribute('aria-haspopup', 'dialog');
    const locationText = project.location ? `, ${project.location}` : '';
    const progress = project.hasBeforeAfter
      ? `Before and after photos, ${project.photos.length} photos available`
      : `${project.photos.length} ${project.photos.length === 1 ? 'photo' : 'photos'} available`;
    button.setAttribute('aria-label', `View ${project.title}${locationText}. ${progress}.`);

    const coverWrap = document.createElement('span');
    coverWrap.className = 'project-card-cover';
    const coverImage = document.createElement('img');
    coverImage.src = cover.thumb;
    if (cover.srcset) coverImage.srcset = cover.srcset;
    coverImage.sizes = '(max-width: 560px) 100vw, (max-width: 1000px) 50vw, 33vw';
    coverImage.alt = cover.alt;
    coverImage.width = cover.width;
    coverImage.height = cover.height;
    coverImage.loading = 'lazy';
    coverImage.decoding = 'async';
    coverWrap.append(coverImage);

    const caption = document.createElement('figcaption');
    caption.className = 'project-card-caption';
    const type = document.createElement('span');
    type.className = 'project-card-type';
    type.textContent = project.category === 'residential' ? 'RESIDENTIAL' : 'COMMERCIAL';
    const title = document.createElement('strong');
    title.className = 'project-card-title';
    title.textContent = project.title;
    caption.append(type, title);
    if (project.location) {
      const location = document.createElement('span');
      location.className = 'project-card-location';
      location.textContent = project.location;
      caption.append(location);
    }
    const metadata = document.createElement('span');
    metadata.className = 'project-card-metadata';
    if (project.hasBeforeAfter) {
      metadata.textContent = `Before and after | ${project.photos.length} photos`;
    } else {
      metadata.textContent = `${project.photos.length} ${project.photos.length === 1 ? 'photo' : 'photos'}`;
    }
    caption.append(metadata);
    button.append(coverWrap);
    card.append(button, caption);
    button.addEventListener('click', () => openProject(project, button));
    grid.append(card);
  }

  if (status) status.textContent = `${orderedProjects.length} projects shown`;

  const dialog = document.createElement('dialog');
  dialog.className = 'project-gallery-viewer';
  dialog.setAttribute('aria-labelledby', 'project-viewer-title');
  dialog.setAttribute('aria-describedby', 'project-viewer-status');
  dialog.innerHTML = `
    <div class="project-viewer-shell">
      <header class="project-viewer-header">
        <div>
          <p class="section-kicker project-viewer-category"></p>
          <h2 id="project-viewer-title"></h2>
          <p class="project-viewer-location"></p>
        </div>
        <button type="button" class="project-viewer-close" aria-label="Close project photos">&times;</button>
      </header>
      <div class="project-viewer-stage" aria-live="polite"></div>
      <div class="project-viewer-controls">
        <button type="button" class="project-viewer-previous" aria-label="Previous photo">Previous</button>
        <p id="project-viewer-status" class="project-viewer-status" role="status" aria-live="polite"></p>
        <button type="button" class="project-viewer-next" aria-label="Next photo">Next</button>
      </div>
      <div class="project-viewer-thumbnails" role="group" aria-label="Photos in this project"></div>
    </div>`;
  document.body.append(dialog);

  const closeButton = dialog.querySelector('.project-viewer-close');
  const stage = dialog.querySelector('.project-viewer-stage');
  const titleNode = dialog.querySelector('#project-viewer-title');
  const locationNode = dialog.querySelector('.project-viewer-location');
  const categoryNode = dialog.querySelector('.project-viewer-category');
  const statusNode = dialog.querySelector('.project-viewer-status');
  const thumbnailRail = dialog.querySelector('.project-viewer-thumbnails');
  const previousButton = dialog.querySelector('.project-viewer-previous');
  const nextButton = dialog.querySelector('.project-viewer-next');
  let activeProject = null;
  let slides = [];
  let activeSlide = 0;
  let touchStart = null;

  const addFullImage = (photo, alt) => {
    const image = document.createElement('img');
    image.src = photo.full;
    image.alt = alt || photo.alt;
    image.width = photo.width;
    image.height = photo.height;
    image.loading = 'eager';
    image.decoding = 'async';
    return image;
  };

  const buildSlides = project => {
    const items = [];
    if (project.hasBeforeAfter) items.push({ type: 'comparison', before: project.before, after: project.after });
    for (const photo of project.photos) items.push({ type: 'photo', photo });
    return items;
  };

  const renderSlide = () => {
    const slide = slides[activeSlide];
    stage.replaceChildren();
    if (slide.type === 'comparison') {
      const comparison = document.createElement('div');
      comparison.className = activeProject.id === 'commercial-kitchen-east-greenwich'
        ? 'project-before-after project-before-after--commercial-kitchen'
        : 'project-before-after';
      for (const [label, photo] of [['Before', slide.before], ['After', slide.after]]) {
        const figure = document.createElement('figure');
        const caption = document.createElement('figcaption');
        caption.textContent = label;
        figure.append(addFullImage(photo), caption);
        comparison.append(figure);
      }
      stage.append(comparison);
      statusNode.textContent = `Before and after comparison. ${activeProject.photos.length} project photos.`;
    } else {
      const photo = slide.photo;
      const figure = document.createElement('figure');
      figure.className = 'project-viewer-photo';
      const caption = document.createElement('figcaption');
      caption.textContent = photo.stage;
      figure.append(addFullImage(photo), caption);
      stage.append(figure);
      const photoIndex = activeProject.photos.indexOf(photo) + 1;
      statusNode.textContent = `Photo ${photoIndex} of ${activeProject.photos.length} | ${photo.stage}`;
    }
    previousButton.hidden = nextButton.hidden = slides.length < 2;
    [...thumbnailRail.children].forEach((thumbnail, index) => {
      if (index === activeSlide) {
        thumbnail.setAttribute('aria-current', 'true');
        thumbnail.classList.add('is-current');
      } else {
        thumbnail.removeAttribute('aria-current');
        thumbnail.classList.remove('is-current');
      }
    });
    thumbnailRail.children[activeSlide]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  const makeThumbnail = (slide, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'project-viewer-thumbnail';
    const photo = slide.type === 'comparison' ? slide.after : slide.photo;
    const image = document.createElement('img');
    image.src = photo.thumb;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    button.append(image);
    const label = document.createElement('span');
    label.textContent = slide.type === 'comparison' ? 'Before and after' : photo.stage;
    button.append(label);
    button.setAttribute('aria-label', slide.type === 'comparison'
      ? `Show before and after comparison for ${activeProject.title}`
      : `Show ${photo.stage} photo ${activeProject.photos.indexOf(photo) + 1} of ${activeProject.photos.length}`);
    button.addEventListener('click', () => { activeSlide = index; renderSlide(); });
    return button;
  };

  function openProject(project, opener) {
    activeProject = project;
    slides = buildSlides(project);
    activeSlide = 0;
    titleNode.textContent = project.title;
    locationNode.textContent = project.location;
    locationNode.hidden = !project.location;
    categoryNode.textContent = `${project.category} project | ${project.photos.length} ${project.photos.length === 1 ? 'photo' : 'photos'}`;
    thumbnailRail.replaceChildren(...slides.map(makeThumbnail));
    renderSlide();
    dialog.returnValue = opener ? opener.dataset.projectId : '';
    dialog.showModal();
    closeButton.focus();
  }

  const move = direction => {
    if (!slides.length) return;
    activeSlide = (activeSlide + direction + slides.length) % slides.length;
    renderSlide();
  };
  previousButton.addEventListener('click', () => move(-1));
  nextButton.addEventListener('click', () => move(1));
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); move(1); }
  });
  stage.addEventListener('touchstart', event => {
    const touch = event.changedTouches[0];
    touchStart = { x: touch.clientX, y: touch.clientY };
  }, { passive: true });
  stage.addEventListener('touchend', event => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStart.x;
    const dy = touch.clientY - touchStart.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
    touchStart = null;
  }, { passive: true });
})();
