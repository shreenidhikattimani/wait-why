import type { CreatureColor, CreatureState, StepId } from '../types/tutor.ts';

interface CreatureProps {
  state: CreatureState;
  glanceTarget: StepId;
  color: CreatureColor;
  onChangeColor?: (color: CreatureColor) => void;
  label?: string;
}

const STATE_TEXT: Record<CreatureState, string> = {
  waiting: 'Waiting',
  teaching: 'Speaking',
  listening: 'Listening',
};

const PALETTES: Record<
  CreatureColor,
  {
    name: string;
    body: string;
    belly: string;
    stroke: string;
    cheek: string;
    accent: string;
    mouth: string;
  }
> = {
  blue: {
    name: 'Blue',
    body: '#E8EEFF',
    belly: '#FFFFFF',
    stroke: '#2447D8',
    cheek: '#FFE45C',
    accent: '#2447D8',
    mouth: '#2447D8',
  },
  green: {
    name: 'Green',
    body: '#E1F5EE',
    belly: '#FFFFFF',
    stroke: '#0E8A6A',
    cheek: '#FFE45C',
    accent: '#0E8A6A',
    mouth: '#0E8A6A',
  },
  yellow: {
    name: 'Yellow',
    body: '#FFF099',
    belly: '#FFFDF0',
    stroke: '#1D2433',
    cheek: '#2447D8',
    accent: '#1D2433',
    mouth: '#1D2433',
  },
};

const COLOR_ORDER: CreatureColor[] = ['blue', 'green', 'yellow'];

const SWATCH_BG: Record<CreatureColor, string> = {
  blue: '#2447D8',
  green: '#0E8A6A',
  yellow: '#FFE45C',
};

/**
 * Wait, Why?'s original small corner creature (rounded pebble buddy with tiny
 * bookmark-tab antenna): sits in the board corner, reacts when speaking,
 * waiting, or listening, and lets the learner choose from 3 colors.
 */
