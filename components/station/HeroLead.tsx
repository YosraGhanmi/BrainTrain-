'use client';

import { useState } from 'react';
import styles from './station.module.css';

export default function HeroLead({ text, expandable, more, less }: {
  text: string;
  expandable: boolean;
  more: string;
  less: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const sentences = expandable && /^(.+?[.!?]\s+.+?[.!?])\s+(.+)$/s.exec(text);
  if (!sentences) return <p className={styles.lead}>{text}</p>;

  return (
    <p className={styles.lead}>
      {sentences[1]}{' '}
      <span id="lead-more" hidden={!expanded}>{sentences[2]} </span>
      <button type="button" aria-expanded={expanded} aria-controls="lead-more" onClick={() => setExpanded(!expanded)}>
        {expanded ? less : more}
      </button>
    </p>
  );
}
