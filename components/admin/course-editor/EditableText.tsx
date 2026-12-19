'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

// A piece of the course page the admin clicks and types into, in place and in
// the page's own style. The text lives in the DOM while typing (React would
// move the caret if it rewrote it); every change is reported with onChange.
// `display` draws the text when it isn't being edited (the tagline shows its
// *highlights* that way, and its stars only while it is edited).

const OUTLINE =
  'rounded-md outline-dashed outline-[1.5px] outline-offset-4 outline-transparent transition-[outline-color,background-color] hover:outline-accent/60 focus:bg-white/80 focus:outline focus:outline-2 focus:outline-accent';
const PLACEHOLDER = 'empty:before:pointer-events-none empty:before:italic empty:before:text-stone/50 empty:before:content-[attr(data-placeholder)]';

function placeCaretAtEnd(el: HTMLElement) {
  el.focus();
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

export default function EditableText({
  value,
  onChange,
  label,
  placeholder,
  display,
  className = '',
  focusNow = false,
  onFocused,
  onEnter,
  onEmptyBackspace,
}: {
  value: string;
  onChange: (value: string) => void;
  // What the field is, for screen readers ("Course title")
  label: string;
  placeholder: string;
  display?: ReactNode;
  className?: string;
  // Focus this field now (a line just added to a list)
  focusNow?: boolean;
  onFocused?: () => void;
  onEnter?: () => void;
  onEmptyBackspace?: () => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [editing, setEditing] = useState(false);
  const showDisplay = Boolean(display) && !editing && value !== '';

  // Puts the value in the DOM whenever the admin isn't typing in it: on
  // mount, on a language switch, and when the display version gives way
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || document.activeElement === el) return;
    if (el.textContent !== value) el.textContent = value;
  }, [value, showDisplay]);

  useEffect(() => {
    if (!focusNow || !ref.current) return;
    placeCaretAtEnd(ref.current);
    onFocused?.();
  }, [focusNow, onFocused]);

  // The display version was clicked: swap to the editable text, caret at the end
  useEffect(() => {
    if (editing && display && ref.current && document.activeElement !== ref.current) placeCaretAtEnd(ref.current);
  }, [editing, display]);

  if (showDisplay) {
    return (
      <span
        key="display"
        role="button"
        tabIndex={0}
        aria-label={`${label}: ${value}`}
        onClick={() => setEditing(true)}
        onFocus={() => setEditing(true)}
        className={`cursor-text ${OUTLINE} ${className}`}
      >
        {display}
      </span>
    );
  }

  return (
    <span
      key="text"
      ref={ref}
      role="textbox"
      aria-label={label}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck
      data-placeholder={placeholder}
      onFocus={() => setEditing(true)}
      onBlur={(e) => {
        setEditing(false);
        const text = (e.currentTarget.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (text !== value) onChange(text);
        if (e.currentTarget.textContent !== text) e.currentTarget.textContent = text;
      }}
      onInput={(e) => {
        const el = e.currentTarget;
        // An emptied field can keep a stray <br>, which hides the placeholder
        if (el.textContent === '' && el.innerHTML !== '') el.innerHTML = '';
        onChange((el.textContent ?? '').replace(/\s+/g, ' '));
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (onEnter) onEnter();
          else e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          e.currentTarget.blur();
        } else if (e.key === 'Backspace' && onEmptyBackspace && e.currentTarget.textContent === '') {
          e.preventDefault();
          onEmptyBackspace();
        }
      }}
      onPaste={(e) => {
        // Plain text only, on one line, whatever the browser
        e.preventDefault();
        const text = e.clipboardData.getData('text/plain').replace(/\s+/g, ' ');
        document.execCommand('insertText', false, text);
      }}
      className={`inline-block min-w-[3ch] max-w-full cursor-text whitespace-pre-wrap break-words ${OUTLINE} ${PLACEHOLDER} ${className}`}
    />
  );
}
