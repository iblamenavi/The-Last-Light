import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 left-4 z-50 flex items-center gap-2 border border-[#c99b62]/60 bg-[#141821]/92 px-3 py-1.5 text-xs font-medium tracking-[0.06em] text-[#f5e7cb] shadow-[0_6px_20px_rgba(0,0,0,0.65)]"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#ffd268]" />
      <span>Offline Mode — Playing cached build</span>
    </div>
  );
};
