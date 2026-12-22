import {motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform} from 'motion/react';
import {useEffect, useId, useRef, useState} from 'react';

type AnchorSide = 'left' | 'center' | 'right';

interface SignalPatchCableProps {
  from?: AnchorSide;
  to?: AnchorSide;
  label: string;
  accent?: 'blue' | 'emerald';
  onSignalArrive?: (arrived: boolean) => void;
}

function sideToX(side: AnchorSide): number {
  if (side === 'left') return 260;
  if (side === 'right') return 740;
  return 500;
}

function cubicPoint(
  t: number,
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
): [number, number] {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return [
    uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0],
    uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1],
  ];
}

export function SignalPatchCable({
  from = 'center',
  to = 'center',
  label,
  accent = 'blue',
  onSignalArrive,
}: SignalPatchCableProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion() ?? false;
  const gradId = useId();
  const [progress, setProgress] = useState(shouldReduceMotion ? 1 : 0);

  const {scrollYProgress} = useScroll({
    target: containerRef,
    offset: ['start 86%', 'end 40%'],
  });

  const cablePathLength = useTransform(scrollYProgress, (latest) =>
    shouldReduceMotion ? 1 : latest,
  );

  useEffect(() => {
    if (shouldReduceMotion && onSignalArrive) {
      onSignalArrive(true);
    }
  }, [shouldReduceMotion, onSignalArrive]);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (shouldReduceMotion) return;
    setProgress(latest);
    if (onSignalArrive) {
      onSignalArrive(latest >= 0.72);
    }
  });

  const x1 = sideToX(from);
  const x2 = sideToX(to);
  const y1 = 14;
  const y2 = 106;
  const midY = (y1 + y2) / 2;

  const p0: [number, number] = [x1, y1];
  const p1: [number, number] = [x1, midY + 12];
  const p2: [number, number] = [x2, midY - 12];
  const p3: [number, number] = [x2, y2];

  const pathD = `M ${x1} ${y1} C ${x1} ${midY + 12}, ${x2} ${midY - 12}, ${x2} ${y2}`;
  const secondaryD = `M ${x1 + 10} ${y1} C ${x1 + 10} ${midY + 18}, ${x2 + 10} ${midY - 6}, ${x2 + 10} ${y2}`;

  const clamped = Math.max(0, Math.min(1, progress));
  const [pulseX, pulseY] = cubicPoint(clamped, p0, p1, p2, p3);
  const [trailX, trailY] = cubicPoint(Math.max(0, clamped - 0.14), p0, p1, p2, p3);

  const primaryHex = accent === 'emerald' ? '#10B981' : '#3B82F6';
  const secondaryHex = accent === 'emerald' ? '#3B82F6' : '#10B981';
  const topLit = clamped > 0.05;
  const bottomLit = clamped >= 0.72;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="relative max-w-[1000px] mx-auto px-5 sm:px-8 h-24 sm:h-28 select-none pointer-events-none"
    >
      {/* Subtle horizontal rail hairline behind cable */}
      <div className="absolute inset-x-5 sm:inset-x-8 top-1/2 -translate-y-1/2 cuepad-divider" />

      {/* Bus Route Label */}
      <div className="absolute right-5 sm:right-8 top-1/2 -translate-y-1/2 -mt-3.5 hidden sm:flex items-center gap-2 font-mono text-[10px] tracking-[0.12em] text-[#8A94A6]/80 bg-[#0B0D10] px-2">
        <span
          className="w-1.5 h-1.5 rounded-full transition-colors duration-200"
          style={{
            backgroundColor: bottomLit ? primaryHex : 'rgba(255,255,255,0.14)',
            boxShadow: bottomLit ? `0 0 8px ${primaryHex}` : 'none',
          }}
        />
        <span>{label}</span>
      </div>

      <svg
        viewBox="0 0 1000 120"
        preserveAspectRatio="none"
        className="w-full h-full block overflow-visible"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={primaryHex} stopOpacity="0.95" />
            <stop offset="100%" stopColor={secondaryHex} stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* Secondary fine bus trace (parallel stereo return) */}
        <path
          d={secondaryD}
          fill="none"
          stroke="rgba(255, 255, 255, 0.05)"
          strokeWidth="1.25"
          strokeDasharray="4 6"
        />

        {/* Physical dark rubber patch cable jacket */}
        <path
          d={pathD}
          fill="none"
          stroke="#181D27"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d={pathD}
          fill="none"
          stroke="rgba(255, 255, 255, 0.08)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Scroll-linked glowing signal charge along cable */}
        <motion.path
          d={pathD}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="2.5"
          strokeLinecap="round"
          style={{
            pathLength: cablePathLength,
            filter: `drop-shadow(0 0 6px ${primaryHex})`,
          }}
        />

        {/* Trailing Emerald/Blue harmonic packet */}
        {clamped > 0.14 && clamped < 0.99 && (
          <circle
            cx={trailX}
            cy={trailY}
            r="3"
            fill={secondaryHex}
            opacity="0.7"
            style={{filter: `drop-shadow(0 0 6px ${secondaryHex})`}}
          />
        )}

        {/* Leading glowing signal packet riding the cable on scroll */}
        {clamped > 0.02 && (
          <g>
            <circle
              cx={pulseX}
              cy={pulseY}
              r="7.5"
              fill={primaryHex}
              opacity="0.22"
            />
            <circle
              cx={pulseX}
              cy={pulseY}
              r="3.8"
              fill="#F8FAFC"
              stroke={primaryHex}
              strokeWidth="2"
              style={{filter: `drop-shadow(0 0 8px ${primaryHex})`}}
            />
          </g>
        )}

        {/* Top TRS Jack Socket */}
        <g transform={`translate(${x1}, ${y1})`}>
          <circle
            r="8.5"
            fill="#13161D"
            stroke={topLit ? primaryHex : 'rgba(255,255,255,0.16)'}
            strokeWidth="1.5"
          />
          <circle
            r="3.5"
            fill={topLit ? primaryHex : '#090B0F'}
            style={topLit ? {filter: `drop-shadow(0 0 6px ${primaryHex})`} : undefined}
          />
        </g>

        {/* Bottom TRS Jack Socket */}
        <g transform={`translate(${x2}, ${y2})`}>
          <circle
            r="8.5"
            fill="#13161D"
            stroke={bottomLit ? secondaryHex : 'rgba(255,255,255,0.16)'}
            strokeWidth="1.5"
          />
          <circle
            r="3.5"
            fill={bottomLit ? secondaryHex : '#090B0F'}
            style={bottomLit ? {filter: `drop-shadow(0 0 6px ${secondaryHex})`} : undefined}
          />
        </g>
      </svg>
    </div>
  );
}

