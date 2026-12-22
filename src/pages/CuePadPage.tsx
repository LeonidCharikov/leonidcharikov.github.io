import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  X,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {useEffect, useRef, useState, type RefObject} from 'react';
import {CuePadLogo} from '../components/CuePadLogo';
import {LanguageSwitcher} from '../components/LanguageSwitcher';
import {MediaFrame} from '../components/MediaFrame';
import {INDUSTRIAL_EASE} from '../components/OmniDeskMotion';
import {
  HeroSignalOutJack,
  SignalPatchCable,
  StudioTelemetryTicker,
} from '../components/StudioPatchRig';
import {StudioRackModules} from '../components/StudioRackModules';
import {EXTERNAL_LINKS, MEDIA_ASSETS} from '../data/links';
import {useI18n} from '../i18n/context';
import type {CuePadScreenshotId, PageRoute} from '../i18n/types';

type CuePadSection = 'features' | 'editor' | 'demo';

interface CuePadPageProps {
  onNavigate: (route: PageRoute, hash?: string) => void;
}

interface CursorWaveTarget {
  targetX: number;
  targetY: number;
  targetActive: number;
  targetSpeed: number;
}

const SCREENSHOT_SRC: Record<CuePadScreenshotId, string> = {
  darkGrid: MEDIA_ASSETS.cuepadScreens.darkGrid,
  trimmer: MEDIA_ASSETS.cuepadScreens.trimmer,
  hotkeysPtt: MEDIA_ASSETS.cuepadScreens.hotkeysPtt,
  lightList: MEDIA_ASSETS.cuepadScreens.lightList,
};

