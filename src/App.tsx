import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Home, Music, Pause, Play, RotateCcw, Sparkles, Users, Volume2, VolumeX } from 'lucide-react';
import { CharacterAvatar } from './components/CharacterAvatar';
import { CharacterSelectScreen } from './components/CharacterSelectScreen';
import { GameOverModal } from './components/GameOverModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { WelcomeScreen } from './components/WelcomeScreen';
import { JugnuGameEngine } from './game/engine';
import { SoundEngine } from './game/sound';
import { Character, DifficultyMode, GameSnapshot, ScreenMode } from './types/game';
import {
  deriveCharacterName,
  getStoredSelectedCharacterId,
  loadCharacters,
  optimizeUploadedImage,
  saveCharacters,
  setStoredSelectedCharacterId,
  STARTER_CHARACTERS,
} from './utils/characters';

const BEST_SCORE_KEY = 'jugnu_udaan_best_score';
const MUTED_KEY = 'jugnu_udaan_muted';
const MUSIC_VOLUME_KEY = 'jugnu_udaan_music_volume';
const SFX_VOLUME_KEY = 'jugnu_udaan_sfx_volume';
const DIFFICULTY_KEY = 'jugnu_udaan_difficulty';

const DIFFICULTY_LABELS: Record<DifficultyMode, string> = {
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
};