const TICKER_ITEMS: readonly string[] = [
  '48 KHZ',
  '32-BIT FLOAT',
  '-14 LUFS NORMALIZATION',
  'GLOBAL OS HOTKEYS',
  'AUTO-PTT INJECTION',
  'WEBMIDI & STREAM DECK',
  'ZERO LATENCY',
  'LOCAL AUDIO ENGINE',
];

function TickerSequence() {
  return (
    <div className="flex items-center shrink-0">
      {TICKER_ITEMS.map((item, idx) => (
        <span
          key={`${item}-${idx}`}
          className="inline-flex items-center gap-5 px-5 font-mono text-xs sm:text-[13px] font-semibold tracking-[0.16em] text-[#E2E8F0] whitespace-nowrap"
        >
          <span>{item}</span>
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 rounded-full ${
              idx % 2 === 0 ? 'bg-[#3B82F6]' : 'bg-[#10B981]'
            }`}
          />
        </span>
      ))}
    </div>
  );
}

export function HeroSignalOutJack() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative z-20 flex flex-col items-center select-none"
    >
      {/* Recessed Bottom-Center TRS Output Jack */}
      <svg viewBox="0 0 28 28" className="w-6 h-6 block overflow-visible">
        <circle
          cx="14"
          cy="14"
          r="9"
          fill="#13161D"
          stroke="rgba(59, 130, 246, 0.55)"
          strokeWidth="1.5"
        />
        <circle
          cx="14"
          cy="14"
          r="3.8"
          fill="#3B82F6"
          style={{filter: 'drop-shadow(0 0 6px rgba(59, 130, 246, 0.85))'}}
        />
      </svg>

      {/* Short Vertical Jacket Cable dropping cleanly into the Ticker */}
      <div className="relative w-1.5 h-7 bg-[#181D27] flex justify-center">
        <span className="w-[2px] h-full bg-gradient-to-b from-[#3B82F6] to-[#3B82F6]/60 shadow-[0_0_8px_rgba(59,130,246,0.75)]" />
      </div>
    </div>
  );
}

export function StudioTelemetryTicker() {
  return (
    <div
      aria-label="CuePad audio engine specifications"
      className="cuepad-marquee-wrap relative w-full overflow-hidden bg-[#10131A] border-y border-white/[0.07] py-3.5 select-none"
    >
      {/* Subtle centered vertical signal conduit threading from Hero into PATCH 01 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[6px] bg-[#181D27]/70 flex justify-center"
      >
        <span className="w-[2px] h-full bg-gradient-to-b from-[#3B82F6]/65 via-[#10B981]/50 to-[#3B82F6]/75" />
      </div>

      {/* Subtle edge fade masks */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-28 z-10 bg-gradient-to-r from-[#0B0D10] to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-28 z-10 bg-gradient-to-l from-[#0B0D10] to-transparent"
      />

      <div className="cuepad-marquee-track relative z-10">
        <TickerSequence />
        <TickerSequence />
        <TickerSequence />
        <TickerSequence />
      </div>
    </div>
  );
}
