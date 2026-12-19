import { BookOpen, Brain, Compass } from 'lucide-react';
import type { DisciplineColor } from '../types';

export function getLevelTier(level: number): string {
  if (level >= 10) return 'Nível Mestre';
  if (level >= 6) return 'Nível Platina';
  if (level >= 3) return 'Nível Ouro';
  if (level === 2) return 'Nível Prata';
  return 'Nível Bronze';
}

export function MenteMasterLogo({ className = 'h-12 w-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mmLogoGold" x1="0" y1="0" x2="120" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff0b3" />
          <stop offset="45%" stopColor="#f5c451" />
          <stop offset="100%" stopColor="#c4871a" />
        </linearGradient>
      </defs>
      {/* Brain left & right lobes stylized */}
      <path
        d="M57 18c-5-6-15-6-19 1-6 0-12 5-12 12-5 4-6 12-2 17-3 5-2 12 3 16 2 6 8 10 15 10 5 2 11 1 15-3V18Z"
        stroke="url(#mmLogoGold)"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M63 18c5-6 15-6 19 1 6 0 12 5 12 12 5 4 6 12 2 17 3 5 2 12-3 16-2 6-8 10-15 10-5 2-11 1-15-3V18Z"
        stroke="url(#mmLogoGold)"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Internal neural convolutions */}
      <path
        d="M42 29c4 3 4 9 0 12m-8 4c5-2 11 0 13 5m-8 12c4-3 9-3 12 1M78 29c-4 3-4 9 0 12m8 4c-5-2-11 0-13 5m8 12c-4-3-9-3-12 1"
        stroke="url(#mmLogoGold)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Open Book base */}
      <path
        d="M60 89C47 81 30 80 14 85v11c16-5 33-4 46 4 13-8 30-9 46-4V85c-16-5-33-4-46 4Z"
        fill="url(#mmLogoGold)"
        fillOpacity="0.18"
        stroke="url(#mmLogoGold)"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      <path
        d="M19 90c14-3 28-2 41 5 13-7 27-8 41-5M11 101c16-6 33-5 49 3 16-8 33-9 49-3"
        stroke="url(#mmLogoGold)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CrownBadge({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 52"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mmCrownGrad" x1="10" y1="6" x2="54" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff4be" />
          <stop offset="40%" stopColor="#f5c451" />
          <stop offset="100%" stopColor="#bd7f14" />
        </linearGradient>
        <filter id="mmCrownGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g filter="url(#mmCrownGlow)">
        <path
          d="M10 38L6 16l15 11L32 9l11 18 15-11-4 22H10Z"
          fill="url(#mmCrownGrad)"
          stroke="#ffe9a1"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <rect x="10" y="40" width="44" height="6" rx="3" fill="url(#mmCrownGrad)" />
        <circle cx="6" cy="14" r="3" fill="#fff0b3" />
        <circle cx="32" cy="7" r="3.5" fill="#fff4be" />
        <circle cx="58" cy="14" r="3" fill="#fff0b3" />
        <circle cx="32" cy="30" r="2.6" fill="#fef3c7" fillOpacity="0.9" />
      </g>
    </svg>
  );
}

export function GlowingBrainIllustration({ className = 'h-40 w-44' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="brainHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f5c451" stopOpacity="0.48" />
          <stop offset="55%" stopColor="#a855f7" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="brainStroke" x1="25" y1="20" x2="150" y2="145" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffec9f" />
          <stop offset="50%" stopColor="#f5a623" />
          <stop offset="100%" stopColor="#c084fc" />
        </linearGradient>
      </defs>
      <circle cx="96" cy="78" r="72" fill="url(#brainHalo)" />
      {/* Outer Brain Contour */}
      <path
        d="M52 96c-12-2-20-12-18-24-5-8-2-20 7-26 3-11 14-18 26-16 8-10 23-12 34-6 12-5 26 0 32 11 12 2 21 13 19 25 7 9 6 23-3 31-3 10-12 16-22 16-5 6-14 9-22 6-5 5-13 6-19 2-7 1-14-3-16-9-8 1-15-4-18-10Z"
        fill="#3b1d68"
        fillOpacity="0.45"
        stroke="url(#brainStroke)"
        strokeWidth="2.8"
      />
      {/* Brain stem */}
      <path
        d="M110 112c3 12 5 24 10 34M96 115c2 11 3 22 7 31"
        stroke="url(#brainStroke)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Glowing neural folds */}
      <path
        d="M50 62c12-4 22 2 26 12m-32 14c10-2 18 4 21 12m18-48c-2 12 4 22 14 26m6-28c14 0 24 9 25 22m-36 16c12-6 26-2 32 10m-48 8c12-4 22 1 28 8m20-34c8 4 12 12 11 20"
        stroke="#ffe899"
        strokeWidth="1.9"
        strokeLinecap="round"
        opacity="0.92"
      />
      {/* Neural spark nodes */}
      <circle cx="50" cy="62" r="2.8" fill="#fff3c4" />
      <circle cx="76" cy="74" r="3.2" fill="#e9d5ff" />
      <circle cx="97" cy="48" r="2.8" fill="#fde047" />
      <circle cx="122" cy="70" r="3.4" fill="#c084fc" />
      <circle cx="105" cy="96" r="2.8" fill="#ffe899" />
      <circle cx="65" cy="88" r="2.4" fill="#a855f7" />
    </svg>
  );
}

export function CourseVisualArtwork({
  color,
  title,
}: {
  color: DisciplineColor;
  title: string;
}) {
  const lower = title.toLowerCase();
  if (lower.includes('filosof') || lower.includes('psicolog') || color === 'sky') {
    return (
      <span
        className="font-serif text-[52px] leading-none font-normal text-sky-200 drop-shadow-[0_0_16px_rgba(56,189,248,0.65)] select-none"
        aria-hidden="true"
      >
        Ψ
      </span>
    );
  }
  if (lower.includes('teolog') || lower.includes('direit') || color === 'cyan' || color === 'gold') {
    return (
      <BookOpen
        className="h-14 w-14 text-amber-200 drop-shadow-[0_4px_14px_rgba(245,196,81,0.5)]"
        strokeWidth={1.6}
      />
    );
  }
  if (lower.includes('psican') || lower.includes('neuro') || color === 'violet') {
    return (
      <Brain
        className="h-14 w-14 text-fuchsia-200 drop-shadow-[0_4px_16px_rgba(192,132,252,0.7)]"
        strokeWidth={1.6}
      />
    );
  }
  return <Compass className="h-14 w-14 text-amber-200" strokeWidth={1.6} />;
}
