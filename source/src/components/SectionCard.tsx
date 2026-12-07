import React from 'react';
import { ChevronDownIcon } from './Icons';

interface SectionCardProps {
  id: string;
  /** Derived dynamically via sectionKeys.indexOf(key) — never hardcoded */
  index: number;
  title: string;
  /** Single-line live configuration summary shown when collapsed */
  summary: string;
  open: boolean;
  onToggle: () => void;
  errorCount?: number;
  children: React.ReactNode;
}

export function SectionCard({
  id,
  index,
  title,
  summary,
  open,
  onToggle,
  errorCount = 0,
  children
}: SectionCardProps) {
  const panelId = `section-panel-${id}`;
  return (
    <section
      id={`section-${id}`}
      className={`bk-section-card ${errorCount > 0 ? 'has-error' : ''}`}
      aria-label={title}
    >
      <button
        type="button"
        className="bk-section-header"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span className="bk-section-title-wrap">
          <span className="bk-section-index">{index + 1}</span>
          <span className="bk-section-title">{title}</span>
          {errorCount > 0 && (
            <span className="bk-section-err-badge" aria-label={`${errorCount} validation errors`}>
              {errorCount} {errorCount === 1 ? 'error' : 'errors'}
            </span>
          )}
        </span>
        <span className="bk-section-right">
          {!open && (
            <span className="bk-section-summary" title={summary}>
              {summary}
            </span>
          )}
          <span className={`bk-section-chevron ${open ? 'is-open' : ''}`}>
            <ChevronDownIcon />
          </span>
        </span>
      </button>
      {open && (
        <div id={panelId} className="bk-section-body">
          {children}
        </div>
      )}
    </section>
  );
}
