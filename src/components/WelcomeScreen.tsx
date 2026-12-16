import { motion } from 'motion/react';
import { Music, Play, Sparkles, Users, Volume2, VolumeX } from 'lucide-react';
import { Character, DifficultyMode } from '../types/game';
import { CharacterAvatar } from './CharacterAvatar';
import { PWAInstallButton } from './PWAInstallButton';
import { StudioCredit } from './StudioCredit';

interface WelcomeScreenProps {
  selectedCharacter: Character | null;
  bestScore: number;
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  difficulty: DifficultyMode;
  onDifficultyChange: (mode: DifficultyMode) => void;
  onPlayNow: () => void;
  onOpenCharacters: () => void;
  onToggleMute: () => void;
  onMusicVolumeChange: (volume: number) => void;
  onSfxVolumeChange: (volume: number) => void;
}

const DIFFICULTIES: { id: DifficultyMode; label: string; hint: string }[] = [
  { id: 'easy', label: 'Easy', hint: 'Large gaps, relaxed flight' },
  { id: 'normal', label: 'Normal', hint: 'Balanced pace and gaps' },
  { id: 'hard', label: 'Hard', hint: 'Faster speed, tighter gaps' },
];

export function WelcomeScreen({
  selectedCharacter,
  bestScore,
  muted,
  musicVolume,
  sfxVolume,
  difficulty,
  onDifficultyChange,
  onPlayNow,
  onOpenCharacters,
  onToggleMute,
  onMusicVolumeChange,
  onSfxVolumeChange,
}: WelcomeScreenProps) {
  const activeHint = DIFFICULTIES.find((d) => d.id === difficulty)?.hint ?? '';

  return (
    <div className="relative z-10 flex h-full w-full items-center justify-center p-4 sm:p-6">
      <motion.section
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md max-h-[94dvh] overflow-y-auto rounded-3xl border border-white/15 bg-[#0a1029]/78 backdrop-blur-md p-4 sm:p-6 text-[#f4efc9] shadow-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-medium text-[#c5d0f5] tabular-nums">
            Best Score: <span className="font-bold text-[#ffcf4a]">{bestScore}</span>
          </div>
          <div className="flex items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
              aria-pressed={!muted}
              className="min-h-[44px] px-3.5 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-[#f4efc9] whitespace-nowrap shrink-0 transition-colors hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer"
            >
              {muted ? (
                <>
                  <VolumeX className="w-4 h-4 text-[#c5d0f5]" aria-hidden="true" />
                  <span>Sound Off</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 text-[#e7ff7a]" aria-hidden="true" />
                  <span>Sound On</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-3 text-center">
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#f4efc9] text-balance">
            JUGNU UDAAN
          </h1>
          <p className="mt-1 text-sm text-[#c5d0f5]">
            Fly with your squad through the glowing night bamboo forest.
          </p>
        </div>

        {selectedCharacter ? (
          <div className="mt-3 flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 p-2.5 sm:p-3">
            <div className="flex items-center gap-3 min-w-0">
              <CharacterAvatar
                photoUrl={selectedCharacter.photoUrl}
                name={selectedCharacter.name}
                sizeClass="w-12 h-12"
                glow
              />
              <div className="min-w-0">
                <div className="text-xs text-[#c5d0f5]">Selected Flyer</div>
                <div className="truncate font-display text-lg font-bold text-[#f4efc9]">
                  {selectedCharacter.name}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenCharacters}
              className="min-h-[44px] px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 text-xs font-semibold text-[#f4efc9] whitespace-nowrap shrink-0 transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Switch</span>
            </button>
          </div>
        ) : (
          <div className="mt-3 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-3 text-center text-sm text-[#f4efc9]">
            Add a photo character to start flying.
          </div>
        )}

        <div className="mt-3 rounded-2xl border border-white/10 bg-white/4 p-2.5 sm:p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-[#c5d0f5]">Difficulty</span>
            <span className="text-[11px] text-[#9fb0e0]">{activeHint}</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Game difficulty">
            {DIFFICULTIES.map((opt) => {
              const active = difficulty === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onDifficultyChange(opt.id)}
                  className={`min-h-[40px] rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#e7ff7a] text-[#091026] shadow-sm'
                      : 'bg-white/6 text-[#f4efc9] hover:bg-white/12'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={selectedCharacter ? onPlayNow : onOpenCharacters}
            className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#d6ff4d] to-[#ffcf4a] px-6 py-2.5 text-base font-bold text-[#091026] shadow-[0_8px_24px_rgba(214,255,77,0.28)] transition-transform duration-150 hover:scale-[1.01] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-current" aria-hidden="true" />
            <span>{selectedCharacter ? 'Play Now' : 'Choose Character'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCharacters}
            className="min-h-[42px] w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/6 px-5 py-2 text-sm font-semibold text-[#f4efc9] transition-colors hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer whitespace-nowrap"
          >
            <Users className="w-4 h-4" aria-hidden="true" />
            <span>Choose Character</span>
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-white/4 p-2.5 sm:p-3">
          <label className="flex flex-col gap-1.5 text-xs text-[#c5d0f5]">
            <span className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Music className="w-3.5 h-3.5 text-[#ffcf4a]" aria-hidden="true" />
                Music
              </span>
              <span className="tabular-nums text-[11px] text-[#f4efc9]">
                {muted ? 'Off' : `${Math.round(musicVolume * 100)}%`}
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(musicVolume * 100)}
              onChange={(e) => onMusicVolumeChange(Number(e.target.value) / 100)}
              aria-label="Background music volume"
              className="w-full accent-[#ffcf4a] cursor-pointer"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs text-[#c5d0f5]">
            <span className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Sparkles className="w-3.5 h-3.5 text-[#e7ff7a]" aria-hidden="true" />
                SFX
              </span>
              <span className="tabular-nums text-[11px] text-[#f4efc9]">
                {muted ? 'Off' : `${Math.round(sfxVolume * 100)}%`}
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(sfxVolume * 100)}
              onChange={(e) => onSfxVolumeChange(Number(e.target.value) / 100)}
              aria-label="Sound effects volume"
              className="w-full accent-[#e7ff7a] cursor-pointer"
            />
          </label>
        </div>

        <p className="mt-2.5 text-center text-xs text-[#9fb0e0]">
          Desktop: Space / Arrow Up / Arrow Down · Mobile: Tap to Fly
        </p>

        <StudioCredit />
      </motion.section>
    </div>
  );
}
