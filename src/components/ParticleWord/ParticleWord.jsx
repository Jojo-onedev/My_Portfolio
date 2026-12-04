import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

const ParticleWord = ({ word, className = '', tone = 'dark', variant = 'word', anchorRef }) => {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ x: -1000, y: -1000 });
  const [ready, setReady] = useState(false);
  const reduceMotion = useReducedMotion();
  const isHeroScene = variant === 'hero';

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = canvas?.parentElement;
    const context = canvas?.getContext('2d');
    if (!canvas || !root || !context) return undefined;

    let points = [];
    let frame = 0;
    let visible = false;
    let disposed = false;
    const pointer = pointerRef.current;
    const pointerTarget = isHeroScene ? root.parentElement : root;

    const draw = () => {
      const bounds = root.getBoundingClientRect();
      const width = Math.round(bounds.width);
      const height = Math.round(bounds.height);
      if (!width || !height) return;

      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);

      const mask = document.createElement('canvas');
      mask.width = width;
      mask.height = height;
      const maskContext = mask.getContext('2d');
      if (!maskContext) return;

      const styles = getComputedStyle(root);
      const mainColor = styles.getPropertyValue('--pf-particle-main').trim();
      const accentColor = styles.getPropertyValue('--pf-particle-accent').trim();
      const anchorBounds = isHeroScene && anchorRef?.current
        ? anchorRef.current.getBoundingClientRect()
        : bounds;
      const textHeight = isHeroScene ? anchorBounds.height : height;
      const textY = isHeroScene
        ? anchorBounds.top - bounds.top + anchorBounds.height / 2
        : height / 2;
      const maxTextWidth = isHeroScene
        ? Math.min(width - 32, 1150)
        : width - 8;
      const fontSize = Math.min(
        100 * Math.max(1, maxTextWidth) / Math.max(1, measureWord(maskContext, word)),
        textHeight * 0.9
      );
      maskContext.font = `${fontSize}px Alata, sans-serif`;
      maskContext.textBaseline = 'middle';
      maskContext.textAlign = 'center';
      maskContext.fillText(word, width / 2, textY);

      const pixels = maskContext.getImageData(0, 0, width, height).data;
      const gap = Math.max(isHeroScene ? 4 : 3, Math.round(fontSize / (isHeroScene ? 30 : 36)));
      const scatterX = isHeroScene ? Math.min(width * 0.04, 24) : Math.min(width * 0.18, 110);
      const scatterY = isHeroScene ? Math.min(height * 0.06, 24) : Math.min(height * 0.55, 80);
      points = [];

      for (let y = 0; y < height; y += gap) {
        for (let x = 0; x < width; x += gap) {
          if (pixels[(y * width + x) * 4 + 3] < 128) continue;
          points.push({
            x: reduceMotion ? x : x + (Math.random() - 0.5) * scatterX,
            y: reduceMotion ? y : y + (Math.random() - 0.5) * scatterY,
            targetX: x,
            targetY: y,
            velocityX: 0,
            velocityY: 0,
            size: gap * 0.36,
            color: Math.random() < 0.18 ? accentColor : mainColor,
            strength: isHeroScene ? 0.028 + Math.random() * 0.018 : 0.008 + Math.random() * 0.018
          });
        }
      }

      if (isHeroScene && !reduceMotion) {
        const ambientCount = width < 600 ? 60 : 160;
        for (let index = 0; index < ambientCount; index += 1) {
          points.push({
            free: true,
            x: Math.random() * width,
            y: Math.random() * height,
            velocityX: (Math.random() - 0.5) * 0.3,
            velocityY: 0.15 + Math.random() * 0.5,
            size: 1 + Math.random(),
            color: accentColor,
            alpha: 0.35
          });
        }
      }

      setReady(points.length > 0);
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      paint();
    };

    const paint = () => {
      const bounds = root.getBoundingClientRect();
      const width = Math.round(bounds.width);
      const height = Math.round(bounds.height);
      context.clearRect(0, 0, width, height);
      const scrollProgress = isHeroScene
        ? Math.min(1, Math.max(0, window.scrollY / Math.max(1, height * 0.8)))
        : 0;

      points.forEach((point) => {
        if (point.free) {
          repelFromPointer(point);
          point.velocityX *= 0.88;
          point.velocityY = point.velocityY * 0.88 + 0.03;
          point.x += point.velocityX;
          point.y += point.velocityY;
          if (point.y > height) {
            point.y = 0;
            point.x = Math.random() * width;
          }
        } else if (!reduceMotion) {
          const targetX = point.targetX + (point.targetX - width / 2) * scrollProgress * 0.9;
          const targetY = point.targetY - scrollProgress * scrollProgress * 120 * (point.strength * 60);
          point.velocityX = (point.velocityX + (targetX - point.x) * point.strength) * 0.86;
          point.velocityY = (point.velocityY + (targetY - point.y) * point.strength) * 0.86;
          repelFromPointer(point);
          point.x += point.velocityX;
          point.y += point.velocityY;
        }
        context.fillStyle = point.color;
        context.globalAlpha = point.alpha || 1;
        context.fillRect(point.x - point.size, point.y - point.size, point.size * 2, point.size * 2);
      });
      context.globalAlpha = 1;

      if (visible && !reduceMotion) frame = requestAnimationFrame(paint);
    };

    const updatePointer = (event) => {
      const bounds = root.getBoundingClientRect();
      pointer.x = event.clientX - bounds.left;
      pointer.y = event.clientY - bounds.top;
    };
    const clearPointer = () => {
      pointer.x = -1000;
      pointer.y = -1000;
    };
    const repelFromPointer = (point) => {
      const dx = point.x - pointer.x;
      const dy = point.y - pointer.y;
      const distanceSquared = dx * dx + dy * dy;
      if (distanceSquared < 6400 && distanceSquared > 1) {
        const force = ((6400 - distanceSquared) / 6400) * 3 / Math.sqrt(distanceSquared);
        point.velocityX += dx * force;
        point.velocityY += dy * force;
      }
    };

    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(draw);
    if (resizeObserver) resizeObserver.observe(root);
    else window.addEventListener('resize', draw);

    const intersectionObserver = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !reduceMotion && !frame) frame = requestAnimationFrame(paint);
      if (!visible && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    });
    if (intersectionObserver) intersectionObserver.observe(root);
    else visible = true;

    pointerTarget.addEventListener('pointermove', updatePointer);
    pointerTarget.addEventListener('pointerdown', updatePointer);
    pointerTarget.addEventListener('pointerleave', clearPointer);

    draw();
    document.fonts?.load('100px Alata', word).then(() => {
      if (!disposed) draw();
    }).catch(() => {
      if (!disposed) draw();
    });
    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener('resize', draw);
      pointerTarget.removeEventListener('pointermove', updatePointer);
      pointerTarget.removeEventListener('pointerdown', updatePointer);
      pointerTarget.removeEventListener('pointerleave', clearPointer);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [anchorRef, isHeroScene, reduceMotion, word]);

  return (
    <div
      className={`portfolio-particle-word ${className}`}
      data-tone={tone}
      data-ready={ready}
      aria-hidden="true"
      data-variant={variant}
    >
      <canvas ref={canvasRef} />
      {variant !== 'hero' && <span>{word}</span>}
    </div>
  );
};

const measureWord = (context, word) => {
  context.font = '100px Alata, sans-serif';
  return context.measureText(word).width;
};

export default ParticleWord;
