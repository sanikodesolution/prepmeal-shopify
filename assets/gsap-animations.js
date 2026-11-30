(() => {
  const root = document.documentElement;
  const release = () => root.classList.remove('gsap-pending');

  if (!window.gsap || !window.ScrollTrigger || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    release();
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  const useSmoothScroll =
    window.ScrollSmoother &&
    document.getElementById('smooth-wrapper') &&
    !(window.Shopify && window.Shopify.designMode) &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (useSmoothScroll) {
    try {
      gsap.registerPlugin(ScrollSmoother);
      document.documentElement.classList.add('gsap-smooth');
      ScrollSmoother.create({
        wrapper: '#smooth-wrapper',
        content: '#smooth-content',
        smooth: 1.15,
        effects: false,
        smoothTouch: false,
      });

      // Sticky header: position: sticky can't work inside ScrollSmoother's
      // transformed wrapper, so pin the header with ScrollTrigger instead.
      const stickyHeader = document.querySelector('sticky-header[data-sticky-type]');
      const headerSection = document.querySelector('.section-header');
      if (stickyHeader && headerSection && stickyHeader.getAttribute('data-sticky-type') !== 'none') {
        headerSection.classList.add('gsap-sticky-header');
        ScrollTrigger.create({
          trigger: headerSection,
          start: 'top top',
          endTrigger: '#smooth-content',
          end: 'bottom top',
          pin: true,
          pinSpacing: false,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        });
      }
    } catch (error) {
      document.documentElement.classList.remove('gsap-smooth');
      console.warn('Smooth scroll skipped', error);
    }
  }

  // Footer back-to-top: native #hash scroll fails while ScrollSmoother owns the page.
  document.addEventListener('click', (event) => {
    const topLink = event.target.closest('a.ssf__top, a.cm-footer__top');
    if (!topLink) return;
    event.preventDefault();
    const smoother = window.ScrollSmoother && ScrollSmoother.get && ScrollSmoother.get();
    if (smoother) {
      smoother.scrollTo(0, true);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    const main = document.getElementById('MainContent');
    if (main) main.focus({ preventScroll: true });
  });

  const hasSplitText = typeof window.SplitText !== 'undefined';
  if (hasSplitText) gsap.registerPlugin(SplitText);

  const CLEAR = 'transform,opacity,visibility,clip-path,letter-spacing';
  const contexts = new WeakMap();

  const all = (scope, selector) => (scope ? Array.from(scope.querySelectorAll(selector)) : []);
  const visible = (elements) => elements.filter((el) => el.getClientRects().length > 0);
  const hasText = (el) => el.textContent.trim().length > 0;
  const unique = (elements) => Array.from(new Set(elements));

  const onceAt = (trigger, start = 'top 85%') => ({ trigger, start, once: true });

  const timeline = (trigger, start) =>
    gsap.timeline({
      scrollTrigger: onceAt(trigger, start),
      defaults: { ease: 'power3.out', clearProps: CLEAR },
    });

  function add(tl, targets, vars, position) {
    const list = gsap.utils.toArray(targets);
    if (list.length) tl.from(list, vars, position);
    return tl;
  }

  // ScrollTrigger.refresh() drops the start state of scroll-triggered fromTo tweens,
  // so the start state is set up front and the tween only animates to the end state.
  function setThenTo(tl, targets, fromVars, toVars, position) {
    gsap.set(targets, fromVars);
    return tl ? tl.to(targets, toVars, position) : gsap.to(targets, toVars);
  }

  function reveal(targets, vars = {}, trigger, start) {
    const list = gsap.utils.toArray(targets);
    if (!list.length) return;
    gsap.from(list, {
      autoAlpha: 0,
      y: 40,
      duration: 0.9,
      ease: 'power3.out',
      clearProps: CLEAR,
      ...vars,
      scrollTrigger: onceAt(trigger || list[0], start),
    });
  }

  function addSplitHeading(tl, heading, position) {
    if (!heading || !hasText(heading)) return;
    if (!hasSplitText) {
      add(tl, heading, { autoAlpha: 0, y: 30, duration: 0.9 }, position);
      return;
    }
    const split = SplitText.create(heading, { type: 'lines,words', mask: 'lines' });
    tl.from(
      split.words,
      {
        yPercent: 110,
        rotate: 4,
        duration: 1,
        ease: 'power4.out',
        stagger: 0.05,
        onComplete: () => split.revert(),
      },
      position
    );
  }

  function bgParallax(images, section) {
    if (!images.length) return;
    images.forEach((image) => image.classList.add('gsap-bg-parallax'));
    const overflow = () => parseFloat(getComputedStyle(images[0]).getPropertyValue('--gsap-bg-parallax')) || 70;
    gsap.fromTo(
      images,
      { y: () => -overflow() },
      {
        y: () => overflow(),
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.8,
          invalidateOnRefresh: true,
        },
      }
    );
  }

  function toLocationPins(paragraph) {
    const names = paragraph.textContent
      .split('📍')
      .map((name) => name.trim())
      .filter(Boolean);
    paragraph.textContent = '';
    paragraph.classList.add('gsap-pins');
    return names.map((name) => {
      const pin = document.createElement('span');
      pin.className = 'gsap-pin';
      pin.textContent = `📍 ${name}`;
      paragraph.appendChild(pin);
      return pin;
    });
  }

  function wrapCheckmarks(paragraphs) {
    const checks = [];
    paragraphs.forEach((paragraph) => {
      const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const index = node.data.indexOf('✓');
        if (index === -1) continue;
        const rest = node.splitText(index);
        rest.data = rest.data.slice(1);
        const check = document.createElement('span');
        check.className = 'gsap-check';
        check.setAttribute('aria-hidden', 'true');
        check.textContent = '✓';
        rest.parentNode.insertBefore(check, rest);
        checks.push(check);
        break;
      }
    });
    return checks;
  }

  function announcementBar(section) {
    const messages = all(section, '.announcement-bar__message');
    if (!messages.length) return;
    gsap.from(messages, {
      yPercent: -120,
      autoAlpha: 0,
      duration: 0.8,
      delay: 0.1,
      ease: 'power3.out',
      clearProps: CLEAR,
    });
    all(section, '.announcement-bar__message svg').forEach((arrow) => {
      gsap.to(arrow, { x: 5, duration: 0.7, ease: 'sine.inOut', repeat: -1, yoyo: true });
    });
  }

  function header(section) {
    const tl = gsap.timeline({ delay: 0.15, defaults: { ease: 'power3.out', duration: 0.7, clearProps: CLEAR } });
    add(tl, all(section, '.header__heading-link'), {
      autoAlpha: 0,
      scale: 0.6,
      rotate: -8,
      duration: 0.9,
      ease: 'back.out(1.8)',
    });
    add(tl, all(section, '.header__inline-menu .list-menu > li'), { autoAlpha: 0, y: -16, stagger: 0.06 }, '-=0.5');
    add(
      tl,
      unique(all(section, 'header-drawer, .header__search, .header__icons > *')),
      { autoAlpha: 0, y: -10, stagger: 0.08 },
      '<'
    );
  }

  function imageBanner(section) {
    const box = section.querySelector('.banner__box');
    const images = all(section, '.banner__media img');
    const transparentBox = !!section.querySelector('.banner--desktop-transparent');

    const fixedBackground = !!section.querySelector('.banner__media.animate--fixed');
    if (images.length && !fixedBackground) {
      setThenTo(
        null,
        images,
        { scale: 1.2 },
        { scale: 1, duration: 2, ease: 'power2.out', scrollTrigger: onceAt(section, 'top 80%') }
      );
      bgParallax(images, section);
    }

    if (!box) return;
    const tl = timeline(section, 'top 80%');
    if (!transparentBox) add(tl, box, { autoAlpha: 0, y: 60, scale: 0.96, duration: 1 }, 0);

    // Animate each banner's art direction as well as its shared copy and image.
    // Style-specific artwork below covers all custom banner visual treatments.
    const studioBadge = section.querySelector('.banner-studio__badge');
    const marketBackdrop = section.querySelector('.banner-market__backdrop');
    const marketTiles = all(section, '.banner-market__tile');
    const marketBadge = section.querySelector('.banner-market__badge');
    const tablePhotos = all(section, '.banner-table__photo');
    const tableIndex = section.querySelector('.banner-table__index');
    const selectionHalo = section.querySelector('.banner-selection__halo');
    const selectionDishes = all(section, '.banner-selection__dish');
    const selectionSeal = section.querySelector('.banner-selection__seal');
    const selectionCaption = section.querySelector('.banner-selection__caption');
    const pickOrbit = section.querySelector('.banner-chef-pick__orbit');
    const pickPhoto = section.querySelector('.banner-chef-pick__photo');
    const pickStamp = section.querySelector('.banner-chef-pick__stamp');
    const pickCaption = section.querySelector('.banner-chef-pick__caption');
    const plateStudioOrbits = all(section, '.banner-plate-studio__orbit');
    const plateStudioPhoto = section.querySelector('.banner-plate-studio__plate');
    const plateStudioNote = section.querySelector('.banner-plate-studio__note');
    const plateStudioNumber = section.querySelector('.banner-plate-studio__number');
    const harvestPhoto = section.querySelector('.banner-harvest__photo');
    const harvestEdge = section.querySelector('.banner-harvest__edge');
    const harvestBadge = section.querySelector('.banner-harvest__badge');
    const harvestVertical = section.querySelector('.banner-harvest__vertical');
    const harvestNumber = section.querySelector('.banner-harvest__number');
    add(tl, studioBadge, { autoAlpha: 0, y: 28, scale: 0.86, rotate: -5, duration: 0.8, ease: 'back.out(1.7)' }, 0.45);
    add(tl, marketBackdrop, { autoAlpha: 0, scale: 0.78, duration: 1.2, ease: 'power3.out' }, 0.1);
    add(tl, marketTiles, { autoAlpha: 0, y: 46, scale: 0.9, duration: 1, stagger: 0.14, ease: 'power3.out' }, 0.3);
    add(tl, marketBadge, { autoAlpha: 0, y: 18, scale: 0.85, duration: 0.7, ease: 'back.out(1.8)' }, 0.85);
    add(tl, tablePhotos, { autoAlpha: 0, y: 36, scale: 0.93, duration: 0.9, stagger: 0.13, ease: 'power3.out' }, 0.25);
    add(tl, tableIndex, { autoAlpha: 0, y: 14, duration: 0.65, ease: 'power2.out' }, 0.75);
    add(tl, selectionHalo, { autoAlpha: 0, scale: 0.78, duration: 1.2, ease: 'power3.out' }, 0.1);
    add(tl, selectionDishes, { autoAlpha: 0, y: 34, scale: 0.9, duration: 1, stagger: 0.15, ease: 'power3.out' }, 0.25);
    add(tl, selectionSeal, { autoAlpha: 0, scale: 0.65, rotate: 8, duration: 0.8, ease: 'back.out(1.8)' }, 0.55);
    add(tl, selectionCaption, { autoAlpha: 0, y: 18, duration: 0.7, ease: 'power2.out' }, 0.8);
    add(tl, pickOrbit, { autoAlpha: 0, scale: 0.86, rotate: -5, duration: 1.1, ease: 'power3.out' }, 0.1);
    add(tl, pickPhoto, { autoAlpha: 0, scale: 1.08, clipPath: 'inset(8% 8% 8% 8% round 48% 48% 2rem 2rem)', duration: 1.35, ease: 'power3.out' }, 0.2);
    add(tl, pickStamp, { autoAlpha: 0, scale: 0.65, rotate: 12, duration: 0.8, ease: 'back.out(1.8)' }, 0.65);
    add(tl, pickCaption, { autoAlpha: 0, x: 24, duration: 0.75, ease: 'power2.out' }, 0.85);
    add(tl, plateStudioOrbits, { autoAlpha: 0, scale: 0.8, rotate: 18, duration: 1.2, stagger: 0.12, ease: 'power3.out' }, 0.1);
    add(tl, plateStudioPhoto, { autoAlpha: 0, scale: 0.72, clipPath: 'circle(0% at 50% 50%)', duration: 1.25, ease: 'power3.out' }, 0.25);
    add(tl, plateStudioNote, { autoAlpha: 0, y: 24, rotate: 2, duration: 0.75, ease: 'back.out(1.5)' }, 0.75);
    add(tl, plateStudioNumber, { autoAlpha: 0, x: 30, duration: 0.9, ease: 'power2.out' }, 0.45);
    add(tl, harvestPhoto, { autoAlpha: 0, x: -36, scale: 1.06, duration: 1.25, ease: 'power3.out' }, 0.15);
    add(tl, harvestEdge, { scaleY: 0, transformOrigin: 'bottom right', duration: 0.8, ease: 'power3.out' }, 0.45);
    add(tl, harvestBadge, { autoAlpha: 0, y: 20, scale: 0.92, duration: 0.75, ease: 'back.out(1.6)' }, 0.65);
    add(tl, harvestVertical, { autoAlpha: 0, y: -18, duration: 0.75, ease: 'power2.out' }, 0.5);
    add(tl, harvestNumber, { autoAlpha: 0, x: 30, duration: 0.9, ease: 'power2.out' }, 0.4);

    let pins = [];
    const subtitles = all(box, '.banner__text').filter((text) => {
      const paragraph = text.querySelector('p');
      if (paragraph && paragraph.textContent.includes('📍')) {
        pins = pins.concat(toLocationPins(paragraph));
        return false;
      }
      return true;
    });

    const eyebrows = subtitles.filter((text) => !text.classList.contains('body'));
    const bodyTexts = subtitles.filter((text) => text.classList.contains('body'));
    add(tl, eyebrows, { autoAlpha: 0, y: 20, letterSpacing: '0.4em', duration: 1.1 }, 0.2);
    addSplitHeading(tl, box.querySelector('.banner__heading'), 0.3);
    add(tl, bodyTexts, { autoAlpha: 0, y: 24, duration: 0.9 }, '-=0.5');
    add(
      tl,
      pins,
      { autoAlpha: 0, y: 20, scale: 0.6, duration: 0.5, stagger: 0.04, ease: 'back.out(2)' },
      '-=0.6'
    );
    add(
      tl,
      all(box, '.banner__buttons .button, .banner__buttons .pm'),
      { autoAlpha: 0, y: 30, scale: 0.9, duration: 0.8, stagger: 0.12, ease: 'back.out(1.7)' },
      '-=0.5'
    );
    add(tl, section.querySelector('.banner-prep__blob'), { autoAlpha: 0, scale: 0.6, duration: 1, ease: 'power3.out' }, 0.2);
    add(
      tl,
      all(section, '.banner-prep__plate'),
      { autoAlpha: 0, scale: 0.5, duration: 0.9, stagger: 0.12, ease: 'back.out(1.6)' },
      0.35
    );
    add(
      tl,
      section.querySelector('.banner-prep__badge'),
      { autoAlpha: 0, y: 24, scale: 0.8, duration: 0.8, ease: 'back.out(1.8)' },
      '-=0.4'
    );
  }

  function featureGrid(section) {
    const boxes = all(section, '.wrapper-box > .box');
    if (!boxes.length) return;

    const iconsOnly = !!section.querySelector('[data-icon-motion]');
    const tl = timeline(section, 'top 80%');
    if (iconsOnly) {
      add(tl, all(section, '.box__image'), { autoAlpha: 0, y: 70, duration: 0.9, stagger: 0.15 }, 0);
      add(tl, all(section, '.box__image img, .box__image svg'), { scale: 0, rotate: -20, duration: 0.8, stagger: 0.15, ease: 'back.out(1.8)' }, 0.15);
    } else {
      add(tl, boxes, { autoAlpha: 0, y: 70, duration: 0.9, stagger: 0.15 }, 0);
      add(tl, all(section, '.box__image'), { scale: 0, rotate: -20, duration: 0.8, stagger: 0.15, ease: 'back.out(1.8)' }, 0.15);
      add(
        tl,
        all(section, '.box__title, .box__description').filter(hasText),
        { autoAlpha: 0, y: 16, duration: 0.6, stagger: 0.08 },
        0.4
      );
    }

    const badges = iconsOnly
      ? boxes
      : boxes.filter((box) => !box.querySelector('.box__title') || !hasText(box.querySelector('.box__title')));
    tl.call(() => {
      badges.forEach((box, index) => {
        const image = box.querySelector('.box__image img, .box__image svg');
        if (!image) return;
        gsap.to(image, {
          y: -8,
          duration: 2 + index * 0.3,
          delay: index * 0.2,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
        });
      });
    });

    boxes.forEach((box) => {
      const icon = box.querySelector('.box__image');
      if (!icon) return;
      box.addEventListener('mouseenter', () => {
        gsap.to(icon, { scale: 1.08, rotate: -3, duration: 0.4, ease: 'power2.out', overwrite: 'auto' });
      });
      box.addEventListener('mouseleave', () => {
        gsap.to(icon, { scale: 1, rotate: 0, duration: 0.5, ease: 'power2.out', overwrite: 'auto' });
      });
    });
  }

  function imageWithText(section) {
    const media = section.querySelector('.image-with-text__media');
    const image = media && media.querySelector('img');
    const content = section.querySelector('.image-with-text__content');
    const reversed = !!section.querySelector('.image-with-text__grid--reverse');

    const tl = timeline(section, 'top 75%');
    if (media) {
      setThenTo(
        tl,
        media,
        { clipPath: reversed ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'power4.inOut' },
        0
      );
    }
    if (image) {
      setThenTo(
        null,
        image,
        { scale: 1.4 },
        { scale: 1.22, duration: 1.6, ease: 'power3.out', scrollTrigger: onceAt(section, 'top 75%') }
      );
      gsap.fromTo(
        image,
        { yPercent: -8 },
        {
          yPercent: 8,
          ease: 'none',
          scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: 0.6 },
        }
      );
    }

    const overlay = media && media.querySelector('.iwt-overlay');
    if (overlay) {
      add(tl, all(overlay, '.iwt-overlay__box'), { scaleY: 0, duration: 0.9, ease: 'power4.inOut' }, 0.75);
      add(tl, all(overlay, '.iwt-overlay__line > span'), { yPercent: 110, duration: 0.9, stagger: 0.12, ease: 'power4.out' }, 1.2);
      add(tl, all(overlay, '.iwt-overlay__sub'), { autoAlpha: 0, y: 20, filter: 'blur(6px)', duration: 0.8, clearProps: `${CLEAR},filter` }, 1.45);
      const text = overlay.querySelector('.iwt-overlay__text');
      if (text) {
        gsap.fromTo(
          text,
          { y: 14 },
          {
            y: -14,
            ease: 'none',
            scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true },
          }
        );
      }
    }
    if (!content) return;

    const offset = reversed ? -50 : 50;
    const children = Array.from(content.children);
    const heading = children.find((el) => el.matches('.image-with-text__heading'));
    const items = children.flatMap((el) => {
      if (el === heading) return [];
      if (el.matches('.image-with-text__text') && el.querySelector('p')) return all(el, 'p');
      return [el];
    });
    const checks = wrapCheckmarks(items);

    addSplitHeading(tl, heading, 0.3);
    add(tl, items, { autoAlpha: 0, x: offset, duration: 0.8, stagger: 0.12 }, 0.35);
    add(tl, checks, { scale: 0, rotate: -90, duration: 0.6, stagger: 0.12, ease: 'back.out(3)' }, 0.6);
  }

  function product(section) {
    const media = section.querySelector('.product__media-wrapper');
    const info = section.querySelector('.product__info-container');
    const mediaRight = !!section.querySelector('.product--right');

    const tl = timeline(section, 'top 75%');
    add(tl, media, { autoAlpha: 0, x: mediaRight ? 60 : -60, duration: 1.1 }, 0);
    if (info) add(tl, visible(Array.from(info.children)), { autoAlpha: 0, y: 30, duration: 0.7, stagger: 0.07 }, 0.2);
  }

  function footer(section) {
    reveal(all(section, '.footer-block'), { y: 50, stagger: 0.12 }, section, 'top 90%');
    reveal(all(section, '.footer__content-bottom'), { y: 20 }, null, 'top 98%');
  }

  function richText(section) {
    const blocks = all(section, '.rich-text__blocks > *');
    const tl = timeline(section, 'top 80%');
    const heading = blocks.find((el) => el.matches('.rich-text__heading'));
    addSplitHeading(tl, heading, 0);
    add(tl, blocks.filter((el) => el !== heading), { autoAlpha: 0, y: 30, duration: 0.8, stagger: 0.12 }, 0.2);
  }

  function collapsibleContent(section) {
    const root = section.querySelector('.collapsible-content') || section;
    const tl = timeline(root, 'top 82%');
    add(
      tl,
      all(root, '.collapsible-content__header .caption-with-letter-spacing'),
      { autoAlpha: 0, y: 12, letterSpacing: '0.35em', duration: 0.8 },
      0
    );
    addSplitHeading(tl, root.querySelector('.collapsible-content__heading'), 0.1);
    add(tl, all(root, '.accordion'), { autoAlpha: 0, y: 28, duration: 0.65, stagger: 0.1 }, 0.3);
  }

  function cardGrid(section) {
    all(section, '.title-wrapper-with-link, .title-wrapper').forEach((wrapper) => {
      const tl = timeline(wrapper, 'top 88%');
      const heading = wrapper.querySelector('h2, .title');
      addSplitHeading(tl, heading, 0);
      add(tl, Array.from(wrapper.children).filter((el) => el !== heading && !el.contains(heading)), { autoAlpha: 0, y: 20, duration: 0.6 }, 0.2);
    });

    const items = all(section, '.grid > .grid__item');
    if (items.length) {
      gsap.set(items, { autoAlpha: 0, y: 50 });
      ScrollTrigger.batch(items, {
        start: 'top 92%',
        once: true,
        onEnter: (batch) =>
          gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out', clearProps: CLEAR }),
      });
    }

    reveal(all(section, '.center .button, .collection__view-all'), { y: 20, duration: 0.6 });
  }

  function cmIntro(tl, container, position = 0) {
    if (!container) return;
    add(tl, all(container, ':scope > .cm-label'), { autoAlpha: 0, y: 14, letterSpacing: '0.5em', duration: 0.9 }, position);
    addSplitHeading(tl, container.querySelector(':scope > .cm-heading'), position + 0.1);
    add(
      tl,
      all(container, ':scope > .cm-body, :scope > .cm-form__cost, :scope > .cm-btn'),
      { autoAlpha: 0, y: 24, duration: 0.8, stagger: 0.12 },
      position + 0.35
    );
  }

  function cmHero(root) {
    const tl = timeline(root, 'top 90%');
    add(tl, all(root, '.cm-hero__glow'), { autoAlpha: 0, scale: 1.4, duration: 1.8, ease: 'power2.out' }, 0);
    add(tl, all(root, '.cm-hero__eyebrow'), { autoAlpha: 0, y: 12, letterSpacing: '0.6em', duration: 1 }, 0.1);
    addSplitHeading(tl, root.querySelector('.cm-hero__heading'), 0.2);
    add(tl, all(root, '.cm-hero__sub'), { autoAlpha: 0, y: 20, duration: 0.8 }, '-=0.5');
    add(tl, all(root, '.cm-ticker'), { autoAlpha: 0, yPercent: 100, duration: 0.8 }, '-=0.6');
  }

  function cmStory(root) {
    const tl = timeline(root, 'top 75%');
    cmIntro(tl, root.querySelector('.cm-story__text'), 0);

    const media = root.querySelector('.cm-story__media');
    if (!media) return;
    setThenTo(
      tl,
      media,
      { clipPath: 'inset(100% 0% 0% 0% round 12px)' },
      { clipPath: 'inset(0% 0% 0% 0% round 12px)', duration: 1.3, ease: 'power4.inOut' },
      0.1
    );
    add(tl, all(media, 'video, img'), { scale: 1.25, duration: 1.6 }, 0.1);
    add(tl, all(media, '.cm-story__quote > *'), { autoAlpha: 0, y: 24, duration: 0.8, stagger: 0.15 }, 0.9);
  }

  function cmUsp(root) {
    const tl = timeline(root, 'top 80%');
    cmIntro(tl, root.querySelector('.cm-usp__intro'), 0);

    all(root, '.cm-usp__row').forEach((row, index) => {
      const rowTl = timeline(row, 'top 78%');
      const media = row.querySelector('.cm-usp__media');
      const fromRight = index % 2 === 1 && window.matchMedia('(min-width: 750px)').matches;
      add(rowTl, media, { autoAlpha: 0, x: fromRight ? 80 : -80, rotate: fromRight ? 2 : -2, duration: 1.1 }, 0);
      add(rowTl, all(row, '.cm-usp__media img'), { scale: 1.15, duration: 1.4 }, 0);
      add(rowTl, all(row, '.cm-usp__text > *'), { autoAlpha: 0, y: 30, duration: 0.8, stagger: 0.12 }, 0.25);
    });
  }

  function cmSteps(root) {
    const tl = timeline(root, 'top 75%');
    cmIntro(tl, root.querySelector('.cm-center'), 0);
    add(tl, all(root, '.cm-step'), { autoAlpha: 0, y: 60, duration: 0.9, stagger: 0.15 }, 0.3);
    add(
      tl,
      all(root, '.cm-step__num'),
      { scale: 0, rotate: -180, duration: 0.8, stagger: 0.15, ease: 'back.out(2)' },
      0.5
    );
    add(tl, all(root, '.cm-step__title, .cm-step__text'), { autoAlpha: 0, y: 14, duration: 0.6, stagger: 0.07 }, 0.7);
  }

  function cmMap(root) {
    const tl = timeline(root, 'top 78%');
    cmIntro(tl, root.querySelector('.cm-center'), 0);
    add(
      tl,
      all(root, '.cm-map'),
      { autoAlpha: 0, y: 70, scale: 0.94, duration: 1.15, ease: 'power4.out' },
      0.25
    );
    const canvas = root.querySelector('.cm-map__canvas');
    if (canvas) {
      setThenTo(
        tl,
        canvas,
        { clipPath: 'inset(10% 8% 10% 8% round 12px)' },
        { clipPath: 'inset(0% 0% 0% 0% round 12px)', duration: 1.15, ease: 'power3.inOut' },
        0.4
      );
    }
    add(tl, all(root, '.cm-map__head > *'), { autoAlpha: 0, y: -14, duration: 0.65, stagger: 0.1 }, 0.75);
    add(
      tl,
      all(root, '.cm-map__foot'),
      { autoAlpha: 0, y: 22, scale: 0.96, duration: 0.7, stagger: 0.12, ease: 'back.out(1.5)' },
      0.9
    );
  }

  function cmPlans(root) {
    const tl = timeline(root, 'top 78%');
    cmIntro(tl, root.querySelector('.cm-center'), 0);
    add(tl, all(root, '.cm-plan'), { autoAlpha: 0, y: 50, duration: 0.8, stagger: 0.12 }, 0.3);
    add(tl, all(root, '.cm-plan__cta'), { autoAlpha: 0, scale: 0.6, duration: 0.6, stagger: 0.12, ease: 'back.out(2)' }, 0.7);

    all(root, '.cm-plan__num').forEach((number, index) => {
      const text = number.textContent.trim();
      const target = parseInt(text, 10);
      if (!/^\d+$/.test(text) || !target) return;
      const counter = { value: 0 };
      number.textContent = '0';
      tl.to(
        counter,
        {
          value: target,
          duration: 1.2,
          ease: 'power2.out',
          onUpdate: () => (number.textContent = Math.round(counter.value)),
          onComplete: () => (number.textContent = text),
        },
        0.4 + index * 0.12
      );
    });
  }

  function cmCta(root) {
    const tl = timeline(root, 'top 85%');
    const container = root.querySelector('.cm-center');
    if (!container) return;
    add(tl, all(container, ':scope > .cm-label'), { autoAlpha: 0, y: 14, letterSpacing: '0.5em', duration: 0.9 }, 0);
    addSplitHeading(tl, container.querySelector(':scope > .cm-heading'), 0.1);
    add(tl, all(container, ':scope > .cm-body'), { autoAlpha: 0, y: 20, duration: 0.8 }, 0.35);
    add(tl, all(container, ':scope > .cm-btn'), { autoAlpha: 0, y: 20, scale: 0.8, duration: 0.8, ease: 'back.out(2)' }, 0.5);
  }

  function cmForm(root) {
    const tl = timeline(root, 'top 80%');
    add(tl, all(root, '.cm-form'), { autoAlpha: 0, y: 60, duration: 1 }, 0);
    cmIntro(tl, root.querySelector('.cm-form__header'), 0.2);
    add(
      tl,
      all(root, '.cm-form__fields > *, .cm-form__submit'),
      { autoAlpha: 0, y: 24, duration: 0.6, stagger: 0.07 },
      0.5
    );
  }

  function cmGallery(root) {
    const tl = timeline(root, 'top 80%');
    cmIntro(tl, root.querySelector('.cm-pg__intro'), 0);

    const desktop = window.matchMedia('(min-width: 990px)').matches;
    const overflow = () => parseFloat(getComputedStyle(root).getPropertyValue('--cm-pg-overflow')) || 60;
    const scrubbed = (trigger) => ({
      trigger,
      start: 'top bottom',
      end: 'bottom top',
      scrub: 0.8,
      invalidateOnRefresh: true,
    });

    all(root, '.cm-pg__item').forEach((item, index) => {
      const frame = item.querySelector('.cm-pg__frame');
      const image = frame && frame.querySelector('img, svg');
      const number = item.querySelector('.cm-pg__num');
      const fromRight = desktop && index % 2 === 1;

      const itemTl = timeline(item, 'top 80%');
      if (frame) {
        setThenTo(
          itemTl,
          frame,
          { clipPath: fromRight ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'power4.inOut' },
          0
        );
      }
      add(itemTl, all(item, '.cm-pg__text > *'), { autoAlpha: 0, y: 30, duration: 0.8, stagger: 0.12 }, 0.5);

      if (image) {
        gsap.fromTo(
          image,
          { y: () => -overflow() },
          { y: () => overflow(), ease: 'none', scrollTrigger: scrubbed(frame) }
        );
      }
      if (number) {
        gsap.from(number, { autoAlpha: 0, duration: 1.2, ease: 'power2.out', scrollTrigger: onceAt(item, 'top 85%') });
        gsap.fromTo(
          number,
          { yPercent: -62, y: 90 },
          { yPercent: -62, y: -90, ease: 'none', scrollTrigger: scrubbed(item) }
        );
      }
    });
  }

  function cmArc(root) {
    const tl = timeline(root, 'top 75%');
    add(tl, all(root, '.cm-arc__glow'), { autoAlpha: 0, scale: 0.4, duration: 1.6, ease: 'power2.out' }, 0);
    cmIntro(tl, root.querySelector('.cm-center'), 0.1);
    add(tl, all(root, '.cm-arc__stage-wrap'), { autoAlpha: 0, y: 90, scale: 0.9, duration: 1.4, ease: 'power4.out' }, 0.3);
    add(tl, all(root, '.cm-arc__info'), { autoAlpha: 0, y: 30, duration: 0.8 }, 0.8);
  }

  function cmFooter(root) {
    const cta = root.querySelector('.cm-footer__cta');
    if (cta) {
      const ctaTl = timeline(cta, 'top 88%');
      add(ctaTl, cta, { autoAlpha: 0, y: 60, scale: 0.96, duration: 1.1, ease: 'power4.out' }, 0);
      add(ctaTl, all(cta, '.cm-footer__cta-copy > *'), { autoAlpha: 0, y: 24, duration: 0.7, stagger: 0.08 }, 0.3);
      add(ctaTl, all(cta, '.cm-footer__promises li'), { autoAlpha: 0, scale: 0.7, duration: 0.5, stagger: 0.07, ease: 'back.out(2)' }, 0.6);
      add(ctaTl, all(cta, '.cm-footer__btn'), { autoAlpha: 0, x: 30, duration: 0.7, stagger: 0.1 }, 0.45);
    }

    const grid = root.querySelector('.cm-footer__grid');
    if (grid) {
      const gridTl = timeline(grid, 'top 92%');
      add(gridTl, all(grid, '.cm-footer__col'), { autoAlpha: 0, y: 40, duration: 0.8, stagger: 0.1 }, 0);
      add(gridTl, all(grid, '.cm-footer__logo img'), { autoAlpha: 0, scale: 0.6, rotate: -120, duration: 1.1, ease: 'back.out(1.6)' }, 0.1);
      add(gridTl, all(grid, '.cm-footer__social li'), { autoAlpha: 0, y: 14, duration: 0.5, stagger: 0.06 }, 0.5);
    }

    reveal(all(root, '.cm-footer__watermark'), { y: 80, duration: 1.4, ease: 'power4.out' }, null, 'top 100%');
    reveal(all(root, '.cm-footer__bottom'), { y: 20 }, null, 'top 100%');
  }

  function cmPrivateChef(root) {
    const hero = root.querySelector('.cm-pc__hero');
    if (hero) {
      const heroTl = timeline(hero, 'top 88%');
      add(heroTl, all(hero, '.cm-label'), { autoAlpha: 0, y: 14, letterSpacing: '0.45em', duration: 0.9 }, 0);
      addSplitHeading(heroTl, hero.querySelector('.cm-pc__title'), 0.12);
      add(heroTl, all(hero, '.cm-pc__lead'), { autoAlpha: 0, y: 28, duration: 0.85 }, 0.4);
      add(
        heroTl,
        all(hero, '.cm-pc__actions > *'),
        { autoAlpha: 0, y: 22, scale: 0.9, duration: 0.75, stagger: 0.1, ease: 'back.out(1.8)' },
        0.55
      );
      add(
        heroTl,
        all(hero, '.cm-pc__plate'),
        { autoAlpha: 0, scale: 0.55, rotate: -12, duration: 1.15, ease: 'back.out(1.5)' },
        0.25
      );
      add(heroTl, all(hero, '.cm-pc__plate b'), { autoAlpha: 0, y: 18, duration: 0.7 }, 0.7);
      add(heroTl, all(hero, '.cm-pc__plate span'), { autoAlpha: 0, y: 10, duration: 0.55 }, 0.85);
    }

    const strip = root.querySelector('.cm-pc__strip');
    if (strip) {
      const stripTl = timeline(strip, 'top 85%');
      add(
        stripTl,
        all(strip, '.cm-pc__strip-grid > *'),
        { autoAlpha: 0, y: 30, duration: 0.7, stagger: 0.1 },
        0
      );
      add(
        stripTl,
        all(strip, '.cm-pc__strip-grid strong'),
        { autoAlpha: 0, y: 12, duration: 0.55, stagger: 0.1 },
        0.15
      );
    }

    all(root, '.cm-pc__section').forEach((section) => {
      const head = section.querySelector('.cm-pc__head');
      if (head) {
        const headTl = timeline(head, 'top 84%');
        add(headTl, all(head, '.cm-label'), { autoAlpha: 0, y: 12, letterSpacing: '0.4em', duration: 0.8 }, 0);
        addSplitHeading(headTl, head.querySelector('.cm-heading'), 0.1);
      }

      const chips = section.querySelector('.cm-pc__chips');
      if (chips) {
        const chipTl = timeline(chips, 'top 88%');
        add(
          chipTl,
          all(chips, '.cm-pc__chip'),
          { autoAlpha: 0, y: 24, scale: 0.88, duration: 0.55, stagger: 0.06, ease: 'back.out(1.7)' },
          0
        );
      }

      const split = section.querySelector('.cm-pc__split');
      if (split) {
        const splitTl = timeline(split, 'top 80%');
        add(splitTl, all(split, '.cm-label'), { autoAlpha: 0, y: 12, letterSpacing: '0.4em', duration: 0.8 }, 0);
        addSplitHeading(splitTl, split.querySelector('.cm-heading'), 0.1);
        add(
          splitTl,
          all(split, '.cm-pc__list li'),
          { autoAlpha: 0, x: -24, duration: 0.55, stagger: 0.08 },
          0.35
        );
        add(
          splitTl,
          all(split, '.cm-pc__quote'),
          { autoAlpha: 0, x: 40, rotate: 1.5, duration: 0.95, ease: 'power3.out' },
          0.3
        );
        add(splitTl, all(split, '.cm-pc__quote small'), { autoAlpha: 0, y: 12, duration: 0.5 }, 0.75);
      }

      const steps = section.querySelector('.cm-pc__steps');
      if (steps) {
        const stepsTl = timeline(steps, 'top 82%');
        add(
          stepsTl,
          all(steps, '.cm-pc__step'),
          { autoAlpha: 0, y: 50, duration: 0.8, stagger: 0.12 },
          0
        );
        add(
          stepsTl,
          all(steps, '.cm-pc__step i'),
          { autoAlpha: 0, scale: 0, rotate: -120, duration: 0.7, stagger: 0.12, ease: 'back.out(2)' },
          0.2
        );
        add(
          stepsTl,
          all(steps, '.cm-pc__step h3, .cm-pc__step p'),
          { autoAlpha: 0, y: 14, duration: 0.55, stagger: 0.06 },
          0.4
        );
      }

      const formGrid = section.querySelector('.cm-pc__form-grid');
      if (formGrid) {
        const formTl = timeline(formGrid, 'top 80%');
        add(formTl, all(formGrid, '.cm-label'), { autoAlpha: 0, y: 12, letterSpacing: '0.4em', duration: 0.8 }, 0);
        addSplitHeading(formTl, formGrid.querySelector('.cm-heading'), 0.1);
        add(
          formTl,
          all(formGrid, '.cm-body, .cm-form__cost'),
          { autoAlpha: 0, y: 22, duration: 0.7, stagger: 0.1 },
          0.35
        );
        add(
          formTl,
          all(formGrid, '.cm-pc__form'),
          { autoAlpha: 0, y: 50, scale: 0.97, duration: 1, ease: 'power3.out' },
          0.25
        );
        add(
          formTl,
          all(formGrid, '.cm-form__fields > *:not([data-cm-auto-hide]), .cm-form__submit'),
          { autoAlpha: 0, y: 20, duration: 0.55, stagger: 0.06 },
          0.55
        );
      }
    });
  }

  function cmGiftCard(root) {
    const hero = root.querySelector('.cm-gc__hero');
    if (hero) {
      const heroTl = timeline(hero, 'top 88%');
      add(
        heroTl,
        all(hero, '.cm-gc__stage'),
        { autoAlpha: 0, x: -50, rotate: -4, duration: 1.1, ease: 'power3.out' },
        0
      );
      add(
        heroTl,
        all(hero, '.cm-gc__label-title, .cm-gc__label-sub, .cm-gc__rule, .cm-gc__amt, .cm-gc__row, .cm-gc__stamp'),
        { autoAlpha: 0, y: 18, duration: 0.55, stagger: 0.07 },
        0.25
      );
      addSplitHeading(heroTl, hero.querySelector('.cm-gc__title'), 0.15);
      add(heroTl, all(hero, '.cm-gc__lead'), { autoAlpha: 0, y: 24, duration: 0.75 }, 0.4);
      add(heroTl, all(hero, '.cm-gc__price'), { autoAlpha: 0, y: 16, duration: 0.6 }, 0.55);
      add(
        heroTl,
        all(hero, '.cm-gc__chips label'),
        { autoAlpha: 0, scale: 0.85, duration: 0.45, stagger: 0.05, ease: 'back.out(1.7)' },
        0.65
      );
      add(heroTl, all(hero, '.cm-gc__gift, .cm-gc__hint'), { autoAlpha: 0, y: 14, duration: 0.5, stagger: 0.08 }, 0.8);
      add(
        heroTl,
        all(hero, '.cm-gc__cta'),
        { autoAlpha: 0, y: 20, scale: 0.92, duration: 0.7, ease: 'back.out(1.8)' },
        0.95
      );
      add(heroTl, all(hero, '.cm-gc__fine'), { autoAlpha: 0, y: 12, duration: 0.5 }, 1.1);
    }

    const strip = root.querySelector('.cm-gc__strip');
    if (strip) {
      reveal(strip, { y: 30, duration: 0.8 }, strip, 'top 90%');
    }

    const how = root.querySelector('.cm-gc__how');
    if (how) {
      const howTl = timeline(how, 'top 80%');
      addSplitHeading(howTl, how.querySelector('.cm-gc__t'), 0);
      add(
        howTl,
        all(how, '.cm-gc__steps li'),
        { autoAlpha: 0, y: 45, duration: 0.75, stagger: 0.12 },
        0.25
      );
      add(
        howTl,
        all(how, '.cm-gc__steps b'),
        { autoAlpha: 0, scale: 0, rotate: -140, duration: 0.65, stagger: 0.12, ease: 'back.out(2)' },
        0.4
      );
      add(
        howTl,
        all(how, '.cm-gc__steps h3, .cm-gc__steps p'),
        { autoAlpha: 0, y: 14, duration: 0.55, stagger: 0.06 },
        0.55
      );
    }

    const faq = root.querySelector('.cm-gc__faq');
    if (faq) {
      const faqTl = timeline(faq, 'top 82%');
      addSplitHeading(faqTl, faq.querySelector('.cm-gc__t'), 0);
      add(
        faqTl,
        all(faq, 'details'),
        { autoAlpha: 0, y: 28, duration: 0.65, stagger: 0.1 },
        0.25
      );
    }

    const reviews = root.querySelector('.cm-gc__reviews');
    if (reviews) {
      const head = reviews.querySelector('.cm-gc__rv-head');
      if (head) {
        const headTl = timeline(head, 'top 84%');
        addSplitHeading(headTl, head.querySelector('.cm-gc__t'), 0);
        add(headTl, all(head, '.cm-gc__rv-sum'), { autoAlpha: 0, y: 18, duration: 0.7 }, 0.25);
      }

      const cards = all(reviews, '.cm-gc__rv-card');
      if (cards.length) {
        ScrollTrigger.batch(cards, {
          start: 'top 90%',
          once: true,
          onEnter: (batch) => {
            gsap.fromTo(
              batch,
              { autoAlpha: 0, y: 40, scale: 0.96 },
              {
                autoAlpha: 1,
                y: 0,
                scale: 1,
                duration: 0.75,
                stagger: 0.1,
                ease: 'power3.out',
                clearProps: CLEAR,
              }
            );
          },
        });
        gsap.set(cards, { autoAlpha: 0 });
      }

      const form = reviews.querySelector('.cm-gc__rv-form');
      if (form) {
        const formTl = timeline(form, 'top 85%');
        add(formTl, form, { autoAlpha: 0, y: 40, duration: 0.9, ease: 'power3.out' }, 0);
        add(
          formTl,
          all(form, 'h3, fieldset, .cm-gc__rv-f, .cm-gc__drop, .cm-gc__cta'),
          { autoAlpha: 0, y: 18, duration: 0.55, stagger: 0.07 },
          0.2
        );
      }
    }
  }

  function cmContactPage(root) {
    const head = root.querySelector('.cmc__head');
    if (head) {
      const headTl = timeline(head, 'top 88%');
      addSplitHeading(headTl, head.querySelector('.cmc__title'), 0);
      add(headTl, all(head, '.cmc__lead'), { autoAlpha: 0, y: 24, duration: 0.8 }, 0.25);
      add(
        headTl,
        all(head, '.cmc__stamp'),
        { autoAlpha: 0, scale: 0.6, rotate: -18, duration: 1, ease: 'back.out(1.6)' },
        0.2
      );
      add(headTl, all(head, '.cmc__stamp b'), { autoAlpha: 0, y: 14, duration: 0.55 }, 0.55);
    }

    const panel = root.querySelector('.cmc__panel');
    if (panel) {
      const panelTl = timeline(panel, 'top 82%');
      add(panelTl, panel, { autoAlpha: 0, x: -40, duration: 0.95, ease: 'power3.out' }, 0);
      add(panelTl, all(panel, 'h3'), { autoAlpha: 0, y: 16, duration: 0.6 }, 0.15);
      add(
        panelTl,
        all(panel, '.cmc__item'),
        { autoAlpha: 0, x: -20, duration: 0.55, stagger: 0.1 },
        0.3
      );
      add(
        panelTl,
        all(panel, '.cmc__ico'),
        { autoAlpha: 0, scale: 0, duration: 0.5, stagger: 0.1, ease: 'back.out(2)' },
        0.4
      );
      add(panelTl, all(panel, '.cmc__more > *'), { autoAlpha: 0, y: 16, duration: 0.55, stagger: 0.08 }, 0.55);
      add(
        panelTl,
        all(panel, '.cmc__call'),
        { autoAlpha: 0, y: 18, scale: 0.94, duration: 0.65, ease: 'back.out(1.7)' },
        0.7
      );
    }

    const ticket = root.querySelector('.cmc__ticket');
    if (ticket) {
      const ticketTl = timeline(ticket, 'top 82%');
      add(
        ticketTl,
        ticket,
        { autoAlpha: 0, x: 40, rotate: 1.2, duration: 1, ease: 'power3.out' },
        0
      );
      add(ticketTl, all(ticket, '.cmc__stub > *'), { autoAlpha: 0, y: 14, duration: 0.55, stagger: 0.08 }, 0.2);
      add(
        ticketTl,
        all(ticket, '.cmc__field, .cmc__row'),
        { autoAlpha: 0, y: 20, duration: 0.5, stagger: 0.07 },
        0.35
      );
      add(
        ticketTl,
        all(ticket, '.cmc__send'),
        { autoAlpha: 0, y: 18, scale: 0.92, duration: 0.65, ease: 'back.out(1.8)' },
        0.65
      );
      add(ticketTl, all(ticket, '.cmc__note'), { autoAlpha: 0, y: 10, duration: 0.45 }, 0.8);
    }
  }

  const cmHandlers = {
    footer: cmFooter,
    arc: cmArc,
    gallery: cmGallery,
    hero: cmHero,
    story: cmStory,
    usp: cmUsp,
    steps: cmSteps,
    map: cmMap,
    plans: cmPlans,
    cta: cmCta,
    form: cmForm,
    'private-chef': cmPrivateChef,
    'gift-card': cmGiftCard,
    'contact-page': cmContactPage,
  };

  function chefMatt(section) {
    const root = section.querySelector('[data-cm]');
    const run = root && cmHandlers[root.dataset.cm];
    if (run) run(root);
    else generic(section);
  }

  function foodHero(root) {
    const tl = gsap.timeline({ delay: 0.2, defaults: { ease: 'power3.out', clearProps: CLEAR } });
    add(tl, all(root, '.food-hero__kicker'), { autoAlpha: 0, y: 20, letterSpacing: '0.5em', duration: 0.9 }, 0);
    add(tl, all(root, '.food-hero__title-main'), { autoAlpha: 0, yPercent: 40, scale: 0.9, duration: 1.1, ease: 'power4.out' }, 0.1);
    add(tl, all(root, '.food-hero__title-accent'), { autoAlpha: 0, y: 30, letterSpacing: '0.3em', duration: 1 }, 0.3);
    add(tl, all(root, '.food-hero__text, .food-hero__btn, .food-hero__proof'), { autoAlpha: 0, y: 24, duration: 0.8, stagger: 0.1 }, 0.5);
    add(tl, all(root, '.food-hero__avatar'), { autoAlpha: 0, x: -14, scale: 0.6, duration: 0.6, stagger: 0.08, ease: 'back.out(2)' }, 0.8);
    add(tl, all(root, '.food-hero__proof .food-star'), { autoAlpha: 0, scale: 0, rotate: -90, duration: 0.5, stagger: 0.06, ease: 'back.out(2.5)' }, 1);
    if (root.classList.contains('food-hero--wide')) {
      add(tl, all(root, '.food-hero__product'), { autoAlpha: 0, scale: 1.12, duration: 1.6, ease: 'power2.out' }, 0.1);
    } else {
      add(tl, all(root, '.food-hero__product'), { autoAlpha: 0, scale: 0.6, rotate: -14, y: 60, duration: 1.4, ease: 'back.out(1.4)' }, 0.2);
    }
    add(tl, all(root, '.food-hero__float'), { autoAlpha: 0, scale: 0, duration: 0.9, stagger: 0.08, ease: 'back.out(2)' }, 0.7);
    add(tl, all(root, '.food-hero__seal'), { autoAlpha: 0, scale: 0, rotate: -180, duration: 1.1, ease: 'back.out(1.6)' }, 0.9);

    const image = root.querySelector('.food-hero__img');
    if (image) {
      gsap.to(image, {
        yPercent: 10,
        ease: 'none',
        scrollTrigger: { trigger: root, start: 'top top', end: 'bottom top', scrub: 0.6 },
      });
    }
  }

  function foodMenu(root) {
    const tl = timeline(root, 'top 80%');
    add(tl, all(root, '.food-tabs'), { autoAlpha: 0, y: 30, duration: 0.8 }, 0);
    add(tl, all(root, '.food-tab'), { autoAlpha: 0, y: 14, duration: 0.5, stagger: 0.05 }, 0.2);

    const spot = root.querySelector('.food-spot');
    if (spot) {
      const spotTl = timeline(spot, 'top 80%');
      add(spotTl, spot, { autoAlpha: 0, y: 60, duration: 1, ease: 'power4.out' }, 0);
      add(spotTl, all(spot, '.food-spot__platform'), { autoAlpha: 0, scale: 0.6, duration: 1, ease: 'power3.out' }, 0.2);
      add(spotTl, all(spot, '.food-spot__product'), { autoAlpha: 0, y: -80, scale: 0.8, duration: 1.2, ease: 'bounce.out' }, 0.35);
      add(spotTl, all(spot, '.food-spot__gallery > *, .food-spot__thumbs > *'), { autoAlpha: 0, x: -20, duration: 0.5, stagger: 0.06 }, 0.4);
      add(spotTl, visible(all(spot, '.food-spot__info > *')), { autoAlpha: 0, x: 30, duration: 0.6, stagger: 0.07 }, 0.4);
      add(spotTl, all(spot, '.food-spot__trust li'), { autoAlpha: 0, y: 16, duration: 0.5, stagger: 0.07 }, 0.8);
    }

    const heading = root.querySelector('.food-heading');
    if (heading) {
      const headTl = timeline(heading, 'top 85%');
      add(headTl, all(heading, '.food-heading__line'), { scaleX: 0, duration: 1, ease: 'power3.inOut' }, 0);
      add(headTl, all(heading, '.food-heading__title'), { autoAlpha: 0, y: 24, duration: 0.8 }, 0.2);
      add(headTl, all(heading, '.food-heading__icon'), { autoAlpha: 0, scale: 0, rotate: -90, duration: 0.6, ease: 'back.out(2.5)' }, 0.5);
    }

    const grid = root.querySelector('.food-grid');
    const cards = grid ? all(grid, '.food-card').filter((card) => !card.hidden) : [];
    if (cards.length) {
      ScrollTrigger.batch(cards, {
        start: 'top 90%',
        once: true,
        onEnter: (batch) => {
          const pending = batch.filter((card) => card.style.visibility === 'hidden');
          if (!pending.length) return;
          gsap.fromTo(
            pending,
            { autoAlpha: 0, y: 50, scale: 0.94 },
            { autoAlpha: 1, y: 0, scale: 1, duration: 0.8, stagger: 0.08, ease: 'power3.out', clearProps: CLEAR }
          );
        },
      });
      gsap.set(cards, { autoAlpha: 0 });
    }
    reveal(all(root, '.food-more'), { y: 20 }, root.querySelector('.food-more'), 'top 95%');
  }

  function foodFeatures(root) {
    const tl = timeline(root, 'top 85%');
    add(tl, all(root, '.food-features__item'), { autoAlpha: 0, y: 40, duration: 0.8, stagger: 0.1 }, 0);
    add(tl, all(root, '.food-features__icon'), { scale: 0, rotate: -30, duration: 0.7, stagger: 0.1, ease: 'back.out(2)' }, 0.25);
  }

  const foodHandlers = { hero: foodHero, menu: foodMenu, features: foodFeatures };

  function food(section) {
    const root = section.querySelector('[data-food]');
    const run = root && foodHandlers[root.dataset.food];
    if (run) run(root);
    else generic(section);
  }

  function generic(section) {
    const container = section.querySelector('.page-width, .page-width--narrow');
    const items = container ? visible(Array.from(container.children)) : [];
    reveal(items.length ? items : section, { y: 40, stagger: 0.12 }, section, 'top 85%');
  }

  function mealPlan7(section) {
    const root = section.querySelector('#mp7-x');
    if (!root) return;
    root.classList.add('mp7-motion');

    const playHeading = (heading, start = 'top 88%') => {
      if (!heading || !hasText(heading)) return;
      const tl = timeline(heading, start);
      addSplitHeading(tl, heading, 0);
    };

    const head = root.querySelector('.mp7-top .mp7-head');
    if (head) {
      const tl = timeline(head, 'top 90%');
      addSplitHeading(tl, head.querySelector('h2'), 0);
      add(tl, all(head, 'p, .mp7-tabs'), { autoAlpha: 0, y: 24, duration: 0.85, stagger: 0.1, ease: 'power3.out' }, 0.15);
    }

    const grid = root.querySelector('.mp7-grid');
    const meals = all(grid, '.mp7-meal');
    if (meals.length) {
      const photos = meals.map((meal) => meal.querySelector('.mp7-img img, .mp7-img .mp7-ph')).filter(Boolean);
      gsap.set(photos, { transformOrigin: 'center center' });
      const tl = timeline(grid, 'top 84%');
      add(tl, meals, { autoAlpha: 0, y: 48, scale: 0.94, duration: 1, stagger: 0.08, ease: 'power3.out' }, 0);
      add(tl, photos, { scale: 1.18, duration: 1.25, stagger: 0.08, ease: 'power3.out' }, 0);
    }

    all(root, '.mp7-side > .mp7-rev').forEach((card, index) => {
      const tl = timeline(card, 'top 88%');
      add(tl, card, { autoAlpha: 0, x: 40, duration: 0.9, delay: index * 0.06, ease: 'power3.out' }, 0);
      add(tl, all(card, 'img'), { scale: 1.12, duration: 1.15, ease: 'power3.out' }, 0);
    });

    const way = root.querySelector('.mp7-way');
    if (way) {
      playHeading(way.querySelector('h2'));
      const wayMeals = all(way, '.mp7-meal');
      const wayPhotos = wayMeals.map((meal) => meal.querySelector('img')).filter(Boolean);
      gsap.set(wayPhotos, { transformOrigin: 'center center' });
      const tl = timeline(way.querySelector('.mp7-car') || way, 'top 84%');
      add(tl, way.querySelector('.mp7-tabs'), { autoAlpha: 0, y: 16, duration: 0.6 }, 0);
      add(tl, wayMeals, { autoAlpha: 0, y: 36, duration: 0.9, stagger: 0.12, ease: 'power3.out' }, 0.1);
      add(tl, wayPhotos, { scale: 1.14, duration: 1.15, stagger: 0.12, ease: 'power3.out' }, 0.1);
    }

    const feat = root.querySelector('.mp7-feat');
    if (feat) {
      const items = all(feat, ':scope > div');
      const icons = all(feat, '.mp7-feat__icon');
      gsap.set(icons, { transformOrigin: 'center center' });
      const tl = timeline(feat, 'top 86%');
      add(tl, items, { autoAlpha: 0, y: 28, duration: 0.8, stagger: 0.1, ease: 'power3.out' }, 0);
      add(tl, icons, { scale: 0, rotation: -12, duration: 0.7, stagger: 0.1, ease: 'back.out(1.8)' }, 0.05);
    }

    const tst = root.querySelector('.mp7-tst');
    if (tst) {
      playHeading(tst.querySelector('h2'));
      reveal(all(tst, '.mp7-q'), { y: 30, stagger: 0.12, duration: 0.85, ease: 'power3.out' }, tst.querySelector('.mp7-car') || tst, 'top 86%');
    }

    const how = root.querySelector('.mp7-how');
    if (how) {
      playHeading(how.querySelector('h3'));
      const steps = all(how, '.mp7-st');
      const nums = all(how, '.mp7-st i');
      gsap.set(nums, { transformOrigin: 'center center' });
      const tl = timeline(steps[0] || how, 'top 86%');
      add(tl, steps, { autoAlpha: 0, x: -28, duration: 0.75, stagger: 0.12, ease: 'power3.out' }, 0);
      add(tl, nums, { scale: 0, duration: 0.55, stagger: 0.12, ease: 'back.out(2)' }, 0.08);
    }

    const area = root.querySelector('.mp7-area');
    if (area) {
      playHeading(area.querySelector('h3'));
      const frame = area.querySelector('.mp7-map');
      const photo = area.querySelector('.mp7-map img');
      if (photo) gsap.set(photo, { transformOrigin: 'center center' });
      const tl = timeline(frame || area, 'top 84%');
      add(tl, frame, { autoAlpha: 0, y: 24, duration: 0.8, ease: 'power3.out' }, 0);
      add(tl, photo, { scale: 1.16, duration: 1.3, ease: 'power3.out' }, 0);
      add(tl, area.querySelector('.mp7-btn'), { autoAlpha: 0, y: 16, duration: 0.6 }, 0.25);
    }

    const cta = root.querySelector('.mp7-cta');
    if (cta) {
      const cols = Array.from(cta.children);
      const tl = timeline(cta, 'top 82%');
      add(tl, cols[0], { autoAlpha: 0, x: -36, duration: 0.9, ease: 'power3.out' }, 0);
      add(tl, cols[1], { autoAlpha: 0, x: 36, duration: 0.9, ease: 'power3.out' }, 0.08);
      all(cta, '.mp7-stats > div').forEach((stat, index) => {
        const number = stat.querySelector('b');
        const label = stat.querySelector('span');
        if (!number) return;
        const raw = number.textContent.trim();
        const match = raw.match(/\d+/);
        add(tl, stat, { autoAlpha: 0, y: 18, duration: 0.6 }, 0.2 + index * 0.08);
        if (!match) return;
        const target = parseInt(match[0], 10);
        const suffix = raw.slice(match.index + match[0].length);
        const prefix = raw.slice(0, match.index);
        const counter = { n: 0 };
        tl.to(counter, {
          n: target,
          duration: 1.35,
          ease: 'power2.out',
          onUpdate: () => {
            number.textContent = `${prefix}${Math.round(counter.n)}${suffix}`;
          },
        }, 0.25 + index * 0.08);
        if (label) add(tl, label, { autoAlpha: 0, y: 8, duration: 0.45 }, 0.35 + index * 0.08);
      });
    }

    const faq = root.querySelector('.mp7-faq');
    if (faq) {
      playHeading(faq.querySelector('h2'));
      reveal(all(faq, 'details'), { y: 20, stagger: 0.08, duration: 0.65 }, faq, 'top 86%');
    }

    const popular = root.querySelector('.mp7-pop');
    if (popular) {
      playHeading(popular.previousElementSibling);
      const dishes = all(popular, 'figure');
      const shots = all(popular, 'img');
      gsap.set(shots, { transformOrigin: 'center center' });
      const tl = timeline(popular, 'top 86%');
      add(tl, dishes, { autoAlpha: 0, y: 30, duration: 0.75, stagger: 0.06, ease: 'power3.out' }, 0);
      add(tl, shots, { scale: 1.12, duration: 1, stagger: 0.06, ease: 'power3.out' }, 0);
    }

    const favorites = root.querySelector('.mp7-fav');
    if (favorites) {
      playHeading(favorites.previousElementSibling);
      const items = all(favorites, ':scope > div');
      const shots = all(favorites, 'img');
      gsap.set(shots, { transformOrigin: 'center center' });
      const tl = timeline(favorites, 'top 88%');
      add(tl, items, { autoAlpha: 0, y: 24, scale: 0.96, duration: 0.7, stagger: 0.07, ease: 'power3.out' }, 0);
      add(tl, shots, { scale: 1.12, duration: 0.9, stagger: 0.07, ease: 'power3.out' }, 0);
    }
  }

  const handlers = [
    { match: '#mp7-x', run: mealPlan7 },
    { match: '[data-food]', run: food },
    { match: '[data-cm]', run: chefMatt },
    { match: '.announcement-bar-section', run: announcementBar },
    { match: '.section-header', run: header },
    // The home carousel owns its own GSAP timeline; keep the generic banner
    // reveal/parallax from competing with slide transitions.
    { match: '.home-banner-slider', run: () => {} },
    { match: '.feature-type1', run: featureGrid },
    { match: '.image-with-text', run: imageWithText },
    { match: '.banner', run: imageBanner },
    { match: '.product__media-wrapper', run: product },
    { match: '.footer', run: footer },
    { match: '.collapsible-content', run: collapsibleContent },
    { match: '.rich-text', run: richText },
    { match: '.grid > .grid__item', run: cardGrid },
  ];

  function initSection(section) {
    if (contexts.has(section)) contexts.get(section).revert();
    const handler = handlers.find(({ match }) => section.matches(match) || section.querySelector(match));
    try {
      contexts.set(
        section,
        gsap.context(() => (handler ? handler.run : generic)(section), section)
      );
    } catch (error) {
      console.warn('GSAP animation skipped for', section.id, error);
    }
  }

  function scrollProgress() {
    const bar = document.createElement('div');
    bar.className = 'gsap-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    gsap.to(bar, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
  }

  function init() {
    document.querySelectorAll('.shopify-section').forEach(initSection);
    scrollProgress();
    release();
    ScrollTrigger.refresh();
  }

  const fontsReady = document.fonts
    ? Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 800))])
    : Promise.resolve();
  fontsReady.then(init);

  window.addEventListener('load', () => ScrollTrigger.refresh());

  document.addEventListener('shopify:section:load', (event) => {
    initSection(event.target);
    ScrollTrigger.refresh();
  });

  document.addEventListener('shopify:section:unload', (event) => {
    const context = contexts.get(event.target);
    if (context) context.revert();
    contexts.delete(event.target);
  });
})();
