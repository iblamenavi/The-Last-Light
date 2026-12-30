import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { getInstallGuide } from '../utils/pwa';

interface PWAInstallButtonProps {
  variant?: 'title' | 'pause';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'title',
}) => {
  const { isInstallable, isInstalled, platform, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowGuide(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuide]);

  if (isInstalled) {
    return null;
  }

  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const guide = getInstallGuide(platform);
  const label = isInstallable
    ? 'Install App'
    : platform === 'ios'
      ? 'Install on iOS'
      : 'Install App';

  return (
    <>
      <button
        type="button"
        data-pwa-install={variant}
        onClick={handleClick}
        className={
          variant === 'pause'
            ? 'inline-flex w-full cursor-pointer items-center justify-center gap-2 border border-[#c99b62]/40 bg-[#1e2431] py-2.5 text-xs font-medium tracking-[0.14em] text-[#e6dfd1] uppercase transition-colors hover:border-[#c99b62]/75 hover:text-[#f5ede0]'
            : 'inline-flex cursor-pointer items-center gap-2 border border-[#c99b62]/45 bg-[#12161f]/84 px-5 py-3 text-xs font-semibold tracking-[0.16em] text-[#e6dfd1] uppercase shadow-[0_8px_24px_rgba(0,0,0,0.48)] transition-colors hover:border-[#c99b62]/85 hover:text-[#f5ede0]'
        }
      >
        <Download className="h-3.5 w-3.5 text-[#c99b62]" />
        {label}
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#090c12]/80 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm border border-[#c99b62]/55 bg-[#141821] p-6 text-left shadow-[0_24px_60px_rgba(0,0,0,0.8)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pwa-192x192.png"
                  alt="The Last Light icon"
                  className="h-10 w-10 border border-[#c99b62]/40 object-cover"
                />
                <h2
                  id="pwa-install-guide-title"
                  className="font-display text-base font-bold tracking-[0.12em] text-[#f0e9da] uppercase"
                >
                  {guide.heading}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close install instructions"
                onClick={() => setShowGuide(false)}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border border-[#c8bba4]/25 text-[#c7bfae] transition-colors hover:border-[#c99b62]/65 hover:text-[#f5ede0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#e6dfd1]">
              {guide.steps.map((step, index) => (
                <li key={step} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border border-[#c99b62]/55 text-[11px] font-bold text-[#ffd268]">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>

            <p className="mt-4 border-t border-[#c8bba4]/15 pt-3 text-xs leading-relaxed text-[#bfb49d]">
              {guide.note}
            </p>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="font-display mt-5 w-full cursor-pointer border border-[#c99b62]/60 bg-[#5f1c21] py-2.5 text-xs font-semibold tracking-[0.18em] text-[#f4ede0] uppercase transition-colors hover:bg-[#78232a]"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
