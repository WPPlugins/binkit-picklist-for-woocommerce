import React, { useEffect, useRef } from 'react';
import { CloseIcon } from './Icons';

interface DrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Accessible slide-over drawer (rules.md J6, J11):
 * - Esc closes & returns focus to trigger element
 * - Scrim click closes
 * - Unmounts body cleanly on close so no stale form/tab state leaks across openings
 */
export function Drawer({ open, title, subtitle, onClose, footer, children }: DrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const timer = window.setTimeout(() => {
      panelRef.current?.focus();
    }, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      <div className="bk-scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className="bk-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <div className="bk-drawer-header">
          <div>
            <h2 className="bk-drawer-title">{title}</h2>
            {subtitle && <p className="bk-drawer-subtitle">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="bk-btn bk-btn-ghost bk-btn-icon"
            onClick={onClose}
            aria-label={`Close ${title}`}
          >
            <CloseIcon />
          </button>
        </div>
        <div className="bk-drawer-body">{children}</div>
        {footer && <div className="bk-drawer-footer">{footer}</div>}
      </div>
    </>
  );
}
