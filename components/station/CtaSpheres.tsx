'use client';

import { useEffect, useRef } from 'react';
import styles from './station.module.css';

const COUNT = 7;
// The cursor is a solid ball this big that shoves the spheres
const CURSOR_RADIUS = 46;
// How hard the cursor pushes, how much of its speed it hands over
const PUSH = 0.55;
const CARRY = 0.5;
// The pull back home, the friction, and the bounce between spheres
const SPRING = 26;
const DAMPING = 3.2;
const BOUNCE = 0.85;
const MAX_SPEED = 2600;

type Ball = { el: HTMLElement; hx: number; hy: number; r: number; m: number; x: number; y: number; vx: number; vy: number };

/**
 * The glossy spheres of the last call to action. They sit still (gently
 * floating) until the pointer comes into the card: then the pointer acts as
 * a solid ball that shoves them, they knock into each other and bounce,
 * and springs pull each one back to its place.
 */
export default function CtaSpheres() {
  const artRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const art = artRef.current;
    const card = art?.parentElement;
    if (!art || !card) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let balls: Ball[] = [];
    // Pairs that already overlap at home keep that overlap, so they rest still
    let rest: number[][] = [];
    const pointer = { x: 0, y: 0, vx: 0, vy: 0, inside: false, t: 0 };
    let frame = 0;
    let last = 0;

    const measure = () => {
      const box = art.getBoundingClientRect();
      const spans = Array.from(art.children) as HTMLElement[];
      balls = spans.map((el, i) => {
        const prev = balls[i];
        const b = el.getBoundingClientRect();
        const r = b.width / 2;
        // The sphere's place without the physics offset
        const ox = prev?.x ?? 0;
        const oy = prev?.y ?? 0;
        return {
          el,
          hx: b.left - box.left + r - ox,
          hy: b.top - box.top + r - oy,
          r,
          m: r * r,
          x: ox,
          y: oy,
          vx: prev?.vx ?? 0,
          vy: prev?.vy ?? 0,
        };
      });
      rest = balls.map((a) => balls.map((c) => Math.min(a.r + c.r, Math.hypot(a.hx - c.hx, a.hy - c.hy))));
    };

    const step = (dt: number) => {
      for (const b of balls) {
        // Spring home, friction
        b.vx += (-SPRING * b.x - DAMPING * b.vx) * dt;
        b.vy += (-SPRING * b.y - DAMPING * b.vy) * dt;

        // The pointer shoves what it touches, handing over some of its speed
        if (pointer.inside) {
          const cx = b.hx + b.x;
          const cy = b.hy + b.y;
          const dx = cx - pointer.x;
          const dy = cy - pointer.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const overlap = b.r + CURSOR_RADIUS - dist;
          if (overlap > 0) {
            const nx = dx / dist;
            const ny = dy / dist;
            b.x += nx * overlap;
            b.y += ny * overlap;
            const toward = pointer.vx * nx + pointer.vy * ny;
            const kick = (overlap * PUSH) / dt + Math.max(0, toward) * CARRY;
            b.vx += nx * kick * (40000 / (b.m + 12000));
            b.vy += ny * kick * (40000 / (b.m + 12000));
          }
        }

        const speed = Math.hypot(b.vx, b.vy);
        if (speed > MAX_SPEED) {
          b.vx *= MAX_SPEED / speed;
          b.vy *= MAX_SPEED / speed;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }

      // Spheres knock into each other: heavier ones barely move
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i];
          const c = balls[j];
          const dx = c.hx + c.x - (a.hx + a.x);
          const dy = c.hy + c.y - (a.hy + a.y);
          const dist = Math.hypot(dx, dy) || 0.001;
          const overlap = rest[i][j] - dist;
          if (overlap <= 0.5) continue;
          const nx = dx / dist;
          const ny = dy / dist;
          const total = a.m + c.m;
          a.x -= nx * overlap * (c.m / total);
          a.y -= ny * overlap * (c.m / total);
          c.x += nx * overlap * (a.m / total);
          c.y += ny * overlap * (a.m / total);
          const closing = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
          if (closing > 0) {
            const impulse = ((1 + BOUNCE) * closing) / total;
            a.vx -= impulse * c.m * nx;
            a.vy -= impulse * c.m * ny;
            c.vx += impulse * a.m * nx;
            c.vy += impulse * a.m * ny;
          }
        }
      }
    };

    const render = () => {
      for (const b of balls) b.el.style.translate = `${b.x.toFixed(1)}px ${b.y.toFixed(1)}px`;
      // The light around the glowing sphere follows it
      const glow = balls[1];
      if (glow) {
        art.style.setProperty('--glow-x', `${glow.x.toFixed(1)}px`);
        art.style.setProperty('--glow-y', `${glow.y.toFixed(1)}px`);
      }
    };

    const tick = (now: number) => {
      const dt = last ? Math.min(0.033, (now - last) / 1000) : 1 / 60;
      last = now;
      // Two smaller steps per frame keep fast hits from passing through
      step(dt / 2);
      step(dt / 2);
      render();
      pointer.vx *= 0.8;
      pointer.vy *= 0.8;
      const still = balls.every((b) => Math.abs(b.x) < 0.2 && Math.abs(b.y) < 0.2 && Math.hypot(b.vx, b.vy) < 2);
      if (!pointer.inside && still) {
        for (const b of balls) {
          b.x = b.y = b.vx = b.vy = 0;
        }
        render();
        frame = 0;
        last = 0;
        return;
      }
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      const box = art.getBoundingClientRect();
      const x = e.clientX - box.left;
      const y = e.clientY - box.top;
      const now = performance.now();
      if (pointer.inside && pointer.t) {
        const dt = Math.max(0.008, (now - pointer.t) / 1000);
        pointer.vx = pointer.vx * 0.4 + ((x - pointer.x) / dt) * 0.6;
        pointer.vy = pointer.vy * 0.4 + ((y - pointer.y) / dt) * 0.6;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.t = now;
      pointer.inside = true;
      start();
    };
    const onLeave = () => {
      pointer.inside = false;
      pointer.t = 0;
    };
    const onResize = () => {
      if (!frame) measure();
    };

    measure();
    card.addEventListener('pointermove', onMove);
    card.addEventListener('pointerleave', onLeave);
    const observer = new ResizeObserver(onResize);
    observer.observe(card);
    return () => {
      cancelAnimationFrame(frame);
      card.removeEventListener('pointermove', onMove);
      card.removeEventListener('pointerleave', onLeave);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={artRef} className={styles.ctaArt} aria-hidden>
      {Array.from({ length: COUNT }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  );
}
