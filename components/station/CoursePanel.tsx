import { Children, type CSSProperties, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import type { CoursePalette } from '@/lib/color';
import styles from './station.module.css';

export function paletteVars(p: CoursePalette): CSSProperties {
  return { '--cc': p.accent, '--ct': p.tint, '--ct2': p.tint2, '--cb': p.border } as CSSProperties;
}

export function CourseTabContent({ art, name, meta }: { art: ReactNode; name: ReactNode; meta: string }) {
  return (
    <>
      <span className={styles.tabArt} aria-hidden>{art}</span>
      <span className={styles.tabName}>{name}</span>
      <span className={styles.tabMeta}>{meta}</span>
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
  outcome,
  outcomeLabel,
  skills,
  skillsLabel,
  addSkill,
  facts,
  enroll,
}: {
  heading: ReactNode;
  description: ReactNode;
  outcome: ReactNode;
  outcomeLabel: string;
  skills: ReactNode[];
  skillsLabel: string;
  addSkill?: ReactNode;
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
        {outcome || skills.length || addSkill ? (
          <div className={styles.panelDetails}>
            {outcome ? (
              <div className={styles.outcome}>
                <span className={styles.label}>{outcomeLabel}</span>
                <p>{outcome}</p>
              </div>
            ) : null}
            {skills.length || addSkill ? (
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
                  {addSkill ? <li>{addSkill}</li> : null}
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
