import { CloseIcon } from './Icons';

interface ScenarioTipsProps {
  visible: boolean;
  onDismiss: () => void;
}

/**
 * Compact, dismissible 3-point scenario bar (optimize-ux-ui ScenarioTips pattern):
 * Neutral subtle strip keeping the protagonist picklist table dominant in the first viewport.
 */
export function ScenarioTips({ visible, onDismiss }: ScenarioTipsProps) {
  if (!visible) return null;

  return (
    <aside className="bk-scenario-tips" aria-label="Quick workflow guide">
      <ul className="bk-scenario-list">
        <li className="bk-scenario-item">
          <strong>Unpack or pre-packed kits</strong>
          <span>Skips non-pickable Woo &amp; WPC containers</span>
        </li>
        <li className="bk-scenario-item">
          <strong>Partial refund math</strong>
          <span>Deducts refunds &amp; flags SKU drift</span>
        </li>
        <li className="bk-scenario-item">
          <strong>Zero silent drops</strong>
          <span>Deleted SKUs &amp; missing bins stay in review</span>
        </li>
      </ul>
      <button
        type="button"
        className="bk-btn bk-btn-ghost bk-btn-icon"
        onClick={onDismiss}
        aria-label="Dismiss workflow tips"
        title="Dismiss workflow tips"
      >
        <CloseIcon />
      </button>
    </aside>
  );
}
