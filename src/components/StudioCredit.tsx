import { useState } from 'react';
import { withBase } from '../utils/assets';

const FAIKNEXUS_LOGO_SRC = withBase(
  'assets/aistudio/FAIKNEXUS_Neon_Orbit_Emblem__1__9cf31207.png',
);

interface StudioCreditProps {
  compact?: boolean;
}

export function StudioCredit({ compact = false }: StudioCreditProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <footer
      aria-label="Creator and studio credit"
      className={
        compact
          ? 'mt-4 border-t border-white/10 pt-3 flex items-center justify-center gap-2.5 text-left'
          : 'mt-4 border-t border-white/10 pt-3.5 flex items-center justify-center gap-3 text-left'
      }
    >
      {!logoFailed ? (
        <div
          className={`shrink-0 flex items-center justify-center rounded-xl bg-[#050816]/90 border border-white/12 ${
            compact ? 'h-9 w-9 p-1' : 'h-12 w-12 p-1'
          }`}
        >
          <img
            src={FAIKNEXUS_LOGO_SRC}
            alt="FAIKNEXUS logo"
            referrerPolicy="no-referrer"
            onError={() => setLogoFailed(true)}
            className="h-full w-full object-contain"
          />
        </div>
      ) : (
        <div
          aria-hidden="true"
          className={`shrink-0 flex items-center justify-center rounded-xl bg-[#050816]/90 border border-white/12 font-display font-extrabold text-[#ffcf4a] ${
            compact ? 'h-9 w-9 text-xs' : 'h-12 w-12 text-sm'
          }`}
        >
          FN
        </div>
      )}

      <div className="min-w-0 leading-snug">
        <div
          className={`font-semibold text-[#f4efc9] truncate ${
            compact ? 'text-xs' : 'text-[13px]'
          }`}
        >
          Created by <span className="text-[#ffcf4a]">Pikachu</span>
        </div>
        <div
          className={`text-[#9fb0e0] truncate ${
            compact ? 'text-[11px]' : 'text-xs'
          }`}
        >
          Member of <span className="font-semibold text-[#c5d0f5]">FAIKNEXUS</span>
        </div>
      </div>
    </footer>
  );
}
