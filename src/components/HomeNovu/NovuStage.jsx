import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Lenis from 'lenis';
import NovuMockup from './NovuMockup';
import { NOVU_MOCKUP_PIECES } from './novuMockupPieces';

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const smoothstep = (t) => {
  const value = clamp(t);
  return value * value * (3 - 2 * value);
};

const CAMERA_FRAMES = [
  { p: 0, x: 0.68, y: 0.58 },
  { p: 0.12, x: 0.32, y: 0.57 },
  { p: 0.38, x: 0.32, y: 0.57 },
  { p: 0.47, x: 0.7, y: 0.58 },
  { p: 0.67, x: 0.7, y: 0.58 },
  { p: 0.76, x: 0.32, y: 0.57 },
  { p: 0.93, x: 0.32, y: 0.57 },
  { p: 1, x: 0.5, y: 0.56 },
];

const PANEL_WINDOWS = [
  { inStart: 0.14, inEnd: 0.2, outStart: 0.38, outEnd: 0.44, side: 'right' },
  { inStart: 0.46, inEnd: 0.52, outStart: 0.66, outEnd: 0.72, side: 'left' },
  { inStart: 0.72, inEnd: 0.78, outStart: 0.92, outEnd: 0.97, side: 'right' },
];

const DASH_FILLS = [
  { start: 0.14, end: 0.38 },
  { start: 0.46, end: 0.66 },
  { start: 0.72, end: 0.92 },
];

function cameraCenter(progress) {
  for (let i = 0; i < CAMERA_FRAMES.length - 1; i += 1) {
    const current = CAMERA_FRAMES[i];
    const next = CAMERA_FRAMES[i + 1];
    if (progress <= next.p) {
      const local = smoothstep((progress - current.p) / Math.max(0.0001, next.p - current.p));
      return { x: lerp(current.x, next.x, local), y: lerp(current.y, next.y, local) };
    }
  }
  const last = CAMERA_FRAMES[CAMERA_FRAMES.length - 1];
  return { x: last.x, y: last.y };
}

function parseBold(line) {
  const parts = String(line || '').split('**');
  return parts.map((part, index) => (
    index % 2 === 1 ? <strong key={index}>{part}</strong> : <span key={index}>{part}</span>
  ));
}

function renderHighlighted(paragraph, highlight) {
  const text = String(paragraph || '');
  const target = String(highlight || '');
  if (!target || !text.includes(target)) return text;
  const [before, ...rest] = text.split(target);
  return (
    <>
      {before}
      <span className="nv-hl">{target}</span>
      {rest.join(target)}
    </>
  );
}

function renderChars(text, offset = 0) {
  return Array.from(String(text || '')).map((char, index) => (
    <span
      key={`${char}-${index}`}
      className="nv-char"
      style={{ '--i': offset + index }}
      aria-hidden="true"
    >
      {char === ' ' ? '\u00A0' : char}
    </span>
  ));
}

