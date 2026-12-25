import Image from 'next/image';
import FuzzyText from '@/components/effects/FuzzyText';
import { stationFont } from '@/components/station/font';
import styles from './not-found.module.css';

export type NotFoundLabels = {
  title: string;
  text: string;
  home: string;
  courses: string;
};

type Props = {
  labels: NotFoundLabels;
  homeHref: string;
  coursesHref: string;
};

/**
 * The 404 page: deep navy, the white logo, a big fuzzy "404" that glitches
 * more under the pointer, a short line and the way back. Plain links, so it
 * also works in the global 404, outside the site's layout.
 */
export default function NotFoundView({ labels, homeHref, coursesHref }: Props) {
  return (
    <main className={`${styles.page} ${stationFont.variable}`}>
      <span className={styles.glowA} aria-hidden />
      <span className={styles.glowB} aria-hidden />

      <a href={homeHref} className={styles.logo} aria-label="Braintrain Academy">
        <Image src="/logo-white.png" alt="Braintrain Academy" width={840} height={301} priority />
      </a>

      <div className={styles.center}>
        <div className={styles.code}>
          <FuzzyText
            fontSize="clamp(7.5rem, 24vw, 16rem)"
            fontWeight={800}
            color="#ffffff"
            baseIntensity={0.2}
            hoverIntensity={0.5}
            fuzzRange={30}
            intro
            introDuration={1400}
            clickEffect
          >
            404
          </FuzzyText>
        </div>
        <h1 className={styles.title}>{labels.title}</h1>
        <p className={styles.text}>{labels.text}</p>
        <div className={styles.actions}>
          <a href={homeHref} className={styles.primary}>
            {labels.home}
          </a>
          <a href={coursesHref} className={styles.secondary}>
            {labels.courses}
          </a>
        </div>
      </div>
    </main>
  );
}
