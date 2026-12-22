import {Play, RotateCcw, Sliders, Square} from 'lucide-react';
import {useReducedMotion} from 'motion/react';
import {useCallback, useEffect, useRef, useState, type ReactNode, type RefObject} from 'react';
import {useI18n} from '../i18n/context';
import {SignalPatchCable} from './StudioPatchRig';

type TriggerMode = 'one-shot' | 'hold' | 'toggle';
type VoiceMode = 'overlap' | 'single';

const RAW_WAVEFORM_BARS: readonly number[] = [
  0.54, 0.88, 1.0, 0.96, 1.0, 0.84, 0.98, 1.0, 0.92, 0.78, 1.0, 0.99, 0.86, 0.94, 1.0, 0.91, 0.82,
  0.97, 1.0, 0.89, 0.76, 0.95, 1.0, 0.93, 0.85, 0.98, 0.9, 0.74, 0.88, 0.96, 0.82, 0.68, 0.78,
  0.64, 0.52, 0.42,
];

const NORMALIZED_WAVEFORM_BARS: readonly number[] = [
  0.28, 0.46, 0.58, 0.52, 0.6, 0.44, 0.54, 0.59, 0.48, 0.4, 0.56, 0.55, 0.45, 0.5, 0.58, 0.47,
  0.42, 0.53, 0.57, 0.46, 0.39, 0.51, 0.56, 0.49, 0.43, 0.54, 0.47, 0.37, 0.45, 0.52, 0.42, 0.34,
  0.39, 0.31, 0.25, 0.19,
];

const LANE_DURATIONS_MS: readonly number[] = [2400, 1750, 2050];
const RACK02_CLIP_DURATION_MS = 1440;
const LANE_METER_SEGMENTS = 8;

