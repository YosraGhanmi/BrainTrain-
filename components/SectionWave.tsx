export default function SectionWave({ fill, inFlow = false }: { fill: string; inFlow?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 60"
      preserveAspectRatio="none"
      className={`pointer-events-none block h-6 w-full translate-y-px sm:h-10 lg:h-12 ${inFlow ? '' : 'absolute bottom-full left-0'}`}
    >
      <path d="M0 30 C180 60 360 0 540 30 S900 60 1080 30 S1260 0 1440 30 V60 H0 Z" fill={fill} />
    </svg>
  );
}
