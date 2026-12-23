import type { CreatureState, StepId } from '../types/tutor.ts';

interface CreatureProps {
  state: CreatureState;
  glanceTarget: StepId;
  label?: string;
}

const STATE_TEXT: Record<CreatureState, string> = {
  waiting: 'Waiting',
  teaching: 'Teaching',
  listening: 'Listening',
};

/**
 * Wait, Why?'s small original mascot with three readable states:
 * teaching, waiting, and listening.
 * Instead of bouncing continuously, it glances quietly toward the active number
 * on the board so the eye tracks what the tutor means even when muted.
 */
export function Creature({ state, glanceTarget, label }: CreatureProps) {
  const statusText = label ?? STATE_TEXT[state];

  // Subtle pupil glance toward line 1 (₹100), line 2 (₹120), or line 3 (₹96).
  const gazeX = -2; // Glances slightly toward the board calculations.
  const gazeY = glanceTarget === 's100' ? -2 : glanceTarget === 's120' ? 0 : 2.2;
  const tiltDeg = state === 'listening' ? -6 : state === 'waiting' ? 0 : -2;

  return (
    <div
      className={`creature creature--${state}`}
      role="status"
      aria-live="polite"
      aria-label={`Tutor state: ${statusText}, looking at ${glanceTarget === 's100' ? '₹100' : glanceTarget === 's120' ? '₹120' : '₹96'}`}
    >
      <div className="creature__avatar" aria-hidden="true">
        <svg
          viewBox="0 0 72 72"
          width="54"
          height="54"
          className="creature__svg"
          style={{ transform: `rotate(${tiltDeg}deg)` }}
        >
          <circle cx="36" cy="37" r="30" className="creature__halo" />

          {/* Tiny ear tufts */}
          <path d="M19 25 L15 11 L29 20 Z" className="creature__body-fill" />
          <path d="M53 25 L57 11 L43 20 Z" className="creature__body-fill" />

          {/* Calm rounded body */}
          <rect
            x="14"
            y="18"
            width="44"
            height="41"
            rx="20"
            ry="20"
            className="creature__body-fill"
          />

          <ellipse cx="36" cy="46" rx="12" ry="8.5" className="creature__belly" />

          {/* Eyes glance toward the active calculation line */}
          <g className="creature__eyes">
            <circle cx="28" cy="34" r="5" fill="#FFFFFF" stroke="#1C2324" strokeWidth="1.2" />
            <circle cx="44" cy="34" r="5" fill="#FFFFFF" stroke="#1C2324" strokeWidth="1.2" />
            <circle
              cx={28 + gazeX * 0.7}
              cy={34 + gazeY * 0.65}
              r={state === 'listening' ? 2.6 : 2.3}
              fill="#1C2324"
            />
            <circle
              cx={44 + gazeX * 0.7}
              cy={34 + gazeY * 0.65}
              r={state === 'listening' ? 2.6 : 2.3}
              fill="#1C2324"
            />
            <circle
              cx={28.8 + gazeX * 0.5}
              cy={33 + gazeY * 0.5}
              r="0.9"
              fill="#FFFFFF"
            />
            <circle
              cx={44.8 + gazeX * 0.5}
              cy={33 + gazeY * 0.5}
              r="0.9"
              fill="#FFFFFF"
            />
          </g>

          {/* Readable mouth per state */}
          {state === 'teaching' && (
            <ellipse cx="36" cy="43.5" rx="3.8" ry="2.6" className="creature__mouth-teaching" />
          )}
          {state === 'listening' && (
            <circle cx="36" cy="43.8" r="2.2" fill="#0F6B5E" />
          )}
          {state === 'waiting' && (
            <path
              d="M32.5 43.2 Q36 45.6 39.5 43.2"
              fill="none"
              stroke="#1C2324"
              strokeWidth="2"
              strokeLinecap="round"
            />
          )}

          {/* Soft teal indicator arc beside mouth when teaching */}
          {state === 'teaching' && (
            <path
              d="M6 31 Q2 37 6 43"
              fill="none"
              stroke="#0F6B5E"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          )}

          {/* Quiet listening dot when awaiting or reading a doubt */}
          {state === 'listening' && (
            <circle cx="60" cy="18" r="5" fill="#0F6B5E" />
          )}
        </svg>
      </div>
      <span className="creature__label" data-testid="creature-state">
        {statusText}
      </span>
    </div>
  );
}