function CornerScrew() {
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

/**
 * Full-width edge-to-edge 3-ribbon cursor-reactive acoustic wave canvas.
 * Smoothly flows like a live studio oscilloscope on idle and responds via damped lerp
 * to mouse X/Y coordinates (modulating amplitude, frequency, focal peak, and harmonic resonance).
 * Touch devices without hover pointers remain on the smooth autonomous wave.
 */
function CursorAcousticWaveCanvas({
  reducedMotion,
  pointerTargetRef,
}: {
  reducedMotion: boolean;
  pointerTargetRef: RefObject<CursorWaveTarget>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    let width = 0;
    let height = 0;
    let rafId = 0;
    let phase = 0;
    let lastTime = performance.now();

    // Smooth damped physics state
    let curX = 0.5;
    let curY = 0.5;
    let curActive = 0;
    let curSpeed = 0;

    const samples = 220;

    const ribbons = [
      {
        freqA: 2.0,
        freqB: 3.7,
        speed: 0.62,
        phaseOffset: 0.0,
        baseAmp: 24,
        cursorAmpBoost: 42,
        lineWidth: 2.5,
        kind: 'foundation' as const,
      },
      {
        freqA: 3.3,
        freqB: 6.4,
        speed: 0.94,
        phaseOffset: 1.85,
        baseAmp: 17,
        cursorAmpBoost: 34,
        lineWidth: 1.5,
        kind: 'harmonic' as const,
      },
      {
        freqA: 4.4,
        freqB: 8.1,
        speed: 1.18,
        phaseOffset: 3.4,
        baseAmp: 13,
        cursorAmpBoost: 30,
        lineWidth: 2.0,
        kind: 'lead' as const,
      },
    ];

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const target = pointerTargetRef.current;
      const posEase = 1 - Math.exp(-6.5 * dt);
      const actEase = 1 - Math.exp(-4.5 * dt);
      const speedEase = 1 - Math.exp(-8.0 * dt);

      if (!reducedMotion) {
        phase += dt * 1.15;
        curX += (target.targetX - curX) * posEase;
        curY += (target.targetY - curY) * posEase;
        curActive += (target.targetActive - curActive) * actEase;
        curSpeed += (target.targetSpeed - curSpeed) * speedEase;
        target.targetSpeed *= Math.exp(-5.5 * dt);
      }

      ctx.clearRect(0, 0, width, height);
      if (width <= 0 || height <= 0) {
        if (!reducedMotion) {
          rafId = window.requestAnimationFrame(drawFrame);
        }
        return;
      }

      const midY = height * 0.52;
      const idleFocusX = 0.5 + Math.sin(phase * 0.28) * 0.24;
      const focusX = idleFocusX * (1 - curActive) + curX * curActive;
      const verticalDelta = (curY - 0.5) * curActive;
      const verticalEnergy = Math.abs(curY - 0.5) * 2 * curActive;
      const freqMod = 1 + curActive * ((1 - curY) * 0.52 + curSpeed * 0.32);

      // Subtle calibrated studio zero-axis reference & tick marks
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const tickCount = 24;
      ctx.beginPath();
      for (let t = 1; t < tickCount; t++) {
        const tx = (t / tickCount) * width;
        const tickHalf = t % 4 === 0 ? 5 : 2.5;
        ctx.moveTo(tx, midY - tickHalf);
        ctx.lineTo(tx, midY + tickHalf);
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.stroke();
      ctx.restore();

      const sigma = 0.23 - curActive * 0.055;
      const twoSigmaSq = 2 * sigma * sigma;
      const maxHeightScale = Math.min(1, height / 520);

      for (let r = 0; r < ribbons.length; r++) {
        const rib = ribbons[r];
        const pointsX = new Float32Array(samples);
        const pointsY = new Float32Array(samples);

        for (let i = 0; i < samples; i++) {
          const normX = i / (samples - 1);
          const x = normX * width;
          const edge = Math.pow(Math.sin(normX * Math.PI), 0.45);
          const dist = normX - focusX;
          const gaussian = Math.exp(-(dist * dist) / twoSigmaSq);

          // Primary + harmonic standing/traveling wave synthesis
          const carrierA = Math.sin(
            normX * Math.PI * rib.freqA * freqMod + phase * rib.speed + rib.phaseOffset,
          );
          const carrierB = Math.sin(
            normX * Math.PI * rib.freqB * freqMod - phase * rib.speed * 0.68 + rib.phaseOffset * 1.4,
          );
          const overtone = Math.sin(
            (normX - focusX) * Math.PI * (rib.freqB + 2.4) * freqMod + phase * 1.9,
          );

          const rawWave = carrierA * 0.62 + carrierB * 0.28 + overtone * 0.1 * (0.4 + curActive);

          const amp =
            (rib.baseAmp * (0.72 + gaussian * 0.65) +
              rib.cursorAmpBoost *
                curActive *
                gaussian *
                (0.55 + verticalEnergy * 0.65 + curSpeed * 0.7)) *
            maxHeightScale;

          const cursorBend = verticalDelta * 36 * gaussian * (r === 0 ? 0.7 : 1);
          const y = midY + (rawWave * amp + cursorBend) * edge;

          pointsX[i] = x;
          pointsY[i] = y;
        }

        // Soft translucent acoustic body under the foundation ribbon
        if (rib.kind === 'foundation') {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(pointsX[0], midY);
          for (let i = 0; i < samples; i++) {
            ctx.lineTo(pointsX[i], pointsY[i]);
          }
          ctx.lineTo(pointsX[samples - 1], midY);
          ctx.closePath();

          const fillGrad = ctx.createLinearGradient(0, midY - 90, 0, midY + 90);
          fillGrad.addColorStop(0, `rgba(59, 130, 246, ${(0.055 + curActive * 0.045).toFixed(3)})`);
          fillGrad.addColorStop(0.5, 'rgba(59, 130, 246, 0.01)');
          fillGrad.addColorStop(1, `rgba(16, 185, 129, ${(0.03 + curActive * 0.035).toFixed(3)})`);
          ctx.fillStyle = fillGrad;
          ctx.fill();
          ctx.restore();
        }

        // Stroke the acoustic ribbon
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pointsX[0], pointsY[0]);
        for (let i = 1; i < samples; i++) {
          ctx.lineTo(pointsX[i], pointsY[i]);
        }

        const peakStop = Math.max(0.12, Math.min(0.88, focusX));
        const strokeGrad = ctx.createLinearGradient(0, 0, width, 0);

        if (rib.kind === 'foundation') {
          const wingA = 0.14 + curActive * 0.05;
          const peakA = 0.34 + curActive * 0.14;
          strokeGrad.addColorStop(0, 'rgba(59, 130, 246, 0.04)');
          strokeGrad.addColorStop(Math.max(0.02, peakStop - 0.28), `rgba(59, 130, 246, ${wingA.toFixed(3)})`);
          strokeGrad.addColorStop(peakStop, `rgba(59, 130, 246, ${peakA.toFixed(3)})`);
          strokeGrad.addColorStop(Math.min(0.98, peakStop + 0.28), `rgba(59, 130, 246, ${wingA.toFixed(3)})`);
          strokeGrad.addColorStop(1, 'rgba(59, 130, 246, 0.04)');
        } else if (rib.kind === 'harmonic') {
          // Subtle Emerald (#10B981) harmonic accent emerging around the active focal crest
          const emeraldA = 0.36 + curActive * 0.3;
          strokeGrad.addColorStop(0, 'rgba(59, 130, 246, 0.06)');
          strokeGrad.addColorStop(Math.max(0.02, peakStop - 0.22), 'rgba(59, 130, 246, 0.24)');
          strokeGrad.addColorStop(peakStop, `rgba(16, 185, 129, ${emeraldA.toFixed(3)})`);
          strokeGrad.addColorStop(Math.min(0.98, peakStop + 0.22), 'rgba(59, 130, 246, 0.24)');
          strokeGrad.addColorStop(1, 'rgba(59, 130, 246, 0.06)');
        } else {
          // Primary crisp Studio Blue lead oscilloscope trace
          const leadPeakA = 0.62 + curActive * 0.28;
          strokeGrad.addColorStop(0, 'rgba(59, 130, 246, 0.08)');
          strokeGrad.addColorStop(Math.max(0.02, peakStop - 0.25), 'rgba(59, 130, 246, 0.36)');
          strokeGrad.addColorStop(peakStop, `rgba(96, 165, 250, ${leadPeakA.toFixed(3)})`);
          strokeGrad.addColorStop(Math.min(0.98, peakStop + 0.25), 'rgba(59, 130, 246, 0.36)');
          strokeGrad.addColorStop(1, 'rgba(59, 130, 246, 0.08)');
          ctx.shadowColor = 'rgba(59, 130, 246, 0.38)';
          ctx.shadowBlur = 10;
        }

        ctx.strokeStyle = strokeGrad;
        ctx.lineWidth = rib.lineWidth + curActive * 0.35;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reducedMotion) {
        drawFrame(performance.now());
      }
    };

    resize();
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    observer?.observe(canvas);
    window.addEventListener('resize', resize, {passive: true});

    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(drawFrame);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [pointerTargetRef, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full block"
    />
  );
}

export function CuePadPage({onNavigate}: CuePadPageProps) {
  const {t} = useI18n();
  const shouldReduceMotion = useReducedMotion() ?? false;

  const [activeSection, setActiveSection] = useState<CuePadSection>('features');
  const [activeScreenId, setActiveScreenId] = useState<CuePadScreenshotId>('darkGrid');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Signal arrival states from scroll-linked patch cables
  const [rack01Signal, setRack01Signal] = useState(false);
  const [monitorSignal, setMonitorSignal] = useState(false);

  // Ref-driven pointer state for silky zero-rerender cursor-reactive Hero wave
  const pointerTargetRef = useRef<CursorWaveTarget>({
    targetX: 0.5,
    targetY: 0.5,
    targetActive: 0,
    targetSpeed: 0,
  });
  const lastPointerPosRef = useRef<{x: number; y: number} | null>(null);

  const handleHeroPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (shouldReduceMotion || (event.pointerType !== 'mouse' && event.pointerType !== 'pen')) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));

    let delta = 0;
    if (lastPointerPosRef.current) {
      const dx = nx - lastPointerPosRef.current.x;
      const dy = ny - lastPointerPosRef.current.y;
      delta = Math.min(1, Math.hypot(dx, dy) * 14);
    }
    lastPointerPosRef.current = {x: nx, y: ny};

    pointerTargetRef.current.targetX = nx;
    pointerTargetRef.current.targetY = ny;
    pointerTargetRef.current.targetActive = 1;
    pointerTargetRef.current.targetSpeed = Math.max(pointerTargetRef.current.targetSpeed, delta);
  };

  const handleHeroPointerLeave = () => {
    lastPointerPosRef.current = null;
    pointerTargetRef.current.targetActive = 0;
    pointerTargetRef.current.targetX = 0.5;
    pointerTargetRef.current.targetY = 0.5;
  };

  // Lightbox keyboard controls (Escape / Left / Right)
  useEffect(() => {
    if (lightboxIndex === null) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLightboxIndex(null);
      } else if (event.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + t.cuepadPage.demo.screenshots.length) %
              t.cuepadPage.demo.screenshots.length,
        );
      } else if (event.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % t.cuepadPage.demo.screenshots.length,
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, t.cuepadPage.demo.screenshots.length]);

  // Scroll-spy for navbar section anchors
  useEffect(() => {
    let frameId = 0;

    const updateSection = () => {
      const triggerOffset = 180;
      const demoEl = document.getElementById('demo');
      const editorEl = document.getElementById('editor');

      if (demoEl && demoEl.getBoundingClientRect().top <= triggerOffset) {
        setActiveSection('demo');
      } else if (editorEl && editorEl.getBoundingClientRect().top <= triggerOffset) {
        setActiveSection('editor');
      } else {
        setActiveSection('features');
      }
    };

    const handleScroll = () => {
      if (frameId) return;
      frameId = window.requestAnimationFrame(() => {
        frameId = 0;
        updateSection();
      });
    };

    updateSection();
    window.addEventListener('scroll', handleScroll, {passive: true});
    return () => {
      if (frameId) window.cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const handlePortfolioBack = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    onNavigate('home');
  };

  const scrollToSection = (event: React.MouseEvent<HTMLAnchorElement>, id: CuePadSection) => {
    event.preventDefault();
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({behavior: shouldReduceMotion ? 'auto' : 'smooth', block: 'start'});
    }
  };

  const screenshots = t.cuepadPage.demo.screenshots;
  const activeScreenIndex = Math.max(
    0,
    screenshots.findIndex((item) => item.id === activeScreenId),
  );
  const activeScreen = screenshots[activeScreenIndex] ?? screenshots[0];
  const lightboxScreen = lightboxIndex !== null ? screenshots[lightboxIndex] ?? null : null;

  return (
    <div className="relative min-h-screen bg-[#0B0D10] text-[#F8FAFC] selection:bg-[#3B82F6] selection:text-[#F8FAFC]">
      {/* 1. Minimal Sticky Frosted Navbar — Constrained to 1000px */}
      <header className="sticky top-0 z-40 h-16 cuepad-glass border-x-0 border-t-0">
        <div className="max-w-[1000px] mx-auto px-5 sm:px-8 h-full flex items-center justify-between gap-4 sm:gap-8">
          {/* Left: CuePad icon + wordmark, subtle "← Portfolio" back link */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0 shrink-0">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({top: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth'});
              }}
              className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B82F6]"
            >
              <CuePadLogo className="w-6 h-6" title={t.cuepadPage.appName} />
              <span className="font-display text-sm sm:text-[15px] font-semibold tracking-tight text-[#F8FAFC]">
                {t.cuepadPage.appName}
              </span>
            </a>

            <span className="text-white/15 select-none hidden sm:inline" aria-hidden="true">
              /
            </span>

            <a
              href="./index.html"
              onClick={handlePortfolioBack}
              className="text-xs font-medium text-[#8A94A6] hover:text-[#F8FAFC] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B82F6]"
            >
              {t.cuepadPage.backToPortfolio}
            </a>
          </div>

          {/* Center: 3 clean monospace links */}
          <nav
            aria-label="CuePad sections"
            className="hidden md:flex items-center gap-5 lg:gap-7 font-mono text-[11px] tracking-wider"
          >
            <a
              href="#features"
              onClick={(e) => scrollToSection(e, 'features')}
              className={`transition-colors duration-150 whitespace-nowrap shrink-0 ${
                activeSection === 'features'
                  ? 'text-[#F8FAFC]'
                  : 'text-[#8A94A6] hover:text-[#F8FAFC]'
              }`}
            >
              {t.cuepadPage.navLinks.features}
            </a>
            <a
              href="#editor"
              onClick={(e) => scrollToSection(e, 'editor')}
              className={`transition-colors duration-150 whitespace-nowrap shrink-0 ${
                activeSection === 'editor'
                  ? 'text-[#F8FAFC]'
                  : 'text-[#8A94A6] hover:text-[#F8FAFC]'
              }`}
            >
              {t.cuepadPage.navLinks.editor}
            </a>
            <a
              href="#demo"
              onClick={(e) => scrollToSection(e, 'demo')}
              className={`transition-colors duration-150 whitespace-nowrap shrink-0 ${
                activeSection === 'demo'
                  ? 'text-[#F8FAFC]'
                  : 'text-[#8A94A6] hover:text-[#F8FAFC]'
              }`}
            >
              {t.cuepadPage.navLinks.demo}
            </a>
          </nav>

          {/* Right: Language switcher + Flat Studio Blue Download button */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
            <LanguageSwitcher tone="blue" />
            <a
              href={EXTERNAL_LINKS.cuepadReleases}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t.cuepadPage.downloadShortCta}
              className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 min-h-[36px] text-xs font-semibold text-[#F8FAFC] bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t.cuepadPage.downloadShortCta}</span>
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="relative overflow-x-clip">
        {/* 2. BOLD FULL-WIDTH CENTERED HERO WITH CURSOR-REACTIVE ACOUSTIC WAVE CANVAS */}
        <section
          onPointerMove={handleHeroPointerMove}
          onPointerLeave={handleHeroPointerLeave}
          className="relative min-h-[540px] sm:min-h-[620px] lg:min-h-[calc(100vh-8.25rem)] flex flex-col justify-between overflow-hidden"
        >
          {/* Edge-to-Edge 3-Ribbon Cursor-Reactive Acoustic Wave Canvas */}
          <CursorAcousticWaveCanvas
            reducedMotion={shouldReduceMotion}
            pointerTargetRef={pointerTargetRef}
          />

          {/* Subtle Radial Contrast Scrim Behind Centered Copy */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_62%_56%_at_50%_50%,rgba(11,13,16,0.78)_0%,rgba(11,13,16,0.34)_60%,transparent_100%)]"
          />

          {/* Vertically & Horizontally Centered Hero Copy & CTAs */}
          <div className="relative z-10 flex-1 flex items-center justify-center w-full py-20 sm:py-24 px-5 sm:px-8">
            <div className="max-w-[760px] mx-auto text-center space-y-6">
              <p className="font-mono text-[11px] sm:text-xs tracking-[0.16em] text-[#3B82F6]">
                {t.cuepadPage.statusLine}
              </p>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-bold tracking-tight text-[#F8FAFC] leading-[1.06] text-balance">
                {t.cuepadPage.headline}
              </h1>

              <p className="text-base sm:text-[17px] text-[#8A94A6] leading-relaxed max-w-[580px] mx-auto">
                {t.cuepadPage.description}
              </p>

              <div className="pt-2 space-y-4">
                <div className="flex flex-wrap items-center justify-center gap-3.5">
                  <a
                    href={EXTERNAL_LINKS.cuepadReleases}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cuepad-keycap inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] text-sm font-semibold text-[#F8FAFC] bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>{t.cuepadPage.downloadDesktopCta}</span>
                  </a>

                  <a
                    href={EXTERNAL_LINKS.cuepadRepo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cuepad-keycap inline-flex items-center justify-center gap-1.5 px-5 py-3 min-h-[44px] text-sm font-medium text-[#F8FAFC] bg-[#13161D]/90 hover:bg-[#191E28] border border-white/[0.1] rounded-lg whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
                  >
                    <span>{t.cuepadPage.githubCta}</span>
                    <ArrowUpRight className="w-4 h-4 text-[#8A94A6]" aria-hidden="true" />
                  </a>
                </div>

                <p className="font-mono text-xs text-[#8A94A6] tracking-wider">
                  {t.cuepadPage.osMeta}
                </p>
              </div>
            </div>
          </div>

          {/* Bottom-Center TRS Output Jack Feeding Cleanly Into Ticker & PATCH 01 */}
          <HeroSignalOutJack />
        </section>

        {/* 3. FULL-WIDTH KINETIC STUDIO TICKER */}
        <StudioTelemetryTicker />

        {/* Patch Cable 01: Hero Bottom-Center → RACK 01 */}
        <SignalPatchCable
          from="center"
          to="right"
          label="PATCH 01 · HERO OUT → TRIGGER MATRIX"
          accent="blue"
          onSignalArrive={setRack01Signal}
        />

        {/* 4. AUTO-ANIMATING LIVE STUDIO RACK MODULES + INTERNAL PATCH CABLES */}
        <StudioRackModules rack01Signal={rack01Signal} />

        {/* Patch Cable 04: RACK 03 → 03 DEMO Studio Monitor */}
        <SignalPatchCable
          from="right"
          to="center"
          label="PATCH 04 · MASTER OUT → STUDIO MONITOR"
          accent="emerald"
          onSignalArrive={setMonitorSignal}
        />

        {/* 5. POLISHED 03 DEMO SECTION — Studio Monitor Bezel */}
        <section id="demo" className="scroll-mt-20 pt-6 pb-20 sm:pt-10 sm:pb-24">
          <div className="max-w-[1000px] mx-auto px-5 sm:px-8 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-3 max-w-xl">
                <p className="font-mono text-[11px] tracking-[0.12em] text-[#3B82F6]">
                  {t.cuepadPage.capabilities.demoIndex}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
                  {t.cuepadPage.demo.heading}
                </h2>
                <p className="text-sm sm:text-[15px] text-[#8A94A6] leading-relaxed">
                  {t.cuepadPage.demo.lead}
                </p>
              </div>

              {/* 4-Tab Desktop App Showcase Switcher */}
              <div
                role="tablist"
                aria-label="CuePad screenshots"
                className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg cuepad-chassis self-start"
              >
                {screenshots.map((screen) => {
                  const isActive = screen.id === activeScreen.id;
                  return (
                    <button
                      key={screen.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveScreenId(screen.id)}
                      className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6] ${
                        isActive
                          ? 'bg-[#3B82F6] text-[#F8FAFC]'
                          : 'text-[#8A94A6] hover:text-[#F8FAFC]'
                      }`}
                    >
                      {screen.tabLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sleek Studio Monitor Bezel — Fullscreen button cleanly OUTSIDE the screenshot */}
            <div
              className={`cuepad-chassis rounded-xl p-2.5 sm:p-3 space-y-2.5 transition-[border-color] duration-300 ${
                monitorSignal ? 'border-[#10B981]/30' : ''
              }`}
            >
              {/* Top Monitor Bezel Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-2 py-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CornerScrew />
                  <span
                    aria-hidden="true"
                    className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${
                      monitorSignal
                        ? 'bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.9)]'
                        : 'bg-[#3B82F6]'
                    }`}
                  />
                  <span className="font-mono text-[10px] sm:text-[11px] tracking-[0.08em] text-[#8A94A6] truncate">
                    {t.cuepadPage.demo.monitorLabel}
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-[11px] text-[#8A94A6] tabular-nums">
                    {String(activeScreenIndex + 1).padStart(2, '0')} /{' '}
                    {String(screenshots.length).padStart(2, '0')}
                  </span>

                  <button
                    type="button"
                    onClick={() => setLightboxIndex(activeScreenIndex)}
                    aria-label={`${t.cuepadPage.demo.expandLabel}: ${activeScreen.title}`}
                    className="cuepad-keycap inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[30px] rounded-md bg-[#0B0D10] border border-white/[0.1] hover:border-[#3B82F6]/60 font-mono text-[11px] text-[#E2E8F0] hover:text-[#F8FAFC] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
                  >
                    <Maximize2 className="w-3 h-3 text-[#3B82F6]" aria-hidden="true" />
                    <span>{t.cuepadPage.demo.fullscreenCta}</span>
                  </button>
                </div>
              </div>

              {/* Unobstructed Recessed Monitor Viewport */}
              <div className="rounded-lg overflow-hidden border border-white/[0.06] bg-[#0B0D10]">
                <button
                  type="button"
                  onClick={() => setLightboxIndex(activeScreenIndex)}
                  aria-label={`${t.cuepadPage.demo.expandLabel}: ${activeScreen.title}`}
                  className="group block w-full text-left cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
                >
                  <MediaFrame
                    src={SCREENSHOT_SRC[activeScreen.id]}
                    alt={activeScreen.title}
                    fallbackTitle={activeScreen.title}
                    className="aspect-[16/9.55] border-0 rounded-none bg-[#0B0D10]"
                    imgClassName="object-cover object-top transition-transform duration-300 group-hover:scale-[1.006]"
                  />
                </button>
              </div>

              {/* Bottom Monitor Bezel Caption Strip */}
              <div className="px-2 py-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-semibold text-[#F8FAFC]">{activeScreen.title}</p>
                  <p className="text-xs text-[#8A94A6] leading-relaxed">{activeScreen.caption}</p>
                </div>
                <div className="hidden sm:flex items-center gap-2 shrink-0" aria-hidden="true">
                  <span
                    className={`w-1.5 h-1.5 rounded-full transition-colors duration-300 ${
                      monitorSignal ? 'bg-[#10B981]' : 'bg-[#3B82F6]'
                    }`}
                  />
                  <CornerScrew />
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Screenshot Fullscreen Lightbox */}
      <AnimatePresence>
        {lightboxScreen && lightboxIndex !== null && (
          <motion.div
            initial={shouldReduceMotion ? false : {opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.16, ease: INDUSTRIAL_EASE}}
            className="fixed inset-0 z-50 bg-[#0B0D10]/95 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
            onClick={() => setLightboxIndex(null)}
            role="dialog"
            aria-modal="true"
            aria-label={lightboxScreen.title}
          >
            <div
              className="relative w-full max-w-5xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F8FAFC] truncate">
                    {lightboxScreen.title}
                  </p>
                  <p className="text-xs text-[#8A94A6] truncate">{lightboxScreen.caption}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex(
                        (lightboxIndex - 1 + screenshots.length) % screenshots.length,
                      )
                    }
                    aria-label={t.cuepadPage.demo.prevLabel}
                    className="cuepad-keycap inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#13161D] border border-white/[0.08] text-[#F8FAFC] hover:border-white/20 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIndex((lightboxIndex + 1) % screenshots.length)}
                    aria-label={t.cuepadPage.demo.nextLabel}
                    className="cuepad-keycap inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#13161D] border border-white/[0.08] text-[#F8FAFC] hover:border-white/20 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(null)}
                    aria-label={t.cuepadPage.demo.closeLabel}
                    className="cuepad-keycap inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#13161D] border border-white/[0.08] text-[#F8FAFC] hover:border-white/20 cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="rounded-xl overflow-hidden bg-[#13161D] border border-white/[0.08]">
                <img
                  src={SCREENSHOT_SRC[lightboxScreen.id]}
                  alt={lightboxScreen.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto max-h-[80vh] object-contain block"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