const ArrowGlyph = () => (
  <svg viewBox="0 0 10 10" aria-hidden="true" focusable="false">
    <path d="M2.2 8.4 8 2.6M3.6 2.6H8V7" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const SparkGlyph = () => (
  <svg viewBox="0 0 28 28" aria-hidden="true" focusable="false">
    <path d="M14 3v22M3 14h22M6.2 6.2l15.6 15.6M21.8 6.2 6.2 21.8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

const RouteGlyph = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <circle cx="5.5" cy="7" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
    <circle cx="18.5" cy="17" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
    <path d="M7.5 8.4c2.4 1.7 2 4.6.5 5.8-1.8 1.4-1.4 3.4.9 4.1 2.4.7 4.9-.4 6.2-1.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

const NovuStage = () => {
  const { t, i18n } = useTranslation();

  const stageRef = useRef(null);
  const heroRef = useRef(null);
  const storyRef = useRef(null);
  const wordmarkRef = useRef(null);
  const wordmarkFirstRef = useRef(null);
  const wordmarkLastRef = useRef(null);
  const mockupRef = useRef(null);
  const panelRefs = useRef([]);
  const dashRefs = useRef([]);
  const dashesRef = useRef(null);
  const bottomBarRef = useRef(null);
  const lenisRef = useRef(null);
  const stopIndexRef = useRef(0);
  const [desktopMotion, setDesktopMotion] = useState(false);
  const [wideViewport, setWideViewport] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  const panels = t('novu.story.panels', { returnObjects: true });
  const panelList = Array.isArray(panels) ? panels : [];
  const panelCount = panelList.length;
  const block1 = t('novu.hero.block1', { returnObjects: true });
  const block2 = t('novu.hero.block2', { returnObjects: true });
  const firstWord = t('novu.hero.wordmarkFirst');
  const lastWord = t('novu.hero.wordmarkLast');

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia('(min-width: 821px) and (prefers-reduced-motion: no-preference)');
    const update = () => setDesktopMotion(query.matches);
    update();
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', update);
      return () => query.removeEventListener('change', update);
    }
    if (typeof query.addListener === 'function') {
      query.addListener(update);
      return () => query.removeListener(update);
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia('(min-width: 821px)');
    const update = () => setWideViewport(query.matches);
    update();
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', update);
      return () => query.removeEventListener('change', update);
    }
    if (typeof query.addListener === 'function') {
      query.addListener(update);
      return () => query.removeListener(update);
    }
    return undefined;
  }, []);

  const scrollToPosition = useCallback((top) => {
    const target = Math.max(0, top);
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { duration: 1.4 });
    } else {
      window.scrollTo({ top: target, behavior: 'smooth' });
    }
  }, []);

  const scrollToElement = useCallback((id) => {
    const element = document.getElementById(id);
    if (!element) return;
    const top = element.getBoundingClientRect().top + window.scrollY;
    scrollToPosition(top);
  }, [scrollToPosition]);

  const scrollToNextStop = useCallback(() => {
    const stage = stageRef.current;
    const hero = heroRef.current;
    const story = storyRef.current;
    const projects = document.getElementById('projects');
    if (!stage || !hero || !story) return;
    const scrollY = window.scrollY;
    const viewport = window.innerHeight;
    const stageTop = stage.getBoundingClientRect().top + scrollY;
    const storyTop = story.getBoundingClientRect().top + scrollY;
    const heroHeight = hero.offsetHeight;
    const storyHeight = story.offsetHeight;
    const projectsTop = projects ? projects.getBoundingClientRect().top + scrollY : stageTop + stage.offsetHeight;
    const stops = [
      stageTop,
      storyTop + viewport * 0.02,
      storyTop + Math.min(heroHeight + viewport * 1.35, storyHeight * 0.72),
      projectsTop,
    ];
    let next = 0;
    for (let i = 0; i < stops.length; i += 1) {
      if (scrollY < stops[i] - 12) {
        next = i;
        break;
      }
    }
    stopIndexRef.current = next;
    scrollToPosition(stops[next]);
  }, [scrollToPosition]);

  // Fit the two wordmark parts to the Novu frame width on desktop.
  useEffect(() => {
    if (!wideViewport) {
      [wordmarkFirstRef.current, wordmarkLastRef.current].forEach((node) => {
        if (node) node.style.letterSpacing = '';
      });
      return undefined;
    }
    const fit = () => {
      const width = document.documentElement.clientWidth || window.innerWidth;
      const unit = width / 1440;
      const parts = [
        { node: wordmarkFirstRef.current, target: 575 },
        { node: wordmarkLastRef.current, target: 657 },
      ];
      parts.forEach(({ node, target }) => {
        if (!node) return;
        const chars = node.querySelectorAll('.nv-char');
        if (chars.length < 2) return;
        node.style.letterSpacing = '0px';
        const natural = node.getBoundingClientRect().width;
        // letter-spacing also applies after the last inline-block character.
        const spacing = (target * unit - natural) / chars.length;
        node.style.letterSpacing = `${spacing}px`;
      });
    };
    fit();
    const timer = window.setTimeout(fit, 60);
    if (document.fonts?.ready) {
      document.fonts.ready.then(fit).catch(() => {});
    }
    window.addEventListener('resize', fit);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', fit);
    };
  }, [wideViewport, i18n.language]);

  // Main scroll-driven mockup, story panels and smooth scroll.
  useEffect(() => {
    if (!desktopMotion) return undefined;
    const stage = stageRef.current;
    const mockup = mockupRef.current;
    if (!stage || !mockup) return undefined;

    const pieceEls = {};
    mockup.querySelectorAll('[data-piece]').forEach((element) => {
      pieceEls[element.dataset.piece] = element;
    });

    const lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 1,
      anchors: true,
    });
    lenisRef.current = lenis;
    const handleMenuToggle = (event) => {
      if (event.detail?.open) lenis.stop();
      else lenis.start();
    };
    window.addEventListener('nv:menu', handleMenuToggle);

    let rafId = 0;
    let lastTime = performance.now();
    const initialRect = stage.getBoundingClientRect();
    const initialViewport = window.innerHeight || 1;
    let easedProgress = clamp(-initialRect.top / Math.max(1, initialRect.height - initialViewport));
    let firstFrame = true;
    let lastDrawKey = '';
    let lastHeroShift = '';

    const applyMockup = (progress) => {
      const viewportWidth = document.documentElement.clientWidth || window.innerWidth || 1;
      const viewportHeight = window.innerHeight || 1;
      const center = cameraCenter(progress);
      const rootScale = lerp(0.94, 1, smoothstep(progress / 0.18));
      mockup.style.transform = `translate3d(${(center.x * viewportWidth).toFixed(2)}px, ${(center.y * viewportHeight).toFixed(2)}px, 0) scale(${rootScale.toFixed(4)}) translate(-50%, -50%)`;

      const gather = smoothstep((progress - 0.055) / 0.105);
      const draft = smoothstep((progress - 0.06) / 0.09) * (1 - smoothstep((progress - 0.42) / 0.05));
      const solid = smoothstep((progress - 0.43) / 0.07);
      const grow = smoothstep((progress - 0.43) / 0.15);
      const chip = smoothstep((progress - 0.44) / 0.07);
      const live = smoothstep((progress - 0.70) / 0.07);
      mockup.style.setProperty('--draft', draft.toFixed(3));
      mockup.style.setProperty('--solid', solid.toFixed(3));
      mockup.style.setProperty('--grow', grow.toFixed(3));
      mockup.style.setProperty('--draw', grow.toFixed(3));
      if (pieceEls.chip) pieceEls.chip.style.setProperty('--po', chip.toFixed(3));
      if (pieceEls.live) pieceEls.live.style.setProperty('--po', live.toFixed(3));

      for (let index = 0; index < NOVU_MOCKUP_PIECES.length; index += 1) {
        const piece = NOVU_MOCKUP_PIECES[index];
        const element = pieceEls[piece.id];
        if (!element) continue;
        const start = 0.39 + (index % 4) * 0.011;
        const end = 0.47 + (index % 4) * 0.013;
        const assembled = smoothstep((progress - start) / (end - start));
        const dx = lerp(lerp(piece.scatter.dx, piece.draft.dx, gather), 0, assembled);
        const dy = lerp(lerp(piece.scatter.dy, piece.draft.dy, gather), 0, assembled);
        const rotation = lerp(lerp(piece.scatter.r, piece.draft.r, gather), 0, assembled);
        const scale = lerp(lerp(piece.scatter.s, piece.draft.s, gather), 1, assembled);
        element.style.setProperty('--dx', dx.toFixed(2));
        element.style.setProperty('--dy', dy.toFixed(2));
        element.style.setProperty('--r', rotation.toFixed(2));
        element.style.setProperty('--s', scale.toFixed(4));
      }
      return true;
    };

    const applyPanels = (progress) => {
      let activeOpacity = 0;
      let activeSide = 'left';
      for (let index = 0; index < panelCount; index += 1) {
        const panel = panelRefs.current[index];
        const frame = PANEL_WINDOWS[index];
        if (!panel || !frame) continue;
        const opacityIn = clamp((progress - frame.inStart) / (frame.inEnd - frame.inStart));
        const opacityOut = 1 - clamp((progress - frame.outStart) / (frame.outEnd - frame.outStart));
        const alpha = opacityIn * opacityOut;
        if (alpha > activeOpacity) {
          activeOpacity = alpha;
          activeSide = frame.side;
        }
        panel.style.opacity = String(alpha);
        panel.style.visibility = alpha > 0.002 ? 'visible' : 'hidden';
        panel.style.pointerEvents = alpha > 0.5 ? 'auto' : 'none';

        const eased = easeOutCubic(alpha);
        const label = panel.querySelector('.nv-panel-label');
        if (label) {
          const direction = frame.side === 'right' ? 1 : -1;
          label.style.transform = `translateX(${(1 - alpha) * 16 * direction}px)`;
        }
        const lines = panel.querySelectorAll('.nv-line-inner');
        lines.forEach((line, lineIndex) => {
          line.style.transform = `translateY(${(1 - eased) * (105 + lineIndex * 20)}%)`;
        });
        const paragraph = panel.querySelector('.nv-panel-paragraph');
        if (paragraph) {
          paragraph.style.transform = `translateY(${(1 - eased) * 24}px)`;
          paragraph.style.opacity = String(alpha);
        }
      }

      if (dashesRef.current) {
        dashesRef.current.style.opacity = String(activeOpacity);
        const width = document.documentElement.clientWidth || window.innerWidth;
        dashesRef.current.style.left = activeSide === 'right'
          ? `${width * 0.6}px`
          : `${width * 0.097}px`;
      }
      DASH_FILLS.forEach((fill, index) => {
        const node = dashRefs.current[index];
        if (!node) return;
        const value = clamp((progress - fill.start) / (fill.end - fill.start));
        node.style.transform = `scaleX(${value})`;
      });
    };

    const frame = (now) => {
      const dt = Math.min(50, now - lastTime);
      lastTime = now;
      lenis.raf(now);

      const viewport = window.innerHeight || 1;
      const rect = stage.getBoundingClientRect();
      const range = Math.max(1, rect.height - viewport);
      const rawProgress = clamp(-rect.top / range);
      const smoothing = 1 - Math.pow(1 - 0.6, dt / 16.7);
      easedProgress += (rawProgress - easedProgress) * smoothing;
      if (Math.abs(rawProgress - easedProgress) < 0.0005) easedProgress = rawProgress;

      const progressKey = `${easedProgress.toFixed(4)}|${window.innerWidth}|${window.innerHeight}`;
      if (progressKey !== lastDrawKey) {
        const ok = applyMockup(easedProgress);
        if (ok && firstFrame) {
          firstFrame = false;
          setSceneReady(true);
        }
        lastDrawKey = progressKey;
      }

      if (wordmarkRef.current) {
        const shift = -40 * Math.min(1, (window.scrollY || 0) / viewport);
        const transform = `translate3d(0, ${shift}%, 0)`;
        if (transform !== lastHeroShift) {
          wordmarkRef.current.style.transform = transform;
          lastHeroShift = transform;
        }
      }

      applyPanels(easedProgress);

      if (bottomBarRef.current) {
        const projects = document.getElementById('projects');
        const atEnd = projects
          ? projects.getBoundingClientRect().top < viewport * 0.55
          : false;
        bottomBarRef.current.classList.toggle('is-hidden', atEnd);
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    const handleKeyDown = (event) => {
      if (event.code !== 'Space' && event.key !== ' ') return;
      const target = event.target;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        tag === 'button' ||
        tag === 'a' ||
        target?.isContentEditable ||
        document.body.classList.contains('nv-menu-open')
      ) {
        return;
      }
      event.preventDefault();
      scrollToNextStop();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('nv:menu', handleMenuToggle);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [desktopMotion, panelCount, scrollToNextStop]);

  const handleAnchor = (event, id) => {
    event.preventDefault();
    scrollToElement(id);
  };

  return (
    <>
      <section
        ref={stageRef}
        id="hero"
        className={`nv-stage${desktopMotion ? ' is-cinematic' : ' is-static'}${sceneReady ? ' is-scene-ready' : ''}`}
      >
        {desktopMotion && (
          <div className="nv-scene" aria-hidden="true">
            <NovuMockup ref={mockupRef} />
          </div>
        )}

        <div ref={heroRef} className="nv-hero">
          <div className="nv-hero-frame">
            <h1 className="nv-wordmark" aria-label={t('novu.hero.wordmarkAria')} ref={wordmarkRef}>
              <span className="nv-wordmark-first" ref={wordmarkFirstRef}>{renderChars(firstWord, 0)}</span>
              <span className="nv-wordmark-mark" aria-hidden="true">
                <svg viewBox="0 0 70 70" focusable="false">
                  <path d="M35 4v62M4 35h62M13 13l44 44M57 13 13 57" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
                </svg>
              </span>
              <span className="nv-wordmark-last" ref={wordmarkLastRef}>{renderChars(lastWord, firstWord.length)}</span>
            </h1>

            <div className="nv-hero-copy nv-hero-copy--left">
              {Array.isArray(block1) && block1.map((line, index) => (
                <span className="nv-line" key={`b1-${index}`}>
                  <span className="nv-line-inner" style={{ '--line': index }}>{parseBold(line)}</span>
                </span>
              ))}
            </div>

            <div className="nv-hero-copy nv-hero-copy--right">
              {Array.isArray(block2) && block2.map((line, index) => (
                <span className="nv-line" key={`b2-${index}`}>
                  <span className="nv-line-inner" style={{ '--line': 3 + index }}>{parseBold(line)}</span>
                </span>
              ))}
            </div>

            <a
              className="nv-tag"
              href="#methode"
              onClick={(event) => handleAnchor(event, 'methode')}
            >
              <span>{t('novu.hero.tag')}</span>
              <svg viewBox="0 0 46 8" aria-hidden="true" focusable="false">
                <path d="M1 4h43M38.5 1 44 4l-5.5 3" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>

            <p className="nv-hero-subtitle">{t('novu.hero.subtitle')}</p>
            <div className="nv-hero-ctas">
              <a
                className="nv-button nv-button--solid"
                href="#contact"
                onClick={(event) => handleAnchor(event, 'contact')}
              >
                {t('novu.hero.ctaPrimary')} <ArrowGlyph />
              </a>
              <a
                className="nv-button nv-button--ghost"
                href="#projects"
                onClick={(event) => handleAnchor(event, 'projects')}
              >
                {t('novu.hero.ctaSecondary')}
              </a>
            </div>

            {!desktopMotion && (
              <div className="nv-hero-visual" aria-hidden="true">
                <NovuMockup staticMode />
              </div>
            )}
          </div>
        </div>

        <div ref={storyRef} id="methode" className="nv-story">
          <div className="nv-story-stick">
            {panelList.map((panel, index) => (
              <article
                key={`${panel.label}-${index}`}
                ref={(element) => { panelRefs.current[index] = element; }}
                className={`nv-panel nv-panel--${PANEL_WINDOWS[index]?.side || 'left'}`}
              >
                <span className="nv-panel-label">{panel.label}</span>
                <h2>
                  {(Array.isArray(panel.lines) ? panel.lines : []).map((line, lineIndex) => (
                    <span className="nv-line" key={`${line}-${lineIndex}`}>
                      <span className="nv-line-inner">{line}</span>
                    </span>
                  ))}
                </h2>
                <p className="nv-panel-paragraph">
                  {renderHighlighted(panel.paragraph, panel.highlight)}
                </p>
              </article>
            ))}
            {desktopMotion && (
              <div ref={dashesRef} className="nv-dashes" aria-hidden="true">
                {DASH_FILLS.map((_, index) => (
                  <span key={index}><i ref={(element) => { dashRefs.current[index] = element; }} /></span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {desktopMotion && (
        <div ref={bottomBarRef} className="nv-bottombar">
          <button
            type="button"
            className="nv-pill nv-bottombar-pill"
            onClick={() => scrollToElement('methode')}
          >
            <span>{t('novu.bar.method')}</span>
            <span className="nv-pill-circle"><RouteGlyph /></span>
          </button>
          <button
            type="button"
            className="nv-bottombar-round"
            aria-label={t('novu.bar.nextStep')}
            title={t('novu.bar.nextStep')}
            onClick={scrollToNextStop}
          >
            <SparkGlyph />
          </button>
          <div className="nv-bottombar-switch">
            <span className="nv-hint">{t('novu.bar.press')}</span>
            <button type="button" className="nv-key" onClick={scrollToNextStop}>
              {t('novu.bar.key')}
            </button>
            <span className="nv-hint">{t('novu.bar.switch')}</span>
          </div>
          <a
            className="nv-bottombar-index"
            href="#projects"
            onClick={(event) => handleAnchor(event, 'projects')}
          >
            {t('novu.bar.index')} <ArrowGlyph />
          </a>
          <div className="nv-dots" role="img" aria-label={t('novu.bar.dotsLabel')}>
            {[0, 1, 2, 3, 4].map((dot) => <i key={dot} style={{ '--d': dot }} />)}
          </div>
        </div>
      )}
    </>
  );
};

export default NovuStage;
