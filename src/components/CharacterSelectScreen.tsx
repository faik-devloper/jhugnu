import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Check, ImagePlus, Play, RefreshCw, Trash2 } from 'lucide-react';
import { Character } from '../types/game';
import { CharacterAvatar } from './CharacterAvatar';

interface CharacterSelectScreenProps {
  characters: Character[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddPhotos: (files: FileList) => Promise<void>;
  onReplacePhoto: (id: string, file: File) => Promise<void>;
  onRename: (id: string, name: string) => void;
  onRemove: (id: string) => void;
  onBack: () => void;
  onPlayNow: () => void;
  errorMessage: string | null;
  onDismissError: () => void;
}

export function CharacterSelectScreen({
  characters,
  selectedId,
  onSelect,
  onAddPhotos,
  onReplacePhoto,
  onRename,
  onRemove,
  onBack,
  onPlayNow,
  errorMessage,
  onDismissError,
}: CharacterSelectScreenProps) {
  const addInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleAddFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsProcessing(true);
    try {
      await onAddPhotos(files);
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
  };

  const handleReplaceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = replacingId;
    e.target.value = '';
    setReplacingId(null);
    if (!file || !targetId) return;
    setIsProcessing(true);
    try {
      await onReplacePhoto(targetId, file);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="relative z-10 flex h-full w-full flex-col items-center justify-center p-3 sm:p-6">
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="flex max-h-[92dvh] w-full max-w-4xl flex-col rounded-3xl border border-white/15 bg-[#0a1029]/84 backdrop-blur-md p-4 sm:p-6 text-[#f4efc9] shadow-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to home"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/6 text-[#f4efc9] transition-colors hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                Choose Your Flyer
              </h2>
              <p className="text-xs sm:text-sm text-[#c5d0f5]">
                Upload your photos, name your squad, and pick who flies.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => addInputRef.current?.click()}
              className="min-h-[44px] px-4 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 text-sm font-semibold text-[#f4efc9] whitespace-nowrap shrink-0 transition-colors hover:bg-white/16 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 text-[#e7ff7a]" aria-hidden="true" />
              <span>{isProcessing ? 'Adding...' : 'Add New Character'}</span>
            </button>

            <button
              type="button"
              disabled={!selectedId || characters.length === 0}
              onClick={onPlayNow}
              className="min-h-[44px] px-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#d6ff4d] to-[#ffcf4a] text-sm font-bold text-[#091026] whitespace-nowrap shrink-0 shadow-[0_6px_18px_rgba(214,255,77,0.25)] transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Play Now</span>
            </button>
          </div>
        </div>

        <input
          ref={addInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleAddFiles}
          className="hidden"
        />
        <input
          ref={replaceInputRef}
          type="file"
          accept="image/*"
          onChange={handleReplaceFile}
          className="hidden"
        />

        {errorMessage && (
          <div
            role="alert"
            className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-rose-400/30 bg-rose-500/15 px-4 py-2.5 text-sm text-rose-100"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={onDismissError}
              className="text-xs font-semibold underline underline-offset-2 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          {characters.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-white/20 bg-white/4 py-14 px-6 text-center">
              <p className="text-base font-semibold text-[#f4efc9]">No characters yet</p>
              <p className="max-w-sm text-sm text-[#c5d0f5]">
                Upload one or more photos of yourself and your friends to create playable flying
                characters.
              </p>
              <button
                type="button"
                onClick={() => addInputRef.current?.click()}
                className="min-h-[44px] px-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#d6ff4d] to-[#ffcf4a] text-sm font-bold text-[#091026] cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" aria-hidden="true" />
                <span>Upload Photos</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pb-2">
              {characters.map((ch) => {
                const isSelected = ch.id === selectedId;
                return (
                  <div
                    key={ch.id}
                    className={`flex flex-col gap-3 rounded-2xl border p-4 transition-all duration-150 ${
                      isSelected
                        ? 'border-[#e7ff7a] bg-[#16204d]/90 shadow-[0_0_24px_rgba(214,255,107,0.18)]'
                        : 'border-white/12 bg-white/5 hover:border-white/25 hover:bg-white/8'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <button
                        type="button"
                        onClick={() => onSelect(ch.id)}
                        aria-label={`Select ${ch.name}`}
                        className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer"
                      >
                        <CharacterAvatar
                          photoUrl={ch.photoUrl}
                          name={ch.name}
                          sizeClass="w-16 h-16"
                          glow={isSelected}
                        />
                      </button>

                      <div className="flex-1 min-w-0">
                        <label
                          htmlFor={`char-name-${ch.id}`}
                          className="block text-[11px] font-medium text-[#9fb0e0]"
                        >
                          Character Name
                        </label>
                        <input
                          id={`char-name-${ch.id}`}
                          type="text"
                          value={ch.name}
                          maxLength={24}
                          onChange={(e) => onRename(ch.id, e.target.value)}
                          onBlur={(e) => {
                            if (!e.target.value.trim()) {
                              onRename(ch.id, 'Flyer');
                            }
                          }}
                          placeholder="Enter name"
                          className="mt-1 w-full rounded-lg border border-white/15 bg-[#070b1e]/80 px-2.5 py-1.5 text-sm font-semibold text-[#f4efc9] placeholder:text-white/35 focus:border-[#e7ff7a] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onSelect(ch.id)}
                        className={`min-h-[40px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#e7ff7a] text-[#091026]'
                            : 'border border-white/15 bg-white/8 text-[#f4efc9] hover:bg-white/15'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        <span>{isSelected ? 'Selected' : 'Select Character'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setReplacingId(ch.id);
                          replaceInputRef.current?.click();
                        }}
                        aria-label={`Replace photo for ${ch.name}`}
                        title="Replace photo"
                        className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/6 text-[#c5d0f5] transition-colors hover:bg-white/14 hover:text-white cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemove(ch.id)}
                        aria-label={`Remove ${ch.name}`}
                        title="Remove character"
                        className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/6 text-rose-300 transition-colors hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </motion.section>
    </div>
  );
}
