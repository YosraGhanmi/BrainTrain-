'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import styles from './station.module.css';

// How quickly the blob catches up with the pointer, and how much it
// stretches along its path when the pointer moves fast
const FOLLOW_TAU = 0.13;
const SQUASH_TAU = 0.09;
const SQUASH_PER_PX_PER_SEC = 0.0011;
const SQUASH_MAX = 1.6;
// A soft spring for the blob growing in and shrinking away
const STIFFNESS = 170;
const DAMPING = 15;

type Props = {
  href: string;
  className?: string;
  blobSize?: number;
  children: ReactNode;
};

/**
 * A pill button that a liquid blob carves into, following the pointer.
 * The blob is a hole: an SVG mask cuts a circle out of the navy surface and
 * a goo filter (blur, then a sharp alpha threshold) melts its edges into the
 * pill's, so it bulges like surface tension where it meets an edge. Behind
 * the surface, a layer in the age group's colour shows through the hole.
 */
export default function LiquidCarveButton({ href, className, blobSize = 62, children }: Props) {
  const rootRef = useRef<HTMLAnchorElement>(null);
  const followRef = useRef<SVGGElement>(null);
  const squashRef = useRef<SVGGElement>(null);
  const biteRef = useRef<SVGGElement>(null);
  const frame = useRef(0);
  const state = useRef({ x: 0, y: 0, tx: 0, ty: 0, squash: 1, angle: 0, scale: 0, velocity: 0, target: 0, last: 0 });
  const [radius, setRadius] = useState(28);

  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const filterId = `goo-${uid}`;
  const maskId = `bite-${uid}`;

  // The pill's corner radius follows its height (it changes on small screens)
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const read = () => setRadius(el.offsetHeight / 2);
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const tick = (now: number) => {
    const s = state.current;
    const dt = s.last ? Math.min(0.05, (now - s.last) / 1000) : 1 / 60;
    s.last = now;

    const k = 1 - Math.exp(-dt / FOLLOW_TAU);
    const dx = (s.tx - s.x) * k;
    const dy = (s.ty - s.y) * k;
    s.x += dx;
    s.y += dy;

    const speed = Math.hypot(dx, dy) / dt;
    const want = Math.min(SQUASH_MAX, 1 + speed * SQUASH_PER_PX_PER_SEC);
    s.squash += (want - s.squash) * (1 - Math.exp(-dt / SQUASH_TAU));
    if (speed > 8) s.angle = (Math.atan2(dy, dx) * 180) / Math.PI;

    s.velocity += (STIFFNESS * (s.target - s.scale) - DAMPING * s.velocity) * dt;
    s.scale = Math.max(0, s.scale + s.velocity * dt);

    if (followRef.current) followRef.current.style.transform = `translate(${s.x}px, ${s.y}px)`;
    if (squashRef.current) squashRef.current.style.transform = `rotate(${s.angle}deg) scale(${s.squash}, ${1 / s.squash})`;
    if (biteRef.current) biteRef.current.style.transform = `scale(${s.scale})`;

    const settled = s.target === 0 && s.scale < 0.002 && Math.abs(s.velocity) < 0.01;
    if (settled) {
      s.scale = 0;
      s.velocity = 0;
      s.last = 0;
      if (biteRef.current) biteRef.current.style.transform = 'scale(0)';
      frame.current = 0;
      return;
    }
    frame.current = requestAnimationFrame(tick);
  };

  const offset = (e: React.PointerEvent) => {
    const r = rootRef.current?.getBoundingClientRect();
    if (!r) return null;
    return { dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - (r.top + r.height / 2) };
  };

  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const onEnter = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' || reducedMotion()) return;
    const o = offset(e);
    const s = state.current;
    if (o && s.scale === 0) {
      s.x = s.tx = o.dx;
      s.y = s.ty = o.dy;
    }
    s.target = 1;
    if (!frame.current) frame.current = requestAnimationFrame(tick);
  };

  const onMove = (e: React.PointerEvent) => {
    if (state.current.target !== 1) return;
    const o = offset(e);
    if (!o) return;
    state.current.tx = o.dx;
    state.current.ty = o.dy;
  };

  const onLeave = () => {
    state.current.target = 0;
    if (!frame.current && state.current.scale > 0) frame.current = requestAnimationFrame(tick);
  };

  const groupStyle = { transformBox: 'fill-box', transformOrigin: 'center' } as const;

  return (
    <a
      ref={rootRef}
      className={`${className ?? ''} ${styles.carve}`}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onPointerEnter={onEnter}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      <svg aria-hidden className={styles.carveSurface} width="100%" height="100%">
        <defs>
          <filter id={filterId}>
            <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9" />
          </filter>
          <mask id={maskId}>
            <rect x="0" y="0" width="100%" height="100%" fill="#fff" />
            <g ref={followRef} style={groupStyle}>
              <g ref={squashRef} style={groupStyle}>
                <g ref={biteRef} style={{ ...groupStyle, transform: 'scale(0)' }}>
                  <circle cx="50%" cy="50%" r={blobSize / 2} fill="#000" />
                </g>
              </g>
            </g>
          </mask>
        </defs>
        <g filter={`url(#${filterId})`}>
          <rect className={styles.carveReveal} x="0" y="0" width="100%" height="100%" rx={radius} ry={radius} />
        </g>
        <g filter={`url(#${filterId})`}>
          <rect
            className={styles.carveFill}
            x="0"
            y="0"
            width="100%"
            height="100%"
            rx={radius}
            ry={radius}
            mask={`url(#${maskId})`}
          />
        </g>
      </svg>
      <span className={styles.carveLabel}>{children}</span>
    </a>
  );
}
