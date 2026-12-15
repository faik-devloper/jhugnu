import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Install Jugnu Udaan app"
        className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-[#e7ff7a]/35 bg-[#e7ff7a]/14 text-xs font-semibold text-[#e7ff7a] whitespace-nowrap shrink-0 transition-colors hover:bg-[#e7ff7a]/24 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer"
      >
        <Download className="w-4 h-4" aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install Jugnu Udaan on iOS"
          className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-[#e7ff7a]/35 bg-[#e7ff7a]/14 text-xs font-semibold text-[#e7ff7a] whitespace-nowrap shrink-0 transition-colors hover:bg-[#e7ff7a]/24 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffcf4a] cursor-pointer"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#040612]/75 backdrop-blur-xs p-4"
          >
            <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#0a1029]/95 p-6 text-left text-[#f4efc9] shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <h2 id="ios-install-title" className="font-display text-xl font-extrabold text-[#ffcf4a]">
                  Install Jugnu Udaan
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-white/12 bg-white/5 text-[#c5d0f5] hover:bg-white/12 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-[#c5d0f5]">
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[#e7ff7a]">1.</span>
                  <span>
                    Tap the <strong className="text-[#f4efc9] inline-flex items-center gap-1">Share <Share className="w-3.5 h-3.5 inline" aria-hidden="true" /></strong> button in Safari.
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-bold text-[#e7ff7a]">2.</span>
                  <span>
                    Scroll down and tap <strong className="text-[#f4efc9]">Add to Home Screen</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-gradient-to-r from-[#d6ff4d] to-[#ffcf4a] text-sm font-bold text-[#091026] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