export function Creature({
  state,
  glanceTarget,
  color,
  onChangeColor,
  label,
}: CreatureProps) {
  const statusText = label ?? STATE_TEXT[state];
  const pal = PALETTES[color];

  // Quiet pupil glance upward toward the board steps.
  const gazeX = -1.6;
  const gazeY = glanceTarget === 's100' ? -2.2 : glanceTarget === 's120' ? -1.0 : 0.4;
  const tiltDeg = state === 'listening' ? -7 : state === 'teaching' ? -2 : 0;

  return (
    <div
      className={`creature creature--${state} creature--color-${color}`}
      role="status"
      aria-live="polite"
      aria-label={`Board buddy: ${statusText}, ${pal.name}`}
    >
      <div className="creature__row">
        {onChangeColor && (
          <div className="creature__swatches" role="group" aria-label="Creature color">
            {COLOR_ORDER.map((c) => (
              <button
                key={c}
                type="button"
                className={`creature-swatch ${color === c ? 'is-selected' : ''}`}
                style={{ backgroundColor: SWATCH_BG[c] }}
                aria-label={`${PALETTES[c].name} creature color`}
                aria-pressed={color === c}
                onClick={() => onChangeColor(c)}
                data-testid={`creature-color-${c}`}
              />
            ))}
          </div>
        )}

        <div className="creature__avatar" aria-hidden="true">
          <svg
            viewBox="0 0 80 76"
            width="58"
            height="55"
            className="creature__svg"
            style={{ transform: `rotate(${tiltDeg}deg)` }}
          >
            {/* Subtle halo reacting to state */}
            <circle cx="40" cy="41" r="31" className="creature__halo" />

            {/* Original little ribbon-tab crest (tiny notched bookmark tuft) */}
            <path
              d="M35 20 L35 7 L45 7 L45 20 L40 16 Z"
              fill={pal.cheek}
              stroke={pal.stroke}
              strokeWidth="1.8"
              strokeLinejoin="round"
              className="creature__crest"
            />

            {/* Side flipper nubs that gently perk up when speaking */}
            <ellipse
              cx="14"
              cy={state === 'teaching' ? '44' : '48'}
              rx="6"
              ry="4.5"
              transform={state === 'teaching' ? 'rotate(-20 14 44)' : 'rotate(10 14 48)'}
              fill={pal.body}
              stroke={pal.stroke}
              strokeWidth="2"
            />
            <ellipse
              cx="66"
              cy={state === 'teaching' ? '44' : '48'}
              rx="6"
              ry="4.5"
              transform={state === 'teaching' ? 'rotate(20 66 44)' : 'rotate(-10 66 48)'}
              fill={pal.body}
              stroke={pal.stroke}
              strokeWidth="2"
            />

            {/* Rounded pebble body */}
            <path
              d="M18 42 C18 24, 27 18, 40 18 C53 18, 62 24, 62 42 C62 58, 53 65, 40 65 C27 65, 18 58, 18 42 Z"
              fill={pal.body}
              stroke={pal.stroke}
              strokeWidth="2.4"
            />

            {/* Soft belly patch */}
            <ellipse cx="40" cy="52" rx="14" ry="8.5" fill={pal.belly} opacity="0.92" />

            {/* Tiny cheeks */}
            <ellipse cx="26.5" cy="43.5" rx="3.4" ry="2" fill={pal.cheek} opacity={color === 'yellow' ? '0.4' : '0.85'} />
            <ellipse cx="53.5" cy="43.5" rx="3.4" ry="2" fill={pal.cheek} opacity={color === 'yellow' ? '0.4' : '0.85'} />

            {/* Eyes glancing upward toward the active board line */}
            <g className="creature__eyes">
              <circle cx="31" cy="36.5" r="5.3" fill="#FFFFFF" stroke="#1D2433" strokeWidth="1.4" />
              <circle cx="49" cy="36.5" r="5.3" fill="#FFFFFF" stroke="#1D2433" strokeWidth="1.4" />
              <circle
                cx={31 + gazeX * 0.7}
                cy={36.5 + gazeY * 0.7}
                r={state === 'listening' ? 2.8 : 2.4}
                fill="#1D2433"
              />
              <circle
                cx={49 + gazeX * 0.7}
                cy={36.5 + gazeY * 0.7}
                r={state === 'listening' ? 2.8 : 2.4}
                fill="#1D2433"
              />
              <circle cx={31.9 + gazeX * 0.5} cy={35.4 + gazeY * 0.5} r="1" fill="#FFFFFF" />
              <circle cx={49.9 + gazeX * 0.5} cy={35.4 + gazeY * 0.5} r="1" fill="#FFFFFF" />
            </g>

            {/* State-reactive mouth */}
            {state === 'teaching' && (
              <ellipse
                cx="40"
                cy="47.2"
                rx="4.2"
                ry="3"
                fill={pal.mouth}
                className="creature__mouth-teaching"
              />
            )}
            {state === 'listening' && (
              <circle cx="40" cy="47.5" r="2.4" fill={pal.accent} />
            )}
            {state === 'waiting' && (
              <path
                d="M35.5 46.8 Q40 50 44.5 46.8"
                fill="none"
                stroke="#1D2433"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            )}

            {/* Sound wave arcs while speaking */}
            {state === 'teaching' && (
              <g className="creature__waves" fill="none" stroke={pal.accent} strokeWidth="2.2" strokeLinecap="round">
                <path d="M9 28 Q4 35 9 42" />
                <path d="M5 23 Q-2 35 5 47" opacity="0.55" />
              </g>
            )}

            {/* Attentive listening badge dot */}
            {state === 'listening' && (
              <circle cx="66" cy="20" r="6" fill="#FFE45C" stroke="#1D2433" strokeWidth="1.6" />
            )}

            {/* Calm waiting sparkle dot */}
            {state === 'waiting' && (
              <circle cx="65" cy="22" r="3.6" fill="#0E8A6A" opacity="0.85" className="creature__idle-dot" />
            )}
          </svg>
        </div>
      </div>

      <span className="creature__label" data-testid="creature-state">
        {statusText}
      </span>
    </div>
  );
}
