import { useEffect, useState } from 'react';

interface CharacterAvatarProps {
  photoUrl: string;
  name: string;
  sizeClass?: string;
  glow?: boolean;
}

export function CharacterAvatar({
  photoUrl,
  name,
  sizeClass = 'w-16 h-16',
  glow = false,
}: CharacterAvatarProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [photoUrl]);

  const initial = (name.trim()[0] || 'J').toUpperCase();

  return (
    <div
      className={`relative shrink-0 rounded-full p-0.5 ${
        glow
          ? 'bg-gradient-to-br from-[#e7ff7a] via-[#ffcf4a] to-[#8ea82c] shadow-[0_0_22px_rgba(214,255,107,0.45)]'
          : 'bg-gradient-to-br from-white/35 to-white/10'
      } ${sizeClass}`}
    >
      <div className="h-full w-full overflow-hidden rounded-full bg-[#121a3d] flex items-center justify-center">
        {photoUrl && !hasError ? (
          <img
            src={photoUrl}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setHasError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="font-display text-xl font-extrabold text-[#f4efc9]">{initial}</span>
        )}
      </div>
    </div>
  );
}