function readStoredBest(): number {
  try {
    const raw = localStorage.getItem(BEST_SCORE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function readStoredMuted(): boolean {
  try {
    return localStorage.getItem(MUTED_KEY) === 'true';
  } catch {
    return false;
  }
}

function readStoredVolume(key: string, fallback: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = Number.parseFloat(raw);
    return Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : fallback;
  } catch {
    return fallback;
  }
}

function readStoredDifficulty(): DifficultyMode {
  try {
    const raw = localStorage.getItem(DIFFICULTY_KEY);
    if (raw === 'easy' || raw === 'normal' || raw === 'hard') {
      return raw;
    }
    return 'easy';
  } catch {
    return 'easy';
  }
}

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<JugnuGameEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  const [screen, setScreen] = useState<ScreenMode>('welcome');
  const screenRef = useRef<ScreenMode>('welcome');
  screenRef.current = screen;

  const [characters, setCharacters] = useState<Character[]>(STARTER_CHARACTERS);
  const [selectedCharId, setSelectedCharId] = useState<string | null>(() => {
    return getStoredSelectedCharacterId() || STARTER_CHARACTERS[0].id;
  });
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [muted, setMuted] = useState<boolean>(() => readStoredMuted());
  const [musicVolume, setMusicVolume] = useState<number>(() =>
    readStoredVolume(MUSIC_VOLUME_KEY, 0.55),
  );
  const [sfxVolume, setSfxVolume] = useState<number>(() =>
    readStoredVolume(SFX_VOLUME_KEY, 0.85),
  );
  const [difficulty, setDifficulty] = useState<DifficultyMode>(() => readStoredDifficulty());

  const [snapshot, setSnapshot] = useState<GameSnapshot>(() => ({
    state: 'ambient',
    score: 0,
    best: readStoredBest(),
    isNewBest: false,
    difficulty: readStoredDifficulty(),
    difficultyLevel: 1,
  }));

  const selectedCharacter = useMemo(() => {
    if (characters.length === 0) return null;
    return characters.find((c) => c.id === selectedCharId) ?? characters[0];
  }, [characters, selectedCharId]);

  useEffect(() => {
    let active = true;
    void loadCharacters().then((loaded) => {
      if (!active) return;
      setCharacters(loaded);
      const storedId = getStoredSelectedCharacterId();
      if (loaded.length > 0) {
        const match = loaded.find((c) => c.id === storedId) ?? loaded[0];
        setSelectedCharId(match.id);
        setStoredSelectedCharacterId(match.id);
      } else {
        setSelectedCharId(null);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      const sound = soundRef.current;
      if (sound) {
        sound.setMuted(next);
        if (!next) {
          sound.playClick();
        }
      }
      try {
        localStorage.setItem(MUTED_KEY, String(next));
      } catch {
        // Ignore storage write failures
      }
      return next;
    });
  }, []);

  const handleMusicVolumeChange = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setMusicVolume(clamped);
    soundRef.current?.setMusicVolume(clamped);
    try {
      localStorage.setItem(MUSIC_VOLUME_KEY, String(clamped));
    } catch {
      // Ignore storage write failures
    }
  }, []);

  const handleSfxVolumeChange = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setSfxVolume(clamped);
    soundRef.current?.setSfxVolume(clamped);
    try {
      localStorage.setItem(SFX_VOLUME_KEY, String(clamped));
    } catch {
      // Ignore storage write failures
    }
  }, []);

  const handleDifficultyChange = useCallback((mode: DifficultyMode) => {
    soundRef.current?.playClick();
    setDifficulty(mode);
    engineRef.current?.setDifficulty(mode);
    try {
      localStorage.setItem(DIFFICULTY_KEY, mode);
    } catch {
      // Ignore storage write failures
    }
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const sound = new SoundEngine({
      muted: readStoredMuted(),
      musicVolume: readStoredVolume(MUSIC_VOLUME_KEY, 0.55),
      sfxVolume: readStoredVolume(SFX_VOLUME_KEY, 0.85),
    });
    soundRef.current = sound;

    const initialBest = readStoredBest();
    const initialDifficulty = readStoredDifficulty();
    const engine = new JugnuGameEngine(canvas, sound, initialBest, initialDifficulty, (next) => {
      setSnapshot(next);
      try {
        localStorage.setItem(BEST_SCORE_KEY, String(next.best));
      } catch {
        // Ignore storage write failures
      }
    });
    engineRef.current = engine;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      engine.resize(rect.width, rect.height);
    };

    syncSize();
    engine.startLoop();

    const resizeObserver = new ResizeObserver(() => {
      syncSize();
    });
    resizeObserver.observe(container);

    const handleVisibilityChange = () => {
      if (document.hidden) {
        engine.setInputState({ up: false, down: false });
        engine.pauseIfPlaying();
      }
    };

    const handleWindowBlur = () => {
      engine.setInputState({ up: false, down: false });
      engine.pauseIfPlaying();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }

      if (screenRef.current !== 'play') {
        return;
      }

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        engine.setInputState({ up: true });
        if (!e.repeat) {
          engine.tap();
        }
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        engine.setInputState({ down: true });
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        e.preventDefault();
        engine.togglePause();
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        engine.reset();
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        toggleMute();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        engine.setInputState({ up: false });
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        engine.setInputState({ down: false });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      engine.stopLoop();
      sound.dispose();
      engineRef.current = null;
      soundRef.current = null;
    };
  }, [toggleMute]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (selectedCharacter) {
      engine.setCharacter(selectedCharacter.photoUrl, selectedCharacter.name);
    } else {
      engine.setCharacter('', 'Jugnu');
    }
  }, [selectedCharacter]);

  const startGameplay = useCallback(() => {
    if (!selectedCharacter) {
      setScreen('characters');
      return;
    }
    soundRef.current?.playClick();
    soundRef.current?.startMusic();
    engineRef.current?.setCharacter(selectedCharacter.photoUrl, selectedCharacter.name);
    engineRef.current?.setMode('start');
    setScreen('play');
  }, [selectedCharacter]);

  const openCharacters = useCallback(() => {
    soundRef.current?.playClick();
    engineRef.current?.setMode('ambient');
    setScreen('characters');
  }, []);

  const goHome = useCallback(() => {
    soundRef.current?.playClick();
    engineRef.current?.setMode('ambient');
    setScreen('welcome');
  }, []);

  const handleSelectCharacter = useCallback((id: string) => {
    soundRef.current?.playClick();
    setSelectedCharId(id);
    setStoredSelectedCharacterId(id);
  }, []);

  const handleAddPhotos = useCallback(
    async (files: FileList) => {
      soundRef.current?.playClick();
      setUploadError(null);

      const newChars: Character[] = [];
      const errors: string[] = [];
      const baseIndex = characters.length;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        try {
          const optimizedUrl = await optimizeUploadedImage(file);
          newChars.push({
            id: `char-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: deriveCharacterName(file.name, baseIndex + i + 1),
            photoUrl: optimizedUrl,
            createdAt: Date.now() + i,
          });
        } catch (err) {
          errors.push(err instanceof Error ? err.message : `Failed to load "${file.name}".`);
        }
      }

      if (newChars.length > 0) {
        setCharacters((prev) => {
          const updated = [...prev, ...newChars];
          void saveCharacters(updated);
          return updated;
        });
        const newestId = newChars[newChars.length - 1].id;
        setSelectedCharId(newestId);
        setStoredSelectedCharacterId(newestId);
      }

      if (errors.length > 0) {
        setUploadError(errors[0]);
      }
    },
    [characters.length],
  );

  const handleReplacePhoto = useCallback(async (id: string, file: File) => {
    soundRef.current?.playClick();
    setUploadError(null);
    try {
      const optimizedUrl = await optimizeUploadedImage(file);
      setCharacters((prev) => {
        const updated = prev.map((c) => (c.id === id ? { ...c, photoUrl: optimizedUrl } : c));
        void saveCharacters(updated);
        return updated;
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not replace photo.');
    }
  }, []);

  const handleRenameCharacter = useCallback((id: string, name: string) => {
    setCharacters((prev) => {
      const updated = prev.map((c) => (c.id === id ? { ...c, name } : c));
      void saveCharacters(updated);
      return updated;
    });
  }, []);

  const handleRemoveCharacter = useCallback(
    (id: string) => {
      soundRef.current?.playClick();
      setCharacters((prev) => {
        const updated = prev.filter((c) => c.id !== id);
        void saveCharacters(updated);
        if (selectedCharId === id) {
          const fallback = updated[0]?.id ?? null;
          setSelectedCharId(fallback);
          if (fallback) {
            setStoredSelectedCharacterId(fallback);
          }
        }
        return updated;
      });
    },
    [selectedCharId],
  );

  const handleTogglePause = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    soundRef.current?.playClick();
    engineRef.current?.togglePause();
  }, []);

  const handleRestart = useCallback((e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.currentTarget.blur();
    soundRef.current?.playClick();
    soundRef.current?.resumeMusic();
    engineRef.current?.reset();
  }, []);

  const canPause = snapshot.state === 'play' || snapshot.state === 'paused';

  return (
    <main
      ref={containerRef}
      className="relative h-dvh w-screen overflow-hidden select-none bg-[#050816]"
    >
      <canvas
        ref={canvasRef}
        aria-label="Jugnu Udaan game canvas. Tap, click, or press Space and Arrow keys to fly."
        onPointerDown={(e) => {
          if (screen !== 'play') return;
          if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
          e.preventDefault();
          engineRef.current?.setInputState({ up: true });
          engineRef.current?.tap();
        }}
        onPointerUp={() => {
          engineRef.current?.setInputState({ up: false });
        }}
        onPointerCancel={() => {
          engineRef.current?.setInputState({ up: false });
        }}
        onPointerLeave={() => {
          engineRef.current?.setInputState({ up: false });
        }}
        className={`absolute inset-0 block h-full w-full touch-none select-none ${
          screen === 'play' ? 'cursor-pointer' : 'pointer-events-none'
        }`}
      />

      {screen === 'welcome' && (
        <WelcomeScreen
          selectedCharacter={selectedCharacter}
          bestScore={snapshot.best}
          muted={muted}
          musicVolume={musicVolume}
          sfxVolume={sfxVolume}
          difficulty={difficulty}
          onDifficultyChange={handleDifficultyChange}
          onPlayNow={startGameplay}
          onOpenCharacters={openCharacters}
          onToggleMute={toggleMute}
          onMusicVolumeChange={handleMusicVolumeChange}
          onSfxVolumeChange={handleSfxVolumeChange}
        />
      )}

      {screen === 'characters' && (
        <CharacterSelectScreen
          characters={characters}
          selectedId={selectedCharacter?.id ?? null}
          onSelect={handleSelectCharacter}
          onAddPhotos={handleAddPhotos}
          onReplacePhoto={handleReplacePhoto}
          onRename={handleRenameCharacter}
          onRemove={handleRemoveCharacter}
          onBack={goHome}
          onPlayNow={startGameplay}
          errorMessage={uploadError}
          onDismissError={() => setUploadError(null)}
        />
      )}

      {screen === 'play' && (
        <>
          <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-4 px-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div className="flex items-center gap-2.5 text-[#f4efc9] drop-shadow-[0_2px_6px_rgba(5,8,20,0.9)] min-w-0">
              {selectedCharacter && (
                <CharacterAvatar
                  photoUrl={selectedCharacter.photoUrl}
                  name={selectedCharacter.name}
                  sizeClass="w-9 h-9"
                  glow
                />
              )}
              <div className="flex items-baseline gap-2 truncate whitespace-nowrap">
                <span className="font-display text-base sm:text-lg font-extrabold truncate">
                  {selectedCharacter?.name ?? 'Jugnu'}
                </span>
                <span aria-hidden="true" className="opacity-45">
                  ·
                </span>
                <span className="text-xs font-medium text-[#c5d0f5]">
                  {DIFFICULTY_LABELS[difficulty]}
                </span>
                <span aria-hidden="true" className="opacity-45">
                  ·
                </span>
                <span className="text-xs sm:text-sm font-semibold tabular-nums text-[#ffcf4a]">
                  Best: {snapshot.best}
                </span>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2 shrink-0">
              {canPause && (
                <button
                  type="button"
                  onClick={handleTogglePause}
                  aria-label={snapshot.state === 'paused' ? 'Resume game' : 'Pause game'}
                  className="min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0a1029]/75 backdrop-blur-sm text-[#f4efc9] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors hover:bg-[#131d47]/90 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer"
                >
                  {snapshot.state === 'paused' ? (
                    <>
                      <Play className="w-4 h-4" aria-hidden="true" />
                      <span className="hidden sm:inline">Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-4 h-4" aria-hidden="true" />
                      <span className="hidden sm:inline">Pause</span>
                    </>
                  )}
                </button>
              )}

              {snapshot.state !== 'start' && (
                <button
                  type="button"
                  onClick={handleRestart}
                  aria-label="Restart game"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-white/15 bg-[#0a1029]/75 backdrop-blur-sm text-[#f4efc9] transition-colors hover:bg-[#131d47]/90 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  toggleMute();
                }}
                aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
                aria-pressed={!muted}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-white/15 bg-[#0a1029]/75 backdrop-blur-sm text-[#f4efc9] transition-colors hover:bg-[#131d47]/90 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </header>

          {snapshot.state === 'paused' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#040612]/55 backdrop-blur-xs p-4">
              <div className="w-full max-w-xs rounded-3xl border border-white/15 bg-[#0a1029]/92 p-6 text-center text-[#f4efc9] shadow-2xl">
                <h2 className="font-display text-3xl font-extrabold text-[#ffcf4a]">Paused</h2>
                <p className="mt-1 text-sm text-[#c5d0f5] tabular-nums">
                  Current Score: {snapshot.score}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-white/4 p-3 text-left">
                  <label className="flex flex-col gap-1 text-xs text-[#c5d0f5]">
                    <span className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Music className="w-3 h-3 text-[#ffcf4a]" aria-hidden="true" />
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
                      onChange={(e) => handleMusicVolumeChange(Number(e.target.value) / 100)}
                      aria-label="Background music volume"
                      className="w-full accent-[#ffcf4a] cursor-pointer"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs text-[#c5d0f5]">
                    <span className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Sparkles className="w-3 h-3 text-[#e7ff7a]" aria-hidden="true" />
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
                      onChange={(e) => handleSfxVolumeChange(Number(e.target.value) / 100)}
                      aria-label="Sound effects volume"
                      className="w-full accent-[#e7ff7a] cursor-pointer"
                    />
                  </label>
                </div>

                <div className="mt-4 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#d6ff4d] to-[#ffcf4a] text-sm font-bold text-[#091026] cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>Resume</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/8 text-sm font-semibold text-[#f4efc9] hover:bg-white/14 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Restart</span>
                  </button>
                  <button
                    type="button"
                    onClick={openCharacters}
                    className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/8 text-sm font-semibold text-[#f4efc9] hover:bg-white/14 cursor-pointer"
                  >
                    <Users className="w-4 h-4" aria-hidden="true" />
                    <span>Change Character</span>
                  </button>
                  <button
                    type="button"
                    onClick={goHome}
                    className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/8 text-sm font-semibold text-[#f4efc9] hover:bg-white/14 cursor-pointer"
                  >
                    <Home className="w-4 h-4" aria-hidden="true" />
                    <span>Home</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {snapshot.state === 'over' && (
            <GameOverModal
              score={snapshot.score}
              best={snapshot.best}
              isNewBest={snapshot.isNewBest}
              difficulty={difficulty}
              character={selectedCharacter}
              onDifficultyChange={handleDifficultyChange}
              onPlayAgain={() => handleRestart()}
              onChangeCharacter={openCharacters}
              onHome={goHome}
            />
          )}
        </>
      )}

      <OfflineIndicator />
    </main>
  );
}
