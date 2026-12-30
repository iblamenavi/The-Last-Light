import React from 'react';
import type { HudSnapshot } from '../game/types';

interface CombatDamageLayerProps {
  popups: HudSnapshot['damagePopups'];
}

/** Lightweight DOM overlay displaying world-projected combat damage, heals, shields, and interrupts. */
export const CombatDamageLayer: React.FC<CombatDamageLayerProps> = ({ popups }) => {
  if (!popups || popups.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden select-none">
      {popups.map((p) => (
        <div
          key={p.id}
          className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center whitespace-nowrap"
          style={{
            left: `${p.xPct}%`,
            top: `${p.yPct}%`,
            opacity: p.opacity,
            transform: `translate(-50%, -50%) scale(${p.scale})`,
          }}
        >
          {p.subLabel && (
            <span
              className="text-[9px] font-bold tracking-[0.14em] uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
              style={{ color: p.color }}
            >
              {p.subLabel}
            </span>
          )}
          <span
            className="font-display text-lg font-extrabold leading-none tracking-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] sm:text-xl"
            style={{ color: p.color }}
          >
            {p.text}
          </span>
        </div>
      ))}
    </div>
  );
};
