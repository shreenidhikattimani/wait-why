import { useState } from 'react';
import type { TeachTelemetry } from './TeachView.tsx';

interface DevToolsPanelProps {
  defaultOpen: boolean;
  previewDayFour: boolean;
  onTogglePreviewDayFour: () => void;
  delayNextReplyMs: number;
  onToggleDelayNextReply: () => void;
  telemetry: TeachTelemetry | null;
  retryCount: number;
  onResetProgress: () => void;
}

/**
 * Collapsible developer-only panel for:
 * 1. Day-4 preview (+3 days) without mutating real due dates.
 * 2. Enabling a 5-second delayed reply + delayed audio test (simulating failed cancel).
 * 3. Inspecting interaction tokens, discarded stale replies, and speech status.
 * 4. Safely resetting local browser progress.
 */
export function DevToolsPanel({
  defaultOpen,
  previewDayFour,
  onTogglePreviewDayFour,
  delayNextReplyMs,
  onToggleDelayNextReply,
  telemetry,
  retryCount,
  onResetProgress,
}: DevToolsPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <footer className="devtools" aria-label="Developer tools">
      <div className="devtools__bar">
        <button
          type="button"
          className="devtools__toggle"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          data-testid="devtools-toggle"
        >
          {open ? 'Hide developer tools' : 'Developer tools'}
          {previewDayFour ? ' · Day-4 preview ON' : ''}
          {delayNextReplyMs > 0 ? ' · 5s delay armed' : ''}
        </button>
        <span className="devtools__label">Offline · Zero paid APIs</span>
      </div>

      {open && (
        <div className="devtools__body" data-testid="devtools-body">
          <p className="devtools__note">
            <strong>Developer-only:</strong> Day-4 preview evaluates due dates at +3 days in
            memory only. It never alters real stored due dates or completes real retries.
          </p>

          <div className="devtools__controls">
            <label className="dev-switch">
              <input
                type="checkbox"
                checked={previewDayFour}
                onChange={onTogglePreviewDayFour}
                data-testid="toggle-day4-preview"
              />
              <span>
                <strong>Preview Day 4 (+3 days)</strong> — leaves real due dates untouched
              </span>
            </label>

            <label className="dev-switch">
              <input
                type="checkbox"
                checked={delayNextReplyMs > 0}
                onChange={onToggleDelayNextReply}
                data-testid="toggle-delay-reply"
              />
              <span>
                <strong>Delay next reply &amp; audio by 5s</strong> — ignores cancellation to test
                stale-reply guard
              </span>
            </label>
          </div>

          <div className="devtools__grid">
            <div className="dev-stat">
              <span>Retries stored</span>
              <strong data-testid="stat-retries">{retryCount}</strong>
            </div>
            <div className="dev-stat">
              <span>Phase / step</span>
              <strong data-testid="stat-phase">
                {telemetry ? `${telemetry.phase} / ${telemetry.currentStepId}` : '—'}
              </strong>
            </div>
            <div className="dev-stat">
              <span>Interrupt token</span>
              <strong>{telemetry?.interruptToken ?? '—'}</strong>
            </div>
            <div className="dev-stat">
              <span>Stale replies dropped</span>
              <strong data-testid="stat-stale-replies">
                {telemetry?.staleRepliesDiscarded ?? 0}
              </strong>
            </div>
            <div className="dev-stat">
              <span>Stale audio blocked</span>
              <strong data-testid="stat-stale-audio">
                {telemetry?.staleAudioBlocked ?? 0}
              </strong>
            </div>
            <div className="dev-stat">
              <span>₹96 start count</span>
              <strong data-testid="stat-s96-starts">{telemetry?.s96StartCount ?? 0}</strong>
            </div>
            <div className="dev-stat">
              <span>Speech API</span>
              <strong>
                {telemetry?.speech.supported
                  ? telemetry.speech.muted
                    ? 'Muted'
                    : telemetry.speech.lastEvent
                  : 'Unavailable (captions)'}
              </strong>
            </div>
            <div className="dev-stat">
              <span>Speak calls</span>
              <strong data-testid="stat-speak-calls">{telemetry?.speech.speakCallCount ?? 0}</strong>
            </div>
          </div>

          <div className="devtools__reset">
            {!confirmReset ? (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setConfirmReset(true)}
                data-testid="reset-progress-arm"
              >
                Reset saved browser progress
              </button>
            ) : (
              <div className="devtools__reset-confirm">
                <span>Clear all saved attempts &amp; retries from this browser?</span>
                <button
                  type="button"
                  className="btn btn--danger btn--sm"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  data-testid="reset-progress-confirm"
                >
                  Yes, clear
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setConfirmReset(false)}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </footer>
  );
}
