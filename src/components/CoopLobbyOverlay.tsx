import React, { useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  LogOut,
  Play,
  Shield,
  Sparkles,
  Swords,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { AuthUserSummary } from '../firebase';
import type { PlayableHeroId } from '../game/characters/heroController';
import type { CoopClientUiState } from '../game/coopClient';
import {
  COOP_INVITE_CODE_LENGTH,
  normalizeInviteCode,
  type CoopPublicPlayer,
} from '../game/coopProtocol';

const HERO_META: Record<
  PlayableHeroId,
  { name: string; role: string; accent: string; icon: React.FC<{ className?: string }> }
> = {
  laringa: { name: 'Laringa the Sura', role: 'Melee · Leader', accent: '#ffb454', icon: Swords },
  mota: { name: 'Mota Khassi', role: 'Mage · Control', accent: '#c084fc', icon: Sparkles },
  chawn: { name: 'Chawn', role: 'Healer · Support', accent: '#38bdf8', icon: Shield },
};

const HERO_ORDER: readonly PlayableHeroId[] = ['laringa', 'mota', 'chawn'];

interface CoopLobbyOverlayProps {
  open: boolean;
  coopState: CoopClientUiState;
  authReady: boolean;
  authUser: AuthUserSummary | null;
  authBusy: boolean;
  authError: string | null;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onClose: () => void;
  onCreateRoom: (displayName: string) => void;
  onJoinRoom: (roomCode: string, displayName: string) => void;
  onSelectHero: (heroId: PlayableHeroId) => void;
  onToggleReady: () => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onCloseRoom: () => void;
  onClearError: () => void;
}

export const CoopLobbyOverlay: React.FC<CoopLobbyOverlayProps> = ({
  open,
  coopState,
  authReady,
  authUser,
  authBusy,
  authError,
  onGoogleSignIn,
  onGoogleSignOut,
  onClose,
  onCreateRoom,
  onJoinRoom,
  onSelectHero,
  onToggleReady,
  onStartGame,
  onLeaveRoom,
  onCloseRoom,
  onClearError,
}) => {
  const [displayName, setDisplayName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const { room, localPlayerId, socketStatus, authStatus, rttMs, lastError } = coopState;
  const localPlayer = room?.players.find((p) => p.playerId === localPlayerId) ?? null;
  const shownError = localError ?? authError ?? lastError;
  const effectiveName = displayName.trim() || authUser?.displayName.slice(0, 20) || '';

  const seatMap = new Map<number, CoopPublicPlayer>();
  if (room) {
    for (const p of room.players) seatMap.set(p.slotIndex, p);
  }

  const handleCreate = () => {
    if (!authUser) {
      setLocalError('Sign in with Google to create a private room.');
      return;
    }
    const clean = effectiveName;
    if (!clean) {
      setLocalError('Enter your player name to create a private room.');
      return;
    }
    setLocalError(null);
    onClearError();
    onCreateRoom(clean);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) {
      setLocalError('Sign in with Google before joining a room.');
      return;
    }
    const cleanName = effectiveName;
    const cleanCode = normalizeInviteCode(joinCode);
    if (!cleanName) {
      setLocalError('Enter your player name before joining.');
      return;
    }
    if (cleanCode.length !== COOP_INVITE_CODE_LENGTH) {
      setLocalError('Invite code must be exactly 6 characters.');
      return;
    }
    setLocalError(null);
    onClearError();
    onJoinRoom(cleanCode, cleanName);
  };

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setLocalError(`Invite code: ${room.roomCode}`);
    }
  };

  const connLabel =
    socketStatus === 'open'
      ? rttMs !== null
        ? `Online · ${rttMs}ms`
        : 'Online'
      : socketStatus === 'connecting'
        ? 'Connecting…'
        : socketStatus === 'reconnecting'
          ? 'Reconnecting…'
          : socketStatus === 'error'
            ? 'Connection Error'
            : 'Offline';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Three-Player Co-op Lobby"
      data-coop-lobby="true"
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#070a10]/84 p-3 sm:p-5 [@media(max-height:500px)]:p-2"
    >
      <div className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden border border-[#c99b62]/55 bg-[#121620] text-[#f0e9da] shadow-[0_24px_80px_rgba(0,0,0,0.85)] [@media(max-height:500px)]:max-h-[96dvh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#c99b62]/30 bg-[#0d1018] px-4 py-2.5 sm:px-5 sm:py-3 [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:py-1.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Users className="h-4 w-4 shrink-0 text-[#c99b62]" />
            <div className="min-w-0">
              <h2 className="font-display truncate text-sm font-bold tracking-[0.16em] text-[#f4ede0] uppercase sm:text-base [@media(max-height:500px)]:text-xs">
                Co-op Party Lobby
              </h2>
              <p className="text-[10px] tracking-[0.12em] text-[#b9af9c] uppercase [@media(max-height:500px)]:hidden">
                Strictly 3 Human Players · No AI Substitutes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`hidden items-center gap-1 border px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase sm:inline-flex ${
                socketStatus === 'open'
                  ? 'border-[#4ade80]/45 bg-[#0f2618] text-[#86efac]'
                  : socketStatus === 'reconnecting' || socketStatus === 'connecting'
                    ? 'border-[#fbbf24]/45 bg-[#2a200d] text-[#fde68a]'
                    : 'border-[#c8bba4]/25 bg-[#1a1f2b] text-[#c8bba4]'
              }`}
            >
              {socketStatus === 'open' ? (
                <Wifi className="h-3 w-3" />
              ) : (
                <WifiOff className="h-3 w-3" />
              )}
              {connLabel}
            </span>
            <button
              type="button"
              aria-label="Close co-op lobby"
              onClick={onClose}
              className="flex h-8 w-8 cursor-pointer items-center justify-center border border-[#c8bba4]/25 bg-[#171c27] text-[#e6dfd1] transition-colors hover:border-[#c99b62] [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:w-7"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body (fits short mobile landscape viewports cleanly) */}
        <div className="overflow-y-auto px-4 py-3 sm:px-5 sm:py-4 [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:py-2">
          {shownError && (
            <div
              role="alert"
              data-coop-error="true"
              className="mb-3 flex items-center justify-between gap-2 border border-[#f87171]/60 bg-[#2a1216] px-3 py-2 text-xs text-[#fecaca]"
            >
              <span>{shownError}</span>
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={() => {
                  setLocalError(null);
                  onClearError();
                }}
                className="cursor-pointer text-[#fecaca]/80 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {!room ? (
            !authUser ? (
              /* AUTH GATE: Real Firebase Google Sign-In required before entering any room */
              <div
                data-coop-auth-gate="true"
                className="flex flex-col items-center justify-center gap-3 border border-[#c99b62]/35 bg-[#161b26] px-5 py-6 text-center [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:py-4"
              >
                <div className="flex h-11 w-11 items-center justify-center border border-[#c99b62]/50 bg-[#0d111a] text-[#ffd268] [@media(max-height:500px)]:h-9 [@media(max-height:500px)]:w-9">
                  <Shield className="h-5 w-5" />
                </div>
                <div className="max-w-md">
                  <h3 className="font-display text-sm font-bold tracking-[0.16em] text-[#f4ede0] uppercase">
                    Google Sign-In Required
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#c6bcab]">
                    Each seat in a 3-player room is bound to a verified Google account to prevent spoofing and protect active sessions.
                  </p>
                </div>
                <button
                  type="button"
                  data-coop-google-signin="true"
                  disabled={!authReady || authBusy}
                  onClick={onGoogleSignIn}
                  className="font-display mt-1 inline-flex cursor-pointer items-center justify-center gap-2.5 border border-[#c99b62]/80 bg-[#5f1c21] px-6 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#f4ede0] uppercase transition-colors hover:bg-[#78232a] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.04 3.04l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.41-.19-2.02H12z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 22c2.7 0 4.96-.9 6.62-2.44l-3.3-2.56c-.9.6-2.06.96-3.32.96-2.55 0-4.71-1.72-5.48-4.04H3.12v2.64A10 10 0 0 0 12 22z"
                    />
                    <path
                      fill="#4A90E2"
                      d="M6.52 13.92A6 6 0 0 1 6.2 12c0-.67.11-1.31.32-1.92V7.44H3.12A10 10 0 0 0 2 12c0 1.61.39 3.13 1.12 4.56l3.4-2.64z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M12 6.04c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.95 3.04 14.7 2 12 2a10 10 0 0 0-8.88 5.44l3.4 2.64c.77-2.32 2.93-4.04 5.48-4.04z"
                    />
                  </svg>
                  {!authReady ? 'Checking Session…' : authBusy ? 'Signing In…' : 'Sign in with Google'}
                </button>
              </div>
            ) : (
              /* ENTRY VIEW: Authenticated Create Private Room or Join via 6-Char Invite Code */
              <div className="flex flex-col gap-3 [@media(max-height:500px)]:gap-2">
                <div
                  data-coop-auth-user="true"
                  className="flex flex-wrap items-center justify-between gap-2 border border-[#4ade80]/30 bg-[#101c18] px-3 py-2 [@media(max-height:500px)]:py-1.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {authUser.photoURL ? (
                      <img
                        src={authUser.photoURL}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-7 w-7 shrink-0 rounded-full border border-[#c99b62]/50 object-cover"
                      />
                    ) : (
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#c99b62]/50 bg-[#1c2433] text-[11px] font-bold text-[#ffd268]">
                        {authUser.displayName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[#f4ede0]">
                        {authUser.displayName}
                      </div>
                      <div className="truncate text-[10px] text-[#86efac]">
                        Verified Google Account
                        {authStatus === 'authenticating' ? ' · Verifying session…' : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-coop-google-signout="true"
                    onClick={onGoogleSignOut}
                    className="cursor-pointer border border-[#c8bba4]/30 bg-[#171c27] px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] text-[#e6dfd1] uppercase hover:border-[#f87171]/60 hover:text-[#fecaca]"
                  >
                    Sign Out
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 [@media(max-height:500px)]:gap-2.5">
                  <div className="flex flex-col gap-3 border border-[#c99b62]/30 bg-[#161b26] p-4 [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:p-3">
                    <div>
                      <label
                        htmlFor="coop-display-name"
                        className="block text-[10px] font-semibold tracking-[0.14em] text-[#d6cbb7] uppercase"
                      >
                        Your Player Name
                      </label>
                      <input
                        id="coop-display-name"
                        type="text"
                        maxLength={20}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder={authUser.displayName.slice(0, 20) || 'Enter callsign'}
                        className="mt-1.5 w-full border border-[#c8bba4]/30 bg-[#0d111a] px-3 py-2 text-sm text-[#f4ede0] placeholder-[#7e7769] focus:border-[#c99b62] focus:outline-none [@media(max-height:500px)]:py-1.5"
                      />
                    </div>

                    <div className="mt-auto pt-1">
                      <button
                        type="button"
                        data-coop-create="true"
                        disabled={socketStatus === 'connecting' || authStatus === 'authenticating'}
                        onClick={handleCreate}
                        className="font-display flex w-full cursor-pointer items-center justify-center gap-2 border border-[#c99b62]/75 bg-[#5f1c21] px-4 py-2.5 text-xs font-semibold tracking-[0.18em] text-[#f4ede0] uppercase transition-colors hover:bg-[#78232a] disabled:cursor-not-allowed disabled:opacity-50 [@media(max-height:500px)]:py-2"
                      >
                        <Users className="h-3.5 w-3.5" />
                        Create Private Room
                      </button>
                      <p className="mt-2 text-[11px] leading-snug text-[#b9af9c] [@media(max-height:500px)]:mt-1.5 [@media(max-height:500px)]:text-[10px]">
                        Generates a unique 6-character invite code for your two co-op allies.
                      </p>
                    </div>
                  </div>

                  <form
                    onSubmit={handleJoin}
                    className="flex flex-col gap-3 border border-[#c8bba4]/25 bg-[#161b26] p-4 [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:p-3"
                  >
                    <div>
                      <label
                        htmlFor="coop-invite-code"
                        className="block text-[10px] font-semibold tracking-[0.14em] text-[#d6cbb7] uppercase"
                      >
                        6-Character Invite Code
                      </label>
                      <input
                        id="coop-invite-code"
                        type="text"
                        maxLength={COOP_INVITE_CODE_LENGTH}
                        value={joinCode}
                        onChange={(e) => setJoinCode(normalizeInviteCode(e.target.value))}
                        placeholder="E.G. K7M9P2"
                        className="mt-1.5 w-full border border-[#c8bba4]/30 bg-[#0d111a] px-3 py-2 font-mono text-sm tracking-[0.28em] text-[#ffd268] uppercase placeholder-[#7e7769] focus:border-[#c99b62] focus:outline-none [@media(max-height:500px)]:py-1.5"
                      />
                    </div>

                    <div className="mt-auto pt-1">
                      <button
                        type="submit"
                        data-coop-join="true"
                        disabled={socketStatus === 'connecting' || authStatus === 'authenticating'}
                        className="font-display flex w-full cursor-pointer items-center justify-center gap-2 border border-[#c99b62]/60 bg-[#1e2636] px-4 py-2.5 text-xs font-semibold tracking-[0.18em] text-[#f4ede0] uppercase transition-colors hover:border-[#ffd268] hover:bg-[#273247] disabled:cursor-not-allowed disabled:opacity-50 [@media(max-height:500px)]:py-2"
                      >
                        Join Room
                      </button>
                      <p className="mt-2 text-[11px] leading-snug text-[#b9af9c] [@media(max-height:500px)]:mt-1.5 [@media(max-height:500px)]:text-[10px]">
                        Only private rooms with an open seat (max 3/3) can be joined.
                      </p>
                    </div>
                  </form>
                </div>
              </div>
            )
          ) : (
            /* ACTIVE ROOM VIEW */
            <div className="flex flex-col gap-3 [@media(max-height:500px)]:gap-2">
              {/* Invite Code Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[#c99b62]/45 bg-[#171c28] px-3 py-2 sm:px-4 [@media(max-height:500px)]:py-1.5">
                <div className="flex items-center gap-3">
                  <div>
                    <div className="text-[9px] font-semibold tracking-[0.16em] text-[#b9af9c] uppercase">
                      Private Invite Code
                    </div>
                    <div
                      data-coop-room-code={room.roomCode}
                      className="font-mono text-xl font-bold tracking-[0.28em] text-[#ffd268] sm:text-2xl [@media(max-height:500px)]:text-lg"
                    >
                      {room.roomCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-coop-copy="true"
                    onClick={() => void handleCopyCode()}
                    className="inline-flex cursor-pointer items-center gap-1.5 border border-[#c99b62]/50 bg-[#1f2636] px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-[#f0e9da] uppercase hover:border-[#ffd268]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-[#4ade80]" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy Code'}
                  </button>
                </div>

                <div className="text-right">
                  <div className="text-[9px] font-semibold tracking-[0.14em] text-[#b9af9c] uppercase">
                    Party Seats
                  </div>
                  <div className="font-display text-sm font-bold text-[#f4ede0] tabular-nums">
                    {room.players.length} / {room.maxPlayers} Humans
                  </div>
                </div>
              </div>

              {/* Three Player Slots */}
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {[0, 1, 2].map((slotIdx) => {
                  const occupant = seatMap.get(slotIdx);
                  const heroInfo = occupant?.heroId ? HERO_META[occupant.heroId] : null;
                  const HeroIcon = heroInfo?.icon;
                  const isSelf = occupant?.playerId === localPlayerId;
                  return (
                    <div
                      key={slotIdx}
                      data-coop-seat={slotIdx}
                      className={`flex flex-col justify-between border p-2.5 sm:p-3 [@media(max-height:500px)]:p-2 ${
                        occupant
                          ? isSelf
                            ? 'border-[#c99b62]/80 bg-[#1a1f2c]'
                            : 'border-[#c8bba4]/35 bg-[#151a25]'
                          : 'border-dashed border-[#c8bba4]/25 bg-[#0f131c]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[9px] font-semibold tracking-[0.12em] text-[#a99f8d] uppercase">
                          Seat {slotIdx + 1}
                        </span>
                        {occupant && (
                          <span className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase">
                            {occupant.isHost && (
                              <Crown className="h-3 w-3 text-[#ffd268]" aria-label="Host" />
                            )}
                            <span
                              className={`h-2 w-2 rounded-full ${
                                occupant.connectionStatus === 'connected'
                                  ? 'bg-[#4ade80]'
                                  : occupant.connectionStatus === 'reconnecting'
                                    ? 'bg-[#fbbf24]'
                                    : 'bg-[#f87171]'
                              }`}
                            />
                          </span>
                        )}
                      </div>

                      {occupant ? (
                        <div className="mt-2 [@media(max-height:500px)]:mt-1">
                          <div className="truncate text-xs font-semibold text-[#f4ede0] sm:text-sm">
                            {occupant.displayName}
                            {isSelf ? (
                              <span className="ml-1 text-[9px] font-normal text-[#c99b62]">(You)</span>
                            ) : null}
                          </div>
                          {heroInfo && HeroIcon && (
                            <div
                              className="mt-1 flex items-center gap-1 truncate text-[10px] font-medium [@media(max-height:500px)]:mt-0.5"
                              style={{ color: heroInfo.accent }}
                            >
                              <HeroIcon className="h-3 w-3 shrink-0" />
                              <span className="truncate">{heroInfo.name}</span>
                            </div>
                          )}
                          <div
                            className={`mt-2 inline-block border px-1.5 py-0.5 text-[9px] font-bold tracking-[0.1em] uppercase [@media(max-height:500px)]:mt-1 ${
                              occupant.connectionStatus !== 'connected'
                                ? 'border-[#fbbf24]/50 bg-[#2a200d] text-[#fde68a]'
                                : occupant.ready
                                  ? 'border-[#4ade80]/55 bg-[#0f2618] text-[#86efac]'
                                  : 'border-[#c8bba4]/25 bg-[#1b212e] text-[#c8bba4]'
                            }`}
                          >
                            {occupant.connectionStatus !== 'connected'
                              ? 'Reconnecting'
                              : occupant.ready
                                ? 'Ready'
                                : 'Not Ready'}
                          </div>
                        </div>
                      ) : (
                        <div className="my-4 text-center text-[10px] tracking-[0.08em] text-[#7f796d] uppercase [@media(max-height:500px)]:my-2">
                          Open Slot
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Hero Selection (Unique per player) */}
              {localPlayer && (
                <div>
                  <div className="mb-1.5 text-[10px] font-semibold tracking-[0.14em] text-[#d6cbb7] uppercase">
                    Choose Your Hero
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {HERO_ORDER.map((hId) => {
                      const meta = HERO_META[hId];
                      const Icon = meta.icon;
                      const claimedBy = room.players.find((p) => p.heroId === hId);
                      const isMine = claimedBy?.playerId === localPlayerId;
                      const isTakenByOther = Boolean(claimedBy && !isMine);
                      return (
                        <button
                          key={hId}
                          type="button"
                          data-coop-hero={hId}
                          disabled={isTakenByOther}
                          onClick={() => onSelectHero(hId)}
                          className={`flex cursor-pointer flex-col items-start border px-2.5 py-2 text-left transition-colors [@media(max-height:500px)]:py-1.5 ${
                            isMine
                              ? 'border-[#c99b62] bg-[#212536]'
                              : isTakenByOther
                                ? 'cursor-not-allowed border-[#c8bba4]/15 bg-[#11151d] opacity-45'
                                : 'border-[#c8bba4]/25 bg-[#151a25] hover:border-[#c99b62]/65'
                          }`}
                        >
                          <div
                            className="flex items-center gap-1.5 text-[11px] font-bold"
                            style={{ color: meta.accent }}
                          >
                            <Icon className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{meta.name}</span>
                          </div>
                          <span className="mt-0.5 text-[9.5px] text-[#b9af9c]">
                            {isTakenByOther
                              ? `Taken: ${claimedBy?.displayName}`
                              : isMine
                                ? 'Selected'
                                : meta.role}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Status + Action Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#c99b62]/25 pt-3 [@media(max-height:500px)]:pt-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-coop-leave="true"
                    onClick={onLeaveRoom}
                    className="inline-flex cursor-pointer items-center gap-1.5 border border-[#c8bba4]/30 bg-[#181d29] px-3 py-2 text-[10px] font-semibold tracking-[0.12em] text-[#e6dfd1] uppercase hover:border-[#f87171]/60 hover:text-[#fecaca] [@media(max-height:500px)]:py-1.5"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Leave Room
                  </button>
                  {localPlayer?.isHost && (
                    <button
                      type="button"
                      data-coop-close-room="true"
                      onClick={onCloseRoom}
                      className="inline-flex cursor-pointer items-center gap-1.5 border border-[#f87171]/45 bg-[#2a1216] px-3 py-2 text-[10px] font-semibold tracking-[0.12em] text-[#fecaca] uppercase hover:bg-[#3f1a20] [@media(max-height:500px)]:py-1.5"
                    >
                      Close Room
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {localPlayer && (
                    <button
                      type="button"
                      data-coop-ready="true"
                      onClick={onToggleReady}
                      className={`cursor-pointer border px-4 py-2 text-[10px] font-bold tracking-[0.14em] uppercase transition-colors [@media(max-height:500px)]:py-1.5 ${
                        localPlayer.ready
                          ? 'border-[#4ade80]/70 bg-[#123320] text-[#86efac] hover:bg-[#19462c]'
                          : 'border-[#c99b62]/65 bg-[#1e2636] text-[#f4ede0] hover:border-[#ffd268]'
                      }`}
                    >
                      {localPlayer.ready ? 'Ready ✓' : 'Set Ready'}
                    </button>
                  )}

                  {localPlayer?.isHost && (
                    <button
                      type="button"
                      data-coop-start="true"
                      disabled={!room.canStart}
                      onClick={onStartGame}
                      title={room.startBlockedReason ?? 'Start 3-player session'}
                      className="font-display inline-flex cursor-pointer items-center gap-1.5 border border-[#c99b62]/80 bg-[#5f1c21] px-4 py-2 text-[11px] font-semibold tracking-[0.16em] text-[#f4ede0] uppercase transition-colors hover:bg-[#78232a] disabled:cursor-not-allowed disabled:opacity-45 [@media(max-height:500px)]:py-1.5"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Start Game
                    </button>
                  )}
                </div>
              </div>

              {!room.canStart && room.startBlockedReason && (
                <p
                  data-coop-blocked-reason="true"
                  className="text-right text-[10.5px] text-[#e8c68b] [@media(max-height:500px)]:text-[10px]"
                >
                  {room.startBlockedReason}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface CoopPartyStripProps {
  coopState: CoopClientUiState;
  onLeave: () => void;
}

export const CoopPartyStrip: React.FC<CoopPartyStripProps> = ({ coopState, onLeave }) => {
  const { room, localPlayerId, rttMs, socketStatus } = coopState;
  if (!room || room.phase !== 'playing') return null;

  return (
    <div
      data-coop-party-strip="true"
      className="pointer-events-auto fixed top-3 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 border border-[#c99b62]/35 bg-[#0e111a]/82 px-2.5 py-1 text-[10px] text-[#f0e9da] shadow-[0_4px_14px_rgba(0,0,0,0.5)] sm:flex"
    >
      <span className="font-mono font-bold tracking-[0.18em] text-[#ffd268]">{room.roomCode}</span>
      <span className="h-3 w-px bg-[#c8bba4]/25" />
      {room.players.map((p) => {
        const meta = p.heroId ? HERO_META[p.heroId] : null;
        return (
          <span key={p.playerId} className="inline-flex items-center gap-1">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                p.connectionStatus === 'connected' ? 'bg-[#4ade80]' : 'bg-[#fbbf24]'
              }`}
            />
            <span
              className="font-semibold"
              style={{ color: p.playerId === localPlayerId ? '#ffffff' : (meta?.accent ?? '#e6dfd1') }}
            >
              {p.displayName}
            </span>
          </span>
        );
      })}
      {socketStatus === 'reconnecting' && (
        <span className="text-[#fde68a] uppercase">Reconnecting…</span>
      )}
      {rttMs !== null && socketStatus === 'open' && (
        <span className="text-[#b9af9c] tabular-nums">{rttMs}ms</span>
      )}
      <button
        type="button"
        onClick={onLeave}
        aria-label="Leave co-op session"
        className="ml-1 cursor-pointer border border-[#c8bba4]/25 px-1.5 py-0.5 text-[9px] uppercase hover:border-[#f87171]/60 hover:text-[#fecaca]"
      >
        Leave
      </button>
    </div>
  );
};
