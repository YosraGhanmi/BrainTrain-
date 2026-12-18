'use client';

import MarbleSprite from '@/components/course/MarbleSprite';

// The look tuned in Originkit's editor. Two things differ on purpose: pale glass
// instead of black, which reads as a dark disc on this light page, and following
// the cursor across the whole page with lower reach and lean. At the editor's full
// values a distant cursor would pin the face at its limit and tip the capsule over.
const LOOK = {
  restX: 0,
  restY: 10,
  roll: 0,
  maxTurn: 46,
  seamAngle: 88,
  seamTilt: 64,
  seamOffset: -5,
  shell: 1,
  lip: 5,
  spriteSize: 75,
  eyeGap: 46.5,
  eyeLength: 31.5,
  eyeWidth: 10,
  eyeColor: '#F3F2F8',
};

export default function CourseSpriteShowcase() {
  return (
    <div className="relative h-full min-h-[320px] w-full sm:min-h-[420px] lg:min-h-[520px]">
      <MarbleSprite
        transparent
        background="#f3f6ff"
        spriteColor="#1400F6"
        scale={86}
        frost={6.2}
        follow="page"
        reach={4}
        lean={3}
        blink={10}
        float={15}
        advanced={LOOK}
      />
    </div>
  );
}
