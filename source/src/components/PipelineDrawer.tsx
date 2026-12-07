import type { BasePicklistResult } from '../../core/picklist-types';
import { DownloadIcon } from './Icons';
import { Drawer } from './Drawer';

interface PipelineDrawerProps {
  open: boolean;
  result: BasePicklistResult;
  modeLabel?: string;
  onClose: () => void;
  onDownloadExceptionsCsv: () => void;
}

/**
 * Segmented dry-run verification view (inspired by optimize-ux-ui test-fire pipeline):
 * Gives warehouse leads immediate proof of what each rule stage included, excluded, and flagged.
 */
export function PipelineDrawer({
  open,
  result,
  modeLabel = 'Single-Order Picklist',
  onClose,
  onDownloadExceptionsCsv
}: PipelineDrawerProps) {
  return (
    <Drawer
      open={open}
      title="Picklist Pipeline Verification"
      subtitle={`Read-only audit trace · ${modeLabel}`}
      onClose={onClose}
      footer={
        <>
          {result.exceptions.length > 0 && (
            <button type="button" className="bk-btn" onClick={onDownloadExceptionsCsv}>
              <DownloadIcon />
              Download exceptions CSV
            </button>
          )}
          <button type="button" className="bk-btn bk-btn-primary" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      <div className="bk-stage-list">
        {result.pipelineStages.map((stage, idx) => (
          <div key={stage.id} className="bk-stage-item">
            <div className="bk-stage-head">
              <span className="bk-stage-title">
                <span className="bk-section-index">{idx + 1}</span>
                <span>{stage.label}</span>
              </span>
              <span className="bk-status-cell">
                <span
                  className={`bk-dot ${stage.status === 'pass' ? 'bk-dot-success' : 'bk-dot-warning'}`}
                />
                <span>{stage.status === 'pass' ? 'Pass' : 'Attention'}</span>
              </span>
            </div>
            <p className="bk-field-hint" style={{ margin: 0 }}>
              {stage.summary}
            </p>
            <div className="bk-stage-metrics">
              {stage.metrics.map((m) => (
                <div key={m.label} className="bk-kv-item">
                  <span className="bk-kv-label">{m.label}</span>
                  <span className="bk-kv-val bk-num">{m.value}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {result.exceptions.length > 0 && (
        <div className="bk-detail-block">
          <h3 className="bk-detail-heading">
            Flagged exceptions ({result.exceptions.length})
          </h3>
          {result.exceptions.map((ex) => (
            <div
              key={ex.id}
              className={`bk-exception-item ${ex.severity === 'error' ? 'is-error' : ''}`}
            >
              <span className="bk-exception-code">
                {ex.code} · Order #{ex.orderNumber} · {ex.sku}
              </span>
              <span className="bk-exception-msg">{ex.message}</span>
            </div>
          ))}
        </div>
      )}
    </Drawer>
  );
}
