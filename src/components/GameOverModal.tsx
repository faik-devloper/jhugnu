import { motion } from 'motion/react';
import { Home, RotateCcw, Users } from 'lucide-react';
import { Character, DifficultyMode } from '../types/game';
import { CharacterAvatar } from './CharacterAvatar';
import { StudioCredit } from './StudioCredit';

interface GameOverModalProps {
  score: number;
  best: number;
  isNewBest: boolean;
  difficulty: DifficultyMode;
  character: Character | null;
  onDifficultyChange: (mode: DifficultyMode) => void;
  onPlayAgain: () => void;
  onChangeCharacter: () => void;
  onHome: () => void;
}

const DIFFICULTIES: { id: DifficultyMode; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'normal', label: 'Normal' },
  { id: 'hard', label: 'Hard' },
];

export function GameOverModal({
  score,
  best,
  isNewBest,
  difficulty,
  character,
  onDifficultyChange,
  onPlayAgain,
  onChangeCharacter,
  onHome,
}: GameOverModalProps) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#040612]/65 backdrop-blur-xs p-4">
      <motion.section
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#0a1029]/92 p-6 text-center text-[#f4efc9] shadow-2xl"
      >
        <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#ffcf4a]">
          Game Over
        </h2>

        {isNewBest && (
          <p className="mt-1 text-sm font-semibold text-[#e7ff7a]">New Best Score!</p>
        )}

        {character && (
          <div className="mt-3.5 flex flex-col items-center gap-1.5">
            <CharacterAvatar
              photoUrl={character.photoUrl}
              name={character.name}
              sizeClass="w-16 h-16"
              glow
            />
            <span className="font-display text-base font-bold text-[#f4efc9]">
              {character.name}
            </span>
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5">
          <div>
            <div className="text-xs text-[#c5d0f5]">Final Score</div>
            <div className="mt-0.5 font-display text-3xl font-extrabold tabular-nums text-[#f4efc9]">
              {score}
            </div>
          </div>
          <div className="border-l border-white/10">
            <div className="text-xs text-[#c5d0f5]">Best Score</div>
            <div className="mt-0.5 font-display text-3xl font-extrabold tabular-nums text-[#ffcf4a]">
              {best}
            </div>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-white/4 p-1.5">
          {DIFFICULTIES.map((opt) => {
            const active = difficulty === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onDifficultyChange(opt.id)}
                className={`min-h-[38px] rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#e7ff7a] text-[#091026]'
                    : 'text-[#c5d0f5] hover:bg-white/10 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#d6ff4d] to-[#ffcf4a] px-5 py-2.5 text-base font-bold text-[#091026] shadow-[0_6px_18px_rgba(214,255,77,0.25)] transition-transform hover:scale-[1.01] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Play Again</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onChangeCharacter}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 text-xs sm:text-sm font-semibold text-[#f4efc9] transition-colors hover:bg-white/14 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer whitespace-nowrap"
            >
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Change Character</span>
            </button>

            <button
              type="button"
              onClick={onHome}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 text-xs sm:text-sm font-semibold text-[#f4efc9] transition-colors hover:bg-white/14 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer whitespace-nowrap"
            >
              <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Home</span>
            </button>
          </div>
        </div>

        <StudioCredit compact />
      </motion.section>
    </div>
  );
}
