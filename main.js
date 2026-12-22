gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const compact = matchMedia('(max-width:760px),(max-aspect-ratio:1/1)');

/* ---------- Kanji cut-outs ---------- */

// Resting place of each kanji on a wide screen, as fractions of the screen height (or width for left and right).
const POSES = {
  yama: { size: 1.11, right: .028, y: .022 }, shitsu: { size: 1.045, left: -.028, y: -.027 }, yu: { size: 1.33, left: -.05, y: -.167 },
  shoku: { size: 1.045, left: -.042, y: -.022 }, michi: { size: 1.02, right: 0, y: -.011 }, yado: { size: 1.04, right: -.006, y: -.007 },
};

// zoom: 0 the kanji is whole, 1 you have passed through its widest stroke. enter: 0 small, 1 full size.
function cutout(scene) {
  const svg = $('.mask', scene), path = $('path', svg), pose = POSES[scene.dataset.pose];
  const [fx, fy, r] = path.dataset.focus.split(' ').map(Number), hero = scene.dataset.pose === 'yama', last = scene.dataset.pose === 'yado';
  const state = { zoom: 0, enter: 1, intro: 0 };
  let W, H, x0, y0, s0, s1;
  const draw = () => {
    const z = Math.max(state.zoom, state.intro);
    svg.style.visibility = z >= 1 ? 'hidden' : '';
    if (z >= 1) return;
    const grow = .5 + .5 * state.enter, a = s0 * grow, inset = 500 * s0 * (1 - grow);
    const s = a * (s1 / a) ** z;
    const cx = gsap.utils.interpolate(x0 + inset + fx * a, W / 2, z), cy = gsap.utils.interpolate(y0 + inset + fy * a, H / 2, z);
    path.setAttribute('transform', `translate(${cx - fx * s} ${cy - fy * s}) scale(${s})`);
  };
  const measure = () => {
    W = svg.clientWidth; H = svg.clientHeight;
    let size;
    if (compact.matches) {
      size = Math.min(W * (hero ? 1.08 : 1.15), H * .54);
      x0 = (W - size) / 2;
      y0 = last ? (H - size) / 2 : H - size - (hero ? 76 : 6);
    } else {
      size = Math.min(pose.size * H, last ? W - 470 : W * (pose.size > 1.2 ? .83 : .66)); // 470 leaves room for the form
      x0 = 'left' in pose ? pose.left * W : W - size - pose.right * W;
      y0 = pose.y * H + (pose.size * H - size) / 2;
      if (hero) y0 = Math.max(y0, 122 - .125 * size); // keep the peak below the links
    }
    s0 = size / 1000;
    s1 = Math.max(W, H) / 2 / r * 1.1;
    draw();
  };
  new ResizeObserver(measure).observe(svg);
  measure();
  return { scene, state, draw };
}
const cuts = Object.fromEntries($$('.scene').map(s => [s.dataset.pose, cutout(s)]));

/* ---------- Loading screen, then the disclaimer, on every visit ---------- */