function formatShortTimecode(ms: number): string {
  const clamped = Math.max(0, Math.min(RACK02_CLIP_DURATION_MS, ms));
  const seconds = Math.floor(clamped / 1000);
  const centis = Math.floor((clamped % 1000) / 10);
  return `00:${String(seconds).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

function useSectionInView(ref: RefObject<HTMLElement | null>, threshold = 0.2): boolean {
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      {threshold, rootMargin: '40px 0px'},
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, threshold]);

  return inView;
}

function RackScrew() {
  return (
    <svg
      viewBox="0 0 12 12"
      aria-hidden="true"
      className="w-2.5 h-2.5 text-white/[0.16] shrink-0"
    >
      <circle cx="6" cy="6" r="5" fill="#0B0D10" stroke="currentColor" strokeWidth="1" />
      <line x1="3.4" y1="8.6" x2="8.6" y2="3.4" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

interface RackChassisProps {
  moduleTag: string;
  ledTone: 'blue' | 'emerald' | 'amber' | 'red' | 'idle';
  ledText: string;
  signalArrived?: boolean;
  children: ReactNode;
}

function RackChassis({
  moduleTag,
  ledTone,
  ledText,
  signalArrived = false,
  children,
}: RackChassisProps) {
  const effectiveTone = ledTone === 'idle' && signalArrived ? 'blue' : ledTone;

  const ledClass =
    effectiveTone === 'emerald'
      ? 'bg-[#10B981] shadow-[0_0_9px_rgba(16,185,129,0.85)]'
      : effectiveTone === 'blue'
        ? 'bg-[#3B82F6] shadow-[0_0_9px_rgba(59,130,246,0.85)]'
        : effectiveTone === 'amber'
          ? 'bg-[#F59E0B] shadow-[0_0_9px_rgba(245,158,11,0.85)]'
          : effectiveTone === 'red'
            ? 'bg-[#EF4444] shadow-[0_0_9px_rgba(239,68,68,0.85)]'
            : 'bg-white/15';

  const textClass =
    effectiveTone === 'emerald'
      ? 'text-[#10B981]'
      : effectiveTone === 'blue'
        ? 'text-[#3B82F6]'
        : effectiveTone === 'amber'
          ? 'text-[#F59E0B]'
          : effectiveTone === 'red'
            ? 'text-[#EF4444]'
            : 'text-[#8A94A6]';

  return (
    <div
      className={`cuepad-chassis rounded-xl p-4 sm:p-5 space-y-4 transition-[border-color,box-shadow] duration-300 ${
        signalArrived
          ? 'border-[#3B82F6]/30 shadow-[inset_0_1px_0_rgba(59,130,246,0.16)]'
          : ''
      }`}
    >
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5 min-w-0">
          <RackScrew />
          <span className="font-mono text-[10px] sm:text-[11px] tracking-[0.1em] text-[#8A94A6] truncate">
            {moduleTag}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-wider tabular-nums">
            <span
              className={`w-1.5 h-1.5 rounded-full transition-all duration-150 ${ledClass}`}
              aria-hidden="true"
            />
            <span className={textClass}>{ledText}</span>
          </span>
          <RackScrew />
        </div>
      </div>

      {children}

      <div className="flex items-center justify-between pt-1" aria-hidden="true">
        <RackScrew />
        <div
          className={`h-[2px] w-16 rounded-full transition-colors duration-300 ${
            signalArrived ? 'bg-[#3B82F6]/35' : 'bg-white/[0.05]'
          }`}
        />
        <RackScrew />
      </div>
    </div>
  );
}

/**
 * RACK 01: Trigger Matrix — 120 BPM live beat clock + LCD scanline + interactive One-Shot / Hold / Toggle
 */
function TriggerMatrixRack({signalArrived}: {signalArrived: boolean}) {
  const {t} = useI18n();
  const copy = t.cuepadPage.capabilities.rack01;
  const shouldReduceMotion = useReducedMotion() ?? false;
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useSectionInView(sectionRef);

  const [mode, setMode] = useState<TriggerMode>('one-shot');
  const [activeKey, setActiveKey] = useState<'hotkey' | 'midi' | null>(null);
  const [latchedKeys, setLatchedKeys] = useState<Record<'hotkey' | 'midi', boolean>>({
    hotkey: false,
    midi: false,
  });
  const [pulseKey, setPulseKey] = useState<'hotkey' | 'midi' | null>(null);
  const [beatStep, setBeatStep] = useState(0);
  const pulseTimerRef = useRef<number | null>(null);

  // Live 120 BPM studio clock (500ms per beat) when scrolled into view
  useEffect(() => {
    if (!inView || shouldReduceMotion) {
      return;
    }
    const id = window.setInterval(() => {
      setBeatStep((prev) => (prev + 1) % 4);
    }, 500);
    return () => window.clearInterval(id);
  }, [inView, shouldReduceMotion]);

  const clearAllSustained = useCallback(() => {
    setActiveKey(null);
    setLatchedKeys({hotkey: false, midi: false});
  }, []);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  const handleModeChange = (nextMode: TriggerMode) => {
    clearAllSustained();
    setPulseKey(null);
    setMode(nextMode);
  };

  const handlePadDown = (which: 'hotkey' | 'midi') => {
    if (mode === 'one-shot') {
      setPulseKey(which);
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
      pulseTimerRef.current = window.setTimeout(() => {
        setPulseKey(null);
      }, 650);
      return;
    }

    if (mode === 'hold') {
      setActiveKey(which);
      return;
    }

    setLatchedKeys((prev) => ({...prev, [which]: !prev[which]}));
  };

  const handlePadUp = (which: 'hotkey' | 'midi') => {
    if (mode === 'hold' && activeKey === which) {
      setActiveKey(null);
    }
  };

  const isAnyLatched = latchedKeys.hotkey || latchedKeys.midi;
  const statusText =
    mode === 'hold' && activeKey
      ? copy.stateHolding
      : mode === 'toggle' && isAnyLatched
        ? copy.stateLatched
        : pulseKey
          ? copy.stateTriggered
          : inView
            ? '120 BPM · CLOCK SYNC'
            : copy.stateIdle;

  const ledTone =
    activeKey || isAnyLatched
      ? 'emerald'
      : pulseKey
        ? 'blue'
        : inView
          ? beatStep % 2 === 0
            ? 'blue'
            : 'emerald'
          : 'idle';

  const modeNote =
    mode === 'one-shot'
      ? copy.oneShotNote
      : mode === 'hold'
        ? copy.holdNote
        : copy.toggleNote;

  const modes: {id: TriggerMode; label: string}[] = [
    {id: 'one-shot', label: copy.modeOneShot},
    {id: 'hold', label: copy.modeHold},
    {id: 'toggle', label: copy.modeToggle},
  ];

  const pads: {
    id: 'hotkey' | 'midi';
    label: string;
    sublabel: string;
    midiNote: string;
    beatParity: number;
  }[] = [
    {id: 'hotkey', label: 'Alt + 1', sublabel: copy.keyboardSource, midiNote: 'KEY_1', beatParity: 0},
    {
      id: 'midi',
      label: 'MIDI CC 36',
      sublabel: copy.midiSource,
      midiNote: 'CH 1 · NOTE C2',
      beatParity: 1,
    },
  ];

  return (
    <article
      ref={sectionRef}
      id="features"
      className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center"
    >
      <div className="lg:col-span-5 space-y-3.5">
        <p className="font-mono text-[11px] tracking-[0.12em] text-[#3B82F6]">
          {t.cuepadPage.capabilities.featuresIndex}
        </p>
        <h2 className="font-display text-2xl sm:text-[1.65rem] font-bold tracking-tight text-[#F8FAFC] leading-tight">
          {t.cuepadPage.capabilities.hotkeysTitle}
        </h2>
        <p className="text-[15px] text-[#8A94A6] leading-relaxed">
          {t.cuepadPage.capabilities.hotkeysBody}
        </p>
      </div>

      <div className="lg:col-span-7">
        <RackChassis
          moduleTag={copy.moduleTag}
          ledTone={ledTone}
          ledText={statusText}
          signalArrived={signalArrived}
        >
          {/* 3-Way Hardware Trigger Switch */}
          <div
            role="radiogroup"
            aria-label="Trigger mode switch"
            className="grid grid-cols-3 gap-1.5 p-1.5 rounded-lg cuepad-lcd"
          >
            {modes.map((item) => {
              const isSelected = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => handleModeChange(item.id)}
                  className={`py-2 px-2.5 min-h-[36px] rounded-md font-mono text-xs font-medium transition-colors duration-150 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6] ${
                    isSelected
                      ? 'bg-[#1A1F2B] text-[#F8FAFC] border border-[#3B82F6]/45'
                      : 'text-[#8A94A6] border border-transparent hover:text-[#F8FAFC]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isSelected
                        ? 'bg-[#3B82F6] shadow-[0_0_6px_rgba(59,130,246,0.85)]'
                        : 'bg-white/15'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* LCD Mode Readout with Animated Active Scanline */}
          <div className="relative overflow-hidden cuepad-lcd rounded-lg px-3 py-2 flex items-center justify-between gap-3 font-mono text-[11px]">
            {inView && !shouldReduceMotion && (
              <div
                aria-hidden="true"
                className="cuepad-lcd-scanline pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#3B82F6]/15 to-transparent"
              />
            )}
            <span className="relative z-10 text-[#8A94A6] truncate">{modeNote}</span>
            <div className="relative z-10 flex items-center gap-1.5 shrink-0" aria-hidden="true">
              {[0, 1, 2, 3].map((dot) => (
                <span
                  key={dot}
                  className={`w-1 h-1 rounded-full transition-colors duration-100 ${
                    inView && beatStep === dot
                      ? dot % 2 === 0
                        ? 'bg-[#3B82F6]'
                        : 'bg-[#10B981]'
                      : 'bg-white/15'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Backlit Physical Hardware Keycaps with 120 BPM Studio Pulse */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
            {pads.map((pad) => {
              const isManualLit =
                (mode === 'one-shot' && pulseKey === pad.id) ||
                (mode === 'hold' && activeKey === pad.id) ||
                (mode === 'toggle' && latchedKeys[pad.id]);
              const isBeatLit = inView && !shouldReduceMotion && beatStep % 2 === pad.beatParity;
              const isMidi = pad.id === 'midi';

              return (
                <button
                  key={pad.id}
                  type="button"
                  data-pressed={isManualLit ? 'true' : 'false'}
                  onPointerDown={() => handlePadDown(pad.id)}
                  onPointerUp={() => handlePadUp(pad.id)}
                  onPointerLeave={() => handlePadUp(pad.id)}
                  onPointerCancel={() => handlePadUp(pad.id)}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                      e.preventDefault();
                      handlePadDown(pad.id);
                    }
                  }}
                  onKeyUp={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      handlePadUp(pad.id);
                    }
                  }}
                  className={`cuepad-keycap group text-left rounded-lg p-3.5 border cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6] ${
                    isManualLit
                      ? 'bg-[#172133] border-[#3B82F6]/80'
                      : isBeatLit
                        ? isMidi
                          ? 'bg-[#10191C] border-[#10B981]/35'
                          : 'bg-[#101622] border-[#3B82F6]/35'
                        : 'bg-[#0E1117] border-white/[0.08] hover:border-white/[0.18]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] tracking-wider text-[#8A94A6]">
                      {pad.sublabel}
                    </span>
                    <span
                      className={`w-2 h-2 rounded-full transition-all duration-150 ${
                        isManualLit
                          ? 'bg-[#3B82F6] shadow-[0_0_10px_rgba(59,130,246,0.95)]'
                          : isBeatLit
                            ? isMidi
                              ? 'bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.85)]'
                              : 'bg-[#3B82F6] shadow-[0_0_8px_rgba(59,130,246,0.85)]'
                            : 'bg-white/10 group-hover:bg-white/25'
                      }`}
                      aria-hidden="true"
                    />
                  </div>

                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <span className="font-mono text-base font-semibold tracking-tight text-[#F8FAFC]">
                      {pad.label}
                    </span>
                    <span className="font-mono text-[10px] text-[#8A94A6] tabular-nums">
                      {pad.midiNote}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </RackChassis>
      </div>
    </article>
  );
}

/**
 * RACK 02: Waveform Trimmer & -14 LUFS Normalizer — Live Playhead Sweep + Timecode + Elastic Compression
 */
function LufsNormalizerRack({signalArrived}: {signalArrived: boolean}) {
  const {t} = useI18n();
  const copy = t.cuepadPage.capabilities.rack02;
  const shouldReduceMotion = useReducedMotion() ?? false;
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useSectionInView(sectionRef);

  const [isNormalized, setIsNormalized] = useState(false);
  const [playheadFrac, setPlayheadFrac] = useState(0);
  const [displayLufs, setDisplayLufs] = useState(-6.2);
  const [displayPeak, setDisplayPeak] = useState(1.4);

  // Continuous glowing vertical playhead sweep + live updating timecode when in view
  useEffect(() => {
    if (!inView || shouldReduceMotion) {
      return;
    }
    let rafId = 0;
    const startTs = performance.now();

    const step = (now: number) => {
      const elapsed = (now - startTs) % RACK02_CLIP_DURATION_MS;
      setPlayheadFrac(elapsed / RACK02_CLIP_DURATION_MS);
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [inView, shouldReduceMotion]);

  // Smooth numeric interpolation of LUFS and Peak dBFS on toggle
  useEffect(() => {
    const targetLufs = isNormalized ? -14.0 : -6.2;
    const targetPeak = isNormalized ? -0.3 : 1.4;
    if (shouldReduceMotion) {
      setDisplayLufs(targetLufs);
      setDisplayPeak(targetPeak);
      return;
    }

    const fromLufs = isNormalized ? -6.2 : -14.0;
    const fromPeak = isNormalized ? 1.4 : -0.3;
    const duration = 420;
    const start = performance.now();
    let rafId = 0;

    const animateNumbers = (now: number) => {
      const tNorm = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - tNorm, 3);
      setDisplayLufs(fromLufs + (targetLufs - fromLufs) * eased);
      setDisplayPeak(fromPeak + (targetPeak - fromPeak) * eased);
      if (tNorm < 1) {
        rafId = window.requestAnimationFrame(animateNumbers);
      }
    };

    rafId = window.requestAnimationFrame(animateNumbers);
    return () => window.cancelAnimationFrame(rafId);
  }, [isNormalized, shouldReduceMotion]);

  const bars = isNormalized ? NORMALIZED_WAVEFORM_BARS : RAW_WAVEFORM_BARS;
  const peakPrefix = displayPeak >= 0 ? '+' : '';
  const currentTimeDisplay = formatShortTimecode(playheadFrac * RACK02_CLIP_DURATION_MS);

  return (
    <article
      ref={sectionRef}
      id="editor"
      className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center"
    >
      <div className="lg:col-span-5 space-y-3.5 lg:order-2">
        <p className="font-mono text-[11px] tracking-[0.12em] text-[#3B82F6]">
          {t.cuepadPage.capabilities.editorIndex}
        </p>
        <h2 className="font-display text-2xl sm:text-[1.65rem] font-bold tracking-tight text-[#F8FAFC] leading-tight">
          {t.cuepadPage.capabilities.trimmerTitle}
        </h2>
        <p className="text-[15px] text-[#8A94A6] leading-relaxed">
          {t.cuepadPage.capabilities.trimmerBody}
        </p>
      </div>

      <div className="lg:col-span-7 lg:order-1">
        <RackChassis
          moduleTag={copy.moduleTag}
          ledTone={isNormalized ? 'emerald' : 'red'}
          ledText={isNormalized ? copy.safeBadge : copy.clipBadge}
          signalArrived={signalArrived}
        >
          {/* Interactive Waveform LCD Well with Live Sweeping Playhead */}
          <div className="cuepad-lcd rounded-lg p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs tabular-nums">
              <div className="flex items-center gap-2.5">
                <span
                  className={`font-semibold transition-colors duration-300 ${
                    isNormalized ? 'text-[#3B82F6]' : 'text-[#EF4444]'
                  }`}
                >
                  {displayLufs.toFixed(1)} LUFS
                </span>
                <span className="text-white/20" aria-hidden="true">
                  ·
                </span>
                <span
                  className={`transition-colors duration-300 ${
                    isNormalized ? 'text-[#10B981]' : 'text-[#F59E0B]'
                  }`}
                >
                  Peak {peakPrefix}
                  {displayPeak.toFixed(1)} dBFS
                </span>
              </div>

              <span className="text-[11px] text-[#E2E8F0]">
                {currentTimeDisplay}{' '}
                <span className="text-[#8A94A6]">/ 00:01.44</span>
              </span>
            </div>

            {/* Waveform Bars Display + Sweeping Playhead */}
            <div className="relative h-24 rounded-md bg-[#06080B] border border-white/[0.05] px-2.5 overflow-hidden flex items-center gap-[3px]">
              {/* 0 dBFS Top Clip Rail */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-1.5 h-px transition-colors duration-300 ${
                  isNormalized ? 'bg-white/[0.06]' : 'bg-[#EF4444]/45'
                }`}
              />
              {/* -14 LUFS Target Dashed Guide */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-[26%] border-t border-dashed border-[#3B82F6]/40 flex justify-end pr-2"
              >
                <span className="-mt-3.5 font-mono text-[9px] text-[#3B82F6]/80 bg-[#06080B]/90 px-1">
                  {copy.targetLineLabel}
                </span>
              </div>

              {/* Sweeping Vertical Playhead Beam */}
              {inView && (
                <div
                  aria-hidden="true"
                  style={{
                    left: `${(playheadFrac * 100).toFixed(2)}%`,
                  }}
                  className={`pointer-events-none absolute inset-y-0 z-20 w-[2px] -translate-x-1/2 ${
                    isNormalized
                      ? 'bg-[#60A5FA] shadow-[0_0_10px_rgba(59,130,246,0.95)]'
                      : 'bg-[#F87171] shadow-[0_0_10px_rgba(239,68,68,0.95)]'
                  }`}
                />
              )}

              {bars.map((amp, idx) => {
                const barPos = (idx + 0.5) / bars.length;
                const distToHead = Math.abs(barPos - playheadFrac);
                const isUnderHead = inView && distToHead < 0.045;
                const isClippingBar = !isNormalized && amp >= 0.9;
                const isHotBar = !isNormalized && amp >= 0.78 && amp < 0.9;
                const liveAmp = isUnderHead ? Math.min(1.02, amp * 1.12) : amp;

                return (
                  <span
                    key={idx}
                    className="relative z-10 flex-1 h-full flex items-center justify-center"
                  >
                    <span
                      style={{
                        transform: `scaleY(${liveAmp})`,
                        transitionDelay: `${(idx % 6) * 14}ms`,
                      }}
                      className={`block w-[3px] h-[78px] rounded-[1px] origin-center transition-[transform,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isNormalized
                          ? isUnderHead
                            ? 'bg-[#93C5FD]'
                            : 'bg-[#3B82F6]'
                          : isUnderHead
                            ? 'bg-[#FCA5A5]'
                            : isClippingBar
                              ? 'bg-[#EF4444]'
                              : isHotBar
                                ? 'bg-[#F59E0B]'
                                : 'bg-[#F59E0B]/70'
                      }`}
                    />
                  </span>
                );
              })}
            </div>
          </div>

          {/* Action Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="font-mono text-[11px] text-[#8A94A6] tabular-nums">
              {isNormalized ? 'GAIN -7.8 dB · TRUE-PEAK -1.0 dBTP' : 'CLIP DETECTED · +1.4 dBFS'}
            </div>

            <button
              type="button"
              onClick={() => setIsNormalized((prev) => !prev)}
              className={`cuepad-keycap inline-flex items-center gap-2 px-4 py-2 min-h-[38px] rounded-lg font-mono text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6] ${
                isNormalized
                  ? 'bg-[#0E1117] border border-white/[0.1] text-[#8A94A6] hover:text-[#F8FAFC]'
                  : 'bg-[#3B82F6] hover:bg-[#2563EB] border border-[#60A5FA]/40 text-[#F8FAFC]'
              }`}
            >
              {isNormalized ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copy.resetClipCta}</span>
                </>
              ) : (
                <>
                  <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copy.autoLevelCta}</span>
                </>
              )}
            </button>
          </div>
        </RackChassis>
      </div>
    </article>
  );
}

/**
 * RACK 03: Voice Bus — Auto-animating Overlap / Single Voice channels with dancing LED meters + Kill Signal
 */
interface LanePlayback {
  startTime: number;
  durationMs: number;
  progress: number;
  level: number;
}

function LaneLedMeter({level}: {level: number}) {
  const lit = Math.round(level * LANE_METER_SEGMENTS);
  return (
    <div className="flex items-center gap-[2px]" aria-hidden="true">
      {Array.from({length: LANE_METER_SEGMENTS}).map((_, i) => {
        const isLit = i < lit;
        const color = i >= 6 ? 'bg-[#F59E0B]' : 'bg-[#10B981]';
        return (
          <span
            key={i}
            className={`w-[4px] h-[7px] rounded-[1px] transition-colors duration-75 ${
              isLit ? color : 'bg-white/[0.07]'
            }`}
          />
        );
      })}
    </div>
  );
}

function VoiceBusRack({signalArrived}: {signalArrived: boolean}) {
  const {t} = useI18n();
  const copy = t.cuepadPage.capabilities.rack03;
  const shouldReduceMotion = useReducedMotion() ?? false;
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useSectionInView(sectionRef);

  const [voiceMode, setVoiceMode] = useState<VoiceMode>('overlap');
  const [lanes, setLanes] = useState<Record<number, LanePlayback>>({});
  const [isKilled, setIsKilled] = useState(false);

  const voiceModeRef = useRef<VoiceMode>(voiceMode);
  voiceModeRef.current = voiceMode;

  const nextLaneIdxRef = useRef(0);
  const activeLanesRef = useRef<Record<number, {startTime: number; durationMs: number}>>({});
  const rafRef = useRef<number | null>(null);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const tick = useCallback(() => {
    const now = performance.now();
    const nextState: Record<number, LanePlayback> = {};
    let anyActive = false;

    for (const [key, item] of Object.entries(activeLanesRef.current)) {
      const idx = Number(key);
      const elapsed = now - item.startTime;
      if (elapsed >= item.durationMs) {
        delete activeLanesRef.current[idx];
      } else {
        anyActive = true;
        const progress = elapsed / item.durationMs;
        // Organic lively envelope with harmonic micro-ripple so LED meters dance realistically
        const env = Math.sin(progress * Math.PI);
        const ripple = 0.65 + 0.35 * Math.sin(now * 0.017 + idx * 2.1);
        const level = Math.max(0.12, Math.min(1, env * ripple * 1.15));
        nextState[idx] = {
          startTime: item.startTime,
          durationMs: item.durationMs,
          progress,
          level,
        };
      }
    }

    setLanes(nextState);
    if (anyActive) {
      rafRef.current = window.requestAnimationFrame(tick);
    } else {
      rafRef.current = null;
    }
  }, []);

  const fireLaneVisual = useCallback(
    (laneIndex: number, modeOverride?: VoiceMode) => {
      const activeMode = modeOverride ?? voiceModeRef.current;
      const durationMs = LANE_DURATIONS_MS[laneIndex] ?? 1900;

      const now = performance.now();
      if (activeMode === 'single') {
        activeLanesRef.current = {
          [laneIndex]: {startTime: now, durationMs},
        };
      } else {
        activeLanesRef.current = {
          ...activeLanesRef.current,
          [laneIndex]: {startTime: now, durationMs},
        };
      }

      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(tick);
      }
    },
    [tick],
  );

  // Auto-run lively demo loop when scrolled into view (until user clicks Esc — Kill Signal)
  useEffect(() => {
    if (!inView || isKilled || shouldReduceMotion) {
      return;
    }

    // Fire immediately on entering view so there is zero dead standby state
    fireLaneVisual(0);
    const secondKick = window.setTimeout(() => {
      if (voiceModeRef.current === 'overlap') {
        fireLaneVisual(1);
      }
    }, 340);

    nextLaneIdxRef.current = 2;
    const loopId = window.setInterval(() => {
      const idx = nextLaneIdxRef.current % 3;
      nextLaneIdxRef.current = (idx + 1) % 3;
      fireLaneVisual(idx);
    }, 920);

    return () => {
      window.clearTimeout(secondKick);
      window.clearInterval(loopId);
    };
  }, [fireLaneVisual, inView, isKilled, shouldReduceMotion]);

  useEffect(() => {
    return () => stopLoop();
  }, [stopLoop]);

  const handleModeSwitch = (nextMode: VoiceMode) => {
    setVoiceMode(nextMode);
    voiceModeRef.current = nextMode;
    setIsKilled(false);
    if (nextMode === 'single') {
      fireLaneVisual(0, 'single');
    } else {
      fireLaneVisual(0, 'overlap');
      window.setTimeout(() => fireLaneVisual(1, 'overlap'), 160);
    }
  };

  const handleCycleTrigger = () => {
    setIsKilled(false);
    const idx = nextLaneIdxRef.current % 3;
    nextLaneIdxRef.current = (idx + 1) % 3;
    fireLaneVisual(idx);
  };

  const handleKillSignal = () => {
    activeLanesRef.current = {};
    stopLoop();
    setLanes({});
    setIsKilled(true);
  };

  const activeEntries = Object.values(lanes);
  const activeCount = activeEntries.length;
  const peakLevel = activeEntries.reduce((max, l) => Math.max(max, l.level), 0);
  const dynamicDb =
    activeCount === 0
      ? '-∞ dB'
      : `${(-24 + peakLevel * 14 + Math.min(2, activeCount - 1) * 1.9).toFixed(1)} dB`;

  const ledTone =
    activeCount === 0
      ? isKilled
        ? 'amber'
        : 'idle'
      : activeCount >= 3
        ? 'amber'
        : 'emerald';

  const ledText =
    activeCount === 0 ? copy.mutedLabel : `${activeCount} ${copy.activeVoicesUnit}`;

  return (
    <article
      ref={sectionRef}
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center"
    >
      <div className="lg:col-span-5 space-y-3.5">
        <p className="font-mono text-[11px] tracking-[0.12em] text-[#3B82F6]">
          {t.cuepadPage.capabilities.overlapIndex}
        </p>
        <h2 className="font-display text-2xl sm:text-[1.65rem] font-bold tracking-tight text-[#F8FAFC] leading-tight">
          {t.cuepadPage.capabilities.overlapTitle}
        </h2>
        <p className="text-[15px] text-[#8A94A6] leading-relaxed">
          {t.cuepadPage.capabilities.overlapBody}
        </p>
      </div>

      <div className="lg:col-span-7">
        <RackChassis
          moduleTag={copy.moduleTag}
          ledTone={ledTone}
          ledText={ledText}
          signalArrived={signalArrived}
        >
          {/* Mode Toggle + Live Output dB Readout */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="radiogroup"
              aria-label="Voice routing mode"
              className="inline-flex items-center gap-1 p-1 rounded-lg cuepad-lcd"
            >
              <button
                type="button"
                role="radio"
                aria-checked={voiceMode === 'overlap'}
                onClick={() => handleModeSwitch('overlap')}
                className={`px-3 py-1.5 min-h-[34px] rounded-md font-mono text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6] ${
                  voiceMode === 'overlap'
                    ? 'bg-[#3B82F6] text-[#F8FAFC]'
                    : 'text-[#8A94A6] hover:text-[#F8FAFC]'
                }`}
              >
                {copy.overlapMode}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={voiceMode === 'single'}
                onClick={() => handleModeSwitch('single')}
                className={`px-3 py-1.5 min-h-[34px] rounded-md font-mono text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6] ${
                  voiceMode === 'single'
                    ? 'bg-[#3B82F6] text-[#F8FAFC]'
                    : 'text-[#8A94A6] hover:text-[#F8FAFC]'
                }`}
              >
                {copy.singleVoiceMode}
              </button>
            </div>

            <div className="cuepad-lcd rounded-lg px-3 py-1.5 font-mono text-xs tabular-nums flex items-center gap-2 min-w-[104px] justify-between">
              <span className="text-[10px] text-[#8A94A6]">OUT</span>
              <span
                className={`font-semibold ${
                  activeCount === 0
                    ? 'text-[#8A94A6]'
                    : activeCount >= 3
                      ? 'text-[#F59E0B]'
                      : 'text-[#10B981]'
                }`}
              >
                {dynamicDb}
              </span>
            </div>
          </div>

          {/* 3 Stacked Audio Track Lanes with Live Dancing LED Meters */}
          <div className="cuepad-lcd rounded-lg p-2.5 space-y-2">
            {copy.lanes.map((laneTitle, idx) => {
              const active = lanes[idx];
              const isPlaying = active !== undefined;
              const progress = active?.progress ?? 0;
              const level = active?.level ?? 0;
              const laneDb = isPlaying ? `${(-26 + level * 15).toFixed(1)} dB` : '-∞ dB';

              return (
                <button
                  key={laneTitle}
                  type="button"
                  onClick={() => {
                    setIsKilled(false);
                    fireLaneVisual(idx);
                  }}
                  className={`w-full text-left rounded-md px-3 py-2 border transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6] ${
                    isPlaying
                      ? 'bg-[#121826] border-[#3B82F6]/45'
                      : 'bg-[#0C0F14] border-white/[0.04] hover:border-white/[0.12]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="inline-flex items-center gap-2 font-mono text-[11px] text-[#F8FAFC] truncate">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isPlaying
                            ? 'bg-[#10B981] shadow-[0_0_6px_rgba(16,185,129,0.85)]'
                            : 'bg-white/15'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{laneTitle}</span>
                    </span>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <LaneLedMeter level={level} />
                      <span className="font-mono text-[10px] text-[#8A94A6] tabular-nums w-12 text-right">
                        {laneDb}
                      </span>
                    </div>
                  </div>

                  {/* Track Progress Bar */}
                  <div className="h-1.5 rounded-full bg-[#06080B] overflow-hidden">
                    <div
                      style={{
                        transform: `scaleX(${isPlaying ? Math.max(0.05, progress) : 0})`,
                      }}
                      className="h-full w-full origin-left bg-[#3B82F6] transition-transform duration-75"
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Bottom Action Row: Trigger Cue + Esc Kill Signal */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleCycleTrigger}
              className="cuepad-keycap inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] rounded-lg bg-[#0E1117] border border-white/[0.1] hover:border-[#3B82F6]/60 font-mono text-xs font-medium text-[#F8FAFC] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
            >
              <Play className="w-3 h-3 text-[#3B82F6] fill-[#3B82F6]" aria-hidden="true" />
              <span>{copy.triggerCueCta}</span>
            </button>

            <button
              type="button"
              onClick={handleKillSignal}
              className="cuepad-keycap inline-flex items-center gap-2 px-3.5 py-2 min-h-[36px] rounded-lg bg-[#0E1117] border border-white/[0.1] hover:border-[#F59E0B]/60 font-mono text-xs font-medium text-[#F8FAFC] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
            >
              <kbd className="px-1.5 py-0.5 text-[10px] rounded bg-[#06080B] border border-white/[0.1] text-[#8A94A6]">
                Esc
              </kbd>
              <span className="text-white/25" aria-hidden="true">
                —
              </span>
              <Square className="w-2.5 h-2.5 text-[#F59E0B] fill-[#F59E0B]" aria-hidden="true" />
              <span>{copy.killSignalCta}</span>
            </button>
          </div>
        </RackChassis>
      </div>
    </article>
  );
}

interface StudioRackModulesProps {
  rack01Signal: boolean;
}

export function StudioRackModules({rack01Signal}: StudioRackModulesProps) {
  const [rack02Signal, setRack02Signal] = useState(false);
  const [rack03Signal, setRack03Signal] = useState(false);

  return (
    <section className="py-6 sm:py-10">
      <div className="max-w-[1000px] mx-auto px-5 sm:px-8">
        <TriggerMatrixRack signalArrived={rack01Signal} />
      </div>

      <SignalPatchCable
        from="right"
        to="left"
        label="PATCH 02 · TRIGGER → LUFS DSP"
        accent="blue"
        onSignalArrive={setRack02Signal}
      />

      <div className="max-w-[1000px] mx-auto px-5 sm:px-8">
        <LufsNormalizerRack signalArrived={rack02Signal} />
      </div>

      <SignalPatchCable
        from="left"
        to="right"
        label="PATCH 03 · NORMALIZED → VOICE BUS"
        accent="emerald"
        onSignalArrive={setRack03Signal}
      />

      <div className="max-w-[1000px] mx-auto px-5 sm:px-8">
        <VoiceBusRack signalArrived={rack03Signal} />
      </div>
    </section>
  );
}
