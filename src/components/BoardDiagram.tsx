import type { ChapterId } from '../types/tutor.ts';

interface BoardDiagramProps {
  chapterId: ChapterId;
  activeOrder: number;
}

/**
 * Original animated SVG visual-proof diagrams for all 8 chapters.
 * Reacts to the active step so the learner immediately *sees* why the rule works,
 * using only #1D2433 ink, #2447D8 blue, #FFE45C yellow highlight, and #0E8A6A green.
 */
export function BoardDiagram({ chapterId, activeOrder }: BoardDiagramProps) {
  return (
    <figure className="board-diagram" aria-label={`Visual proof diagram for ${chapterId}`}>
      {chapterId === 'percentages' && (
        <svg viewBox="0 0 360 112" className="board-diagram__svg" role="img" aria-label="Bar comparison: ₹100 grows to ₹120 then drops ₹24 to ₹96">
          {/* Bar 1: ₹100 */}
          <text x="6" y="25" className="diag-label">Start</text>
          <rect x="64" y="10" width="200" height="22" rx="6" fill="#FFFFFF" stroke="#1D2433" strokeWidth="2" />
          <text x="164" y="25" textAnchor="middle" className="diag-val">₹100</text>

          {/* Bar 2: ₹120 */}
          <g className={activeOrder >= 1 ? 'diag-on' : 'diag-dim'}>
            <text x="6" y="59" className="diag-label">+20%</text>
            <rect x="64" y="44" width="200" height="22" rx="6" fill="#EBF0FF" stroke="#2447D8" strokeWidth="2" />
            <rect x="264" y="44" width="40" height="22" rx="5" fill="#0E8A6A" opacity="0.24" stroke="#0E8A6A" strokeWidth="2" />
            <text x="164" y="59" textAnchor="middle" className="diag-val">₹100</text>
            <text x="284" y="59" textAnchor="middle" className="diag-tiny">+20</text>
            <text x="312" y="59" className="diag-blue">₹120</text>
          </g>

          {/* Bar 3: ₹96 */}
          <g className={activeOrder >= 2 ? 'diag-on' : 'diag-dim'}>
            <text x="6" y="93" className="diag-label">−20%</text>
            <rect x="64" y="78" width="192" height="22" rx="6" fill="#FFF5B8" stroke="#1D2433" strokeWidth="2" />
            <rect x="256" y="78" width="48" height="22" rx="5" fill="#FFE45C" stroke="#1D2433" strokeWidth="1.8" strokeDasharray="4 3" />
            <text x="160" y="93" textAnchor="middle" className="diag-val">₹96</text>
            <text x="280" y="93" textAnchor="middle" className="diag-tiny">−24</text>
            <text x="312" y="93" className="diag-label">−4%</text>
          </g>
        </svg>
      )}

      {chapterId === 'profit-loss' && (
        <svg viewBox="0 0 360 112" className="board-diagram__svg" role="img" aria-label="CP ₹1,000 rises to MP ₹1,400, discounts ₹350 to SP ₹1,050">
          <line x1="20" y1="88" x2="340" y2="88" stroke="#1D2433" strokeWidth="1.8" />
          {/* CP */}
          <rect x="34" y="38" width="66" height="50" rx="6" fill="#EEF1F8" stroke="#1D2433" strokeWidth="2" />
          <text x="67" y="62" textAnchor="middle" className="diag-val">₹1,000</text>
          <text x="67" y="104" textAnchor="middle" className="diag-label">CP</text>
          {/* MP */}
          <g className={activeOrder >= 1 ? 'diag-on' : 'diag-dim'}>
            <rect x="147" y="18" width="66" height="70" rx="6" fill="#EBF0FF" stroke="#2447D8" strokeWidth="2" />
            <text x="180" y="54" textAnchor="middle" className="diag-blue">₹1,400</text>
            <text x="180" y="104" textAnchor="middle" className="diag-label">MP (+40%)</text>
          </g>
          {/* SP */}
          <g className={activeOrder >= 2 ? 'diag-on' : 'diag-dim'}>
            <rect x="260" y="34" width="66" height="54" rx="6" fill="#E6F5F0" stroke="#0E8A6A" strokeWidth="2" />
            <rect x="260" y="18" width="66" height="16" rx="4" fill="#FFE45C" stroke="#1D2433" strokeWidth="1.5" strokeDasharray="3 3" />
            <text x="293" y="30" textAnchor="middle" className="diag-tiny">−₹350</text>
            <text x="293" y="62" textAnchor="middle" className="diag-val">₹1,050</text>
            <text x="293" y="104" textAnchor="middle" className="diag-label">SP (+5%)</text>
          </g>
        </svg>
      )}

      {chapterId === 'ratio-proportion' && (
        <svg viewBox="0 0 360 100" className="board-diagram__svg" role="img" aria-label="8 equal packet boxes split 3 to 5">
          <text x="180" y="18" textAnchor="middle" className="diag-label">8 equal packets = ₹2,400 → 1 packet = ₹300</text>
          {[0, 1, 2].map((i) => (
            <g key={`a-${i}`}>
              <rect x={22 + i * 39} y="32" width="35" height="36" rx="7" fill="#EBF0FF" stroke="#2447D8" strokeWidth="2" />
              <text x={39.5 + i * 39} y="54" textAnchor="middle" className="diag-tiny">
                {activeOrder >= 1 ? '300' : 'A'}
              </text>
            </g>
          ))}
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={`b-${i}`}>
              <rect x={148 + i * 39} y="32" width="35" height="36" rx="7" fill="#FFF5B8" stroke="#1D2433" strokeWidth="2" />
              <text x={165.5 + i * 39} y="54" textAnchor="middle" className="diag-tiny">
                {activeOrder >= 1 ? '300' : 'B'}
              </text>
            </g>
          ))}
          <text x="80" y="88" textAnchor="middle" className={activeOrder >= 2 ? 'diag-blue' : 'diag-dim'}>A: ₹900 (3)</text>
          <text x="245" y="88" textAnchor="middle" className={activeOrder >= 2 ? 'diag-val' : 'diag-dim'}>B: ₹1,500 (5)</text>
        </svg>
      )}

      {chapterId === 'si-ci' && (
        <svg viewBox="0 0 360 110" className="board-diagram__svg" role="img" aria-label="SI vs CI blocks showing the ₹100 interest-on-interest cube">
          <text x="85" y="18" textAnchor="middle" className="diag-label">Simple Interest</text>
          <rect x="20" y="28" width="130" height="24" rx="5" fill="#EEF1F8" stroke="#1D2433" strokeWidth="1.8" />
          <text x="85" y="44" textAnchor="middle" className="diag-tiny">Yr 1: +₹1,000</text>
          <rect x="20" y="58" width="130" height="24" rx="5" fill="#EEF1F8" stroke="#1D2433" strokeWidth="1.8" />
          <text x="85" y="74" textAnchor="middle" className="diag-tiny">Yr 2: +₹1,000</text>
          <text x="85" y="100" textAnchor="middle" className="diag-val">Total: ₹2,000</text>

          <text x="255" y="18" textAnchor="middle" className="diag-blue">Compound Interest</text>
          <g className={activeOrder >= 1 ? 'diag-on' : 'diag-dim'}>
            <rect x="180" y="28" width="118" height="24" rx="5" fill="#EBF0FF" stroke="#2447D8" strokeWidth="1.8" />
            <text x="239" y="44" textAnchor="middle" className="diag-tiny">Yr 1: +₹1,000</text>
          </g>
          <g className={activeOrder >= 2 ? 'diag-on' : 'diag-dim'}>
            <rect x="180" y="58" width="118" height="24" rx="5" fill="#EBF0FF" stroke="#2447D8" strokeWidth="1.8" />
            <text x="239" y="74" textAnchor="middle" className="diag-tiny">Yr 2: +₹1,000</text>
            <rect x="302" y="58" width="46" height="24" rx="5" fill="#FFE45C" stroke="#1D2433" strokeWidth="2" />
            <text x="325" y="74" textAnchor="middle" className="diag-tiny">+100</text>
            <text x="262" y="100" textAnchor="middle" className="diag-blue">Total: ₹2,100 (+₹100)</text>
          </g>
        </svg>
      )}

      {chapterId === 'mixtures' && (
        <svg viewBox="0 0 360 112" className="board-diagram__svg" role="img" aria-label="Before and after beaker showing 30L milk unchanged while water rises">
          {/* Beaker 1 */}
          <text x="90" y="16" textAnchor="middle" className="diag-label">Before (40L)</text>
          <rect x="52" y="24" width="76" height="72" rx="8" fill="#FFFFFF" stroke="#1D2433" strokeWidth="2" />
          <rect x="54" y="46" width="72" height="48" rx="4" fill="#FFFFFF" stroke="#1D2433" strokeWidth="1" />
          <rect x="54" y="30" width="72" height="16" fill="#EBF0FF" />
          <text x="90" y="42" textAnchor="middle" className="diag-tiny">10L W</text>
          <text x="90" y="74" textAnchor="middle" className="diag-val">30L Milk</text>
          <text x="90" y="109" textAnchor="middle" className="diag-label">75% milk</text>

          <text x="180" y="64" textAnchor="middle" className="diag-blue">+10L W →</text>

          {/* Beaker 2 */}
          <g className={activeOrder >= 1 ? 'diag-on' : 'diag-dim'}>
            <text x="270" y="16" textAnchor="middle" className="diag-label">After (50L)</text>
            <rect x="232" y="20" width="76" height="76" rx="8" fill="#FFFFFF" stroke="#2447D8" strokeWidth="2" />
            <rect x="234" y="22" width="72" height="24" fill="#EBF0FF" />
            <rect x="234" y="46" width="72" height="48" rx="4" fill="#FFF5B8" />
            <text x="270" y="38" textAnchor="middle" className="diag-tiny">20L W</text>
            <text x="270" y="74" textAnchor="middle" className="diag-val">30L Milk</text>
            <text x="270" y="109" textAnchor="middle" className={activeOrder >= 2 ? 'diag-blue' : 'diag-dim'}>60% milk (locked!)</text>
          </g>
        </svg>
      )}

      {chapterId === 'averages' && (
        <svg viewBox="0 0 360 108" className="board-diagram__svg" role="img" aria-label="Five ₹400 bars plus one ₹700 bar leveling to six ₹450 bars">
          <line x1="16" y1="86" x2="344" y2="86" stroke="#1D2433" strokeWidth="1.8" />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={24 + i * 44} y="48" width="34" height="38" rx="5" fill="#EBF0FF" stroke="#2447D8" strokeWidth="1.8" />
          ))}
          <g className={activeOrder >= 1 ? 'diag-on' : 'diag-dim'}>
            <rect x="244" y="48" width="34" height="38" rx="5" fill="#EBF0FF" stroke="#2447D8" strokeWidth="1.8" />
            <rect x="244" y="18" width="34" height="30" rx="5" fill="#FFE45C" stroke="#1D2433" strokeWidth="1.8" />
            <text x="261" y="37" textAnchor="middle" className="diag-tiny">+300</text>
          </g>
          {activeOrder >= 2 && (
            <line x1="18" y1="40" x2="300" y2="40" stroke="#0E8A6A" strokeWidth="2.4" strokeDasharray="5 3" />
          )}
          <text x="310" y="44" className={activeOrder >= 2 ? 'diag-val' : 'diag-dim'}>₹450</text>
          <text x="160" y="102" textAnchor="middle" className="diag-label">
            {activeOrder >= 2 ? 'Surplus ₹300 ÷ 6 = +₹50 for everyone' : '5 × ₹400 = ₹2,000 + ₹700 friend'}
          </text>
        </svg>
      )}

      {chapterId === 'tsd' && (
        <svg viewBox="0 0 360 100" className="board-diagram__svg" role="img" aria-label="Time timeline showing 3 hours at 40 km/h and 2 hours at 60 km/h">
          <text x="180" y="18" textAnchor="middle" className="diag-label">Same 120 km each way — but 3 hr slow vs 2 hr fast</text>
          <rect x="24" y="32" width="186" height="30" rx="7" fill="#FFF5B8" stroke="#1D2433" strokeWidth="2" />
          <text x="117" y="51" textAnchor="middle" className="diag-val">3 hr @ 40 km/h (120 km)</text>
          <g className={activeOrder >= 1 ? 'diag-on' : 'diag-dim'}>
            <rect x="214" y="32" width="124" height="30" rx="7" fill="#EBF0FF" stroke="#2447D8" strokeWidth="2" />
            <text x="276" y="51" textAnchor="middle" className="diag-tiny">2 hr @ 60</text>
          </g>
          <text x="180" y="84" textAnchor="middle" className={activeOrder >= 2 ? 'diag-blue' : 'diag-dim'}>
            240 km ÷ 5 hr = 48 km/h (pulls closer to 40!)
          </text>
        </svg>
      )}

      {chapterId === 'time-work' && (
        <svg viewBox="0 0 360 104" className="board-diagram__svg" role="img" aria-label="36-unit work block showing A does 3 u/day and B does 2 u/day">
          <text x="180" y="18" textAnchor="middle" className="diag-label">Total Work = LCM(12, 18) = 36 units</text>
          <rect x="24" y="30" width="312" height="30" rx="8" fill="#EEF1F8" stroke="#1D2433" strokeWidth="2" />
          <g className={activeOrder >= 1 ? 'diag-on' : 'diag-dim'}>
            <rect x="26" y="32" width="28" height="26" rx="4" fill="#2447D8" />
            <text x="40" y="49" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">A:3</text>
            <rect x="56" y="32" width="22" height="26" rx="4" fill="#0E8A6A" />
            <text x="67" y="49" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700">B:2</text>
            <text x="210" y="50" textAnchor="middle" className="diag-label">1 day together = 5 units</text>
          </g>
          <text x="180" y="84" textAnchor="middle" className={activeOrder >= 2 ? 'diag-blue' : 'diag-dim'}>
            36 ÷ 5 = 7.2 days (faster than A alone!)
          </text>
        </svg>
      )}
    </figure>
  );
}