const loader = $('.loader'), notice = $('.notice'), calm = matchMedia('(prefers-reduced-motion:reduce)');
loader.close(); loader.showModal(); // reopened as a modal so the page behind cannot be scrolled or tabbed into
loader.addEventListener('cancel', e => e.preventDefault());
{
  const photos = [...document.images], bar = $('p', loader);
  let ready = 0;
  const all = photos.map(p => p.decode().catch(() => {}).then(() => { // a photo that fails must not hold up the page
    const percent = Math.round(++ready / photos.length * 100);
    loader.style.setProperty('--done', percent + '%');
    bar.setAttribute('aria-valuenow', percent);
    bar.textContent = `Loading ${percent}%`;
  }));
  // shortcut: opens after 30 seconds even if a photo has stalled, raise it if the photos get much heavier
  Promise.race([Promise.all([...all, document.fonts.ready]), new Promise(r => setTimeout(r, 3e4))]).then(() => {
    const open = () => { loader.close(); notice.showModal(); };
    loader.classList.add('leaving');
    if (calm.matches) open();
    else gsap.fromTo(loader, { clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 100% 0%)', delay: .35, duration: .8, ease: 'power3.inOut', onComplete: open });
  });
}

/* ---------- Menu ---------- */

const menu = $('.menu');
$('.menu-button').addEventListener('click', () => {
  menu.showModal();
  if (!calm.matches) gsap.from('.menu a', { xPercent: 60, opacity: 0, duration: .6, stagger: .06, ease: 'power3.out', clearProps: 'transform,opacity' });
});
menu.addEventListener('click', e => { if (e.target.closest('a,.menu-close')) menu.close(); });

/* ---------- Chapter tabs ---------- */

const tabs = $$('.rail a');
[['#top', '#top'], ['#rooms', '#rooms'], ['.rooms', '#rooms'], ['#baths', '#baths'], ['#dinner', '#dinner'], ['#road', '#road'], ['.ride', '#road'], ['.stay', '#book']].forEach(([trigger, href]) =>
  ScrollTrigger.create({ trigger, start: 'top center', end: trigger === '.stay' ? 'max' : 'bottom center', onToggle: self => self.isActive && tabs.forEach(t =>
    t.getAttribute('href') === href ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')) }));

/* ---------- Motion ---------- */

// Wraps each character so it can move alone; screen readers get the whole line.
function chars(el) {
  if (!el.dataset.split) {
    el.dataset.split = 1;
    const said = document.createElement('span'); said.className = 'vh'; said.textContent = el.textContent;
    const walk = n => [...n.childNodes].forEach(c => {
      if (c.nodeType === 3) c.replaceWith(...[...c.textContent.trim()].map(t => { const s = document.createElement('span'); s.className = 'c'; s.setAttribute('aria-hidden', 'true'); s.textContent = t; return s; }));
      else walk(c);
    });
    walk(el); el.prepend(said);
  }
  return $$('.c', el);
}

gsap.matchMedia().add('(prefers-reduced-motion:no-preference)', () => {
  const root = document.documentElement;
  root.classList.add('motion');

  // Lightly weighted scroll: a higher lerp is lighter. While a dialog is open the browser handles the wheel, so the page behind stays put.
  const lenis = new Lenis({ lerp: .12, autoRaf: true, anchors: { duration: 1.6 }, virtualScroll: () => !$('dialog[open]') });
  lenis.on('scroll', ScrollTrigger.update);

  const play = (trigger, extra) => gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger, start: 'top top', end: 'bottom bottom', scrub: .6, ...extra } });
  const openers = {};

  Object.entries(cuts).forEach(([name, { scene, state, draw }]) => {
    const flip = scene.classList.contains('flip') || name === 'yama' ? -1 : 1, last = name === 'yado';
    const tl = openers[name] = play(last ? $('.run', scene) : scene);

    if (name !== 'yama') {
      state.enter = 0;
      gsap.to(state, { enter: 1, ease: 'none', onUpdate: draw, scrollTrigger: { trigger: scene, start: 'top bottom', end: 'top top', scrub: .6 } });
    }
    if (last) return;

    tl.to(state, { zoom: 1, duration: 4, ease: 'power1.in', onUpdate: draw }, 0)
      .to($('.title .jp', scene), { xPercent: 160 * flip, opacity: 0, duration: 1.4, ease: 'power2.in' }, .2)
      .to($('.title .en', scene), { x: 160 * flip, opacity: 0, duration: 1.2, ease: 'power2.in' }, .3);
    const letters = chars($('.title .jp', scene));
    if (name !== 'yama') gsap.from(letters, { yPercent: i => i % 2 ? 160 : -160, opacity: 0, stagger: .08, ease: 'power2.out', scrollTrigger: { trigger: scene, start: 'top 65%', end: 'top top', scrub: .6 } });
  });

  // 山: mist lifts, then two strokes drop in from the top carrying the introduction
  const slabs = $$('.valley .slab'), valley = $('.valley .jp');
  openers.yama
    .to('.hero .links,.hero .open>.button', { y: compact.matches ? 160 : -140, duration: 1, ease: 'power2.in' }, .2)
    .fromTo('.hero .cam img', { scale: 1.25 }, { scale: 1, duration: 8 }, 0)
    .to('.mist i:first-child', { xPercent: -45, opacity: 0, duration: 7 }, 0)
    .to('.mist i:last-child', { xPercent: 45, opacity: 0, duration: 7 }, 0)
    .from(slabs[0], { yPercent: -101, duration: 1.2, ease: 'power2.out' }, 4)
    .from(slabs[1], { yPercent: -101, duration: 1.6, ease: 'power2.out' }, 4.3)
    .from(chars(valley), { yPercent: -250, opacity: 0, duration: .8, stagger: .12, ease: 'back.out(1.4)' }, 5.3)
    .from('.valley p', { y: 60, opacity: 0, duration: .8, ease: 'power2.out' }, 6.2)
    .to({}, { duration: 1.4 });

  // 室: sliding doors shut on the garden, and the rooms come up over them
  openers.shitsu
    .fromTo('#rooms .cam img', { scale: 1.3 }, { scale: 1, duration: 5 }, 0)
    .from('.doors i:first-child', { xPercent: -101, duration: 1.6, ease: 'power2.inOut' }, 4.6)
    .from('.doors i:last-child', { xPercent: 101, duration: 1.6, ease: 'power2.inOut' }, 4.6);
  $$('.rooms article').forEach((a, i) => {
    const wide = !compact.matches;
    if (wide) gsap.fromTo(a, { y: [120, 320, 200][i] }, { y: [-40, -120, 0][i], ease: 'none', scrollTrigger: { trigger: '.rooms', start: 'top bottom', end: 'bottom top', scrub: .6 } });
    const st = { trigger: a, start: 'top 95%', end: 'top 35%', scrub: .6 };
    gsap.fromTo($('.pic', a), { clipPath: i % 2 ? 'inset(0% 0% 100% 0%)' : 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'power1.out', scrollTrigger: st });
    gsap.fromTo($('img', a), { scale: 1.5 }, { scale: 1.05, ease: 'none', scrollTrigger: { ...st, end: 'bottom top' } });
  });

  // 湯: four bars slide over the water and become the baths
  const bars = $$('.baths li');
  openers.yu
    .fromTo('#baths .cam img', { scale: 1 }, { scale: 1.25, duration: 8 }, 0)
    .from(bars, { xPercent: -101, duration: 1.5, stagger: .45, ease: 'power3.out' }, 4.4)
    .from($$('.baths .pic'), { scaleX: 0, duration: 1.5, stagger: .45, ease: 'power2.out' }, 4.9)
    .from($$('.baths .pic img'), { scaleX: 1.6, scaleY: 1.2, duration: 1.5, stagger: .45, ease: 'power2.out' }, 4.9)
    .from($$('.baths li>div:last-child'), { x: 260, opacity: 0, duration: 1.2, stagger: .45, ease: 'power3.out' }, 5.1)
    .to({}, { duration: 1.2 });

  // 食: the plate turns, then the menu unrolls right to left, the way it is read
  const courses = $('.courses');
  openers.shoku
    .fromTo('#dinner .cam img', { rotation: -5, scale: 1.2 }, { rotation: 9, scale: 1.45, duration: 5.5 }, 0)
    .fromTo(courses, { x: () => -courses.offsetWidth }, { x: 0, duration: 11 }, 4)
    .fromTo($$('.courses .pic img'), { scale: 1.35, xPercent: -12 }, { scale: 1.35, xPercent: 12, duration: 11 }, 4)
    .to({}, { duration: .5 });

  // 道: up the steps, then down the line and up the road
  openers.michi.fromTo('#road .cam img', { scale: 1 }, { scale: 1.5, transformOrigin: '47% 45%', duration: 4.4 }, 0);
  play('.ride')
    .fromTo('.ride', { '--p': 0 }, { '--p': 1, duration: 10 }, 0)
    .fromTo('.rail-pic img', { scale: 1 }, { scale: 2.1, transformOrigin: '40% 50%', duration: 10 }, 0)
    .from('.rail-pic', { width: () => compact.matches ? '100%' : '100vw', duration: 3, ease: 'power2.out' }, 4.5)
    .from('.road-pic', { xPercent: 120, duration: 3, ease: 'power2.out' }, 4.5)
    .fromTo('.road-pic img', { scale: 1 }, { scale: 1.6, transformOrigin: '68% 58%', duration: 5.5 }, 4.5)
    .from('.ride li:nth-child(n+2)', { y: 90, opacity: 0, duration: 1.8, stagger: 3.2, ease: 'power3.out' }, 2.6);

  // 宿: the journey ends by pulling back out of the kanji while the lamps come on
  const inn = cuts.yado;
  inn.state.zoom = 1;
  openers.yado
    .fromTo('.stay .dusk', { opacity: .8 }, { opacity: 0, duration: 4, ease: 'power1.out' }, 0)
    .fromTo('.stay .cam img', { scale: 1.35 }, { scale: 1, duration: 10 }, 0)
    .fromTo(inn.state, { zoom: 1 }, { zoom: 0, duration: 4.6, ease: 'power1.out', onUpdate: inn.draw }, 1)
    .to({}, { duration: 4.4 });
  gsap.from(chars($('.book .jp')), { yPercent: i => i % 2 ? 160 : -160, opacity: 0, stagger: .08, ease: 'power2.out', scrollTrigger: { trigger: '.book', start: 'top 70%', end: 'top 10%', scrub: .6 } });
  const lamps = () => gsap.fromTo('.stay .cam img', { filter: 'brightness(2.2)' }, { filter: 'brightness(1)', duration: 1.6, ease: 'power2.out', clearProps: 'filter' });
  $('.book').addEventListener('booked', lamps);

  gsap.from(chars($('footer .name')), { yPercent: 100, opacity: 0, stagger: .15, ease: 'power3.out', scrollTrigger: { trigger: 'footer', start: 'top bottom', end: 'top 60%', scrub: .6 } });

  // Once the disclaimer is closed: come out of the forest until it settles into 山
  const { state, draw } = cuts.yama;
  if (scrollY < 10 && !location.hash) {
    state.intro = 1; draw();
    const intro = gsap.timeline({ paused: true });
    notice.addEventListener('close', () => intro.play(), { once: true });
    intro
      .to(state, { intro: 0, duration: 2, ease: 'expo.inOut', onUpdate: draw })
      .from($$('.hero .title .c'), { yPercent: 120, opacity: 0, duration: .7, stagger: .06, ease: 'back.out(1.6)' }, 1.2)
      .from('.hero .title .en', { clipPath: 'inset(0 0 100% 0)', duration: .7, ease: 'power2.out', clearProps: 'clipPath' }, 1.5);
  }

  // The hot spring ripples where you click or tap
  const water = $('#baths .stage'), pool = $('.ripples');
  const ripple = e => {
    const box = pool.getBoundingClientRect();
    for (let i = 0; i < 3; i++) {
      const ring = pool.appendChild(document.createElement('span'));
      gsap.set(ring, { left: e.clientX - box.left, top: e.clientY - box.top });
      gsap.fromTo(ring, { scale: 0, opacity: .75 }, { scale: 1.6, opacity: 0, duration: 2.4, delay: i * .25, ease: 'power2.out', onComplete: () => ring.remove() });
    }
  };
  water.addEventListener('pointerdown', ripple);

  ScrollTrigger.refresh();
  document.fonts.ready.then(() => ScrollTrigger.refresh());
  return () => {
    lenis.destroy();
    water.removeEventListener('pointerdown', ripple); $('.book').removeEventListener('booked', lamps); root.classList.remove('motion');
    Object.values(cuts).forEach(c => { Object.assign(c.state, { zoom: 0, enter: 1, intro: 0 }); c.draw(); });
  };
});

// Chapter heights change once motion is on, so go to the linked chapter again.
if (location.hash) addEventListener('load', () => $(location.hash)?.scrollIntoView({ behavior: 'instant' }));
