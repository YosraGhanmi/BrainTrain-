import { Children, type CSSProperties, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import type { CoursePalette } from '@/lib/color';
import styles from './station.module.css';

export function paletteVars(p: CoursePalette): CSSProperties {
  return { '--cc': p.accent, '--ct': p.tint, '--ct2': p.tint2, '--cb': p.border } as CSSProperties;
}

export function CourseTabContent({ art, name }: { art: ReactNode; name: ReactNode }) {
  return (
    <>
      <span className={styles.tabArt} aria-hidden>{art}</span>
      <span className={styles.tabName}>{name}</span>
    </>
  );
}

export function CourseHeading({ text }: { text: string }) {
  const match = /^(.*?)\*(.+?)\*(.*)$/s.exec(text);
  return match ? <>{match[1]}<em>{match[2]}</em>{match[3]}</> : text;
}

export function CoursePanel({
  heading,
  description,
  technologies,
  technologiesLabel,
  skills,
  skillsLabel,
  facts,
  enroll,
}: {
  heading: ReactNode;
  description: ReactNode;
  technologies: string[];
  technologiesLabel: string;
  skills: ReactNode[];
  skillsLabel: string;
  facts: { value: ReactNode; label: string }[];
  enroll: ReactNode;
}) {
  return (
    <>
      <div className={styles.panelText}>
        <div className={styles.panelIntro}>
          <h3 className={styles.tagline}>{heading}</h3>
          {description ? <p className={styles.desc}>{description}</p> : null}
        </div>
        {technologies.length || skills.length ? (
          <div className={styles.panelDetails}>
            {technologies.length ? (
              <div className={styles.technologies}>
                <span className={styles.label}>{technologiesLabel}</span>
                <ul aria-label={technologiesLabel}>
                  {technologies.map((tag, index) => <li key={index}>{tag}</li>)}
                </ul>
              </div>
            ) : null}
            {skills.length ? (
              <div className={styles.skills}>
                <span className={styles.label}>{skillsLabel}</span>
                <ul>
                  {Children.map(skills, (skill) => (
                    <li className="group">
                      <span aria-hidden className={styles.check}>
                        <Check strokeWidth={3} />
                      </span>
                      <span className="min-w-0">{skill}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className={styles.bottom}>
        <dl className={styles.facts}>
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
        {enroll}
      </div>
    </>
  );
}
