import React from 'react';
import { Eye, Gamepad2, Map as MapIcon, Pause, RotateCcw, Settings, User, Users, Volume2, VolumeX, ZoomIn, ZoomOut } from 'lucide-react';
import { COASTAL_WAYPOINTS } from '../game/coastal/coastalTerrain';
import { VILLAGE_WAYPOINTS } from '../game/village/villageLayout';
import { SHADOW_FOREST_WAYPOINTS } from '../game/shadowForest/shadowForestLayout';
import { SF5_WAYPOINTS } from '../game/shadowForest/sf5/sf5Layout';
import { CS_WAYPOINTS } from '../game/cursedSwamp/csLayout';
import type { HudSnapshot } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface GameHudProps {
  hud: HudSnapshot;
  settingsOpen?: boolean;
  onStart: () => void;
  onOpenCoopLobby: () => void;
  onOpenPreview: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onTitle: () => void;
  onToggleMute: () => void;
  onToggleTouch: () => void;
  onToggleMap: () => void;
  onToggleSettings?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onToggleCameraMode?: () => void;
  onJumpWaypoint?: (id: string) => void;
  onCompanionPrimary: () => void;
  onCompanionRest: () => void;
  onCompanionRoar: () => void;
  onRespawnEncounter: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  settingsOpen,
  onStart,
  onOpenCoopLobby,
  onOpenPreview,
  onPause,
  onResume,
  onReset,
  onTitle,
  onToggleMute,
  onToggleTouch,
  onToggleMap,
  onToggleSettings,
  onZoomIn,
  onZoomOut,
  onToggleCameraMode,
  onJumpWaypoint,
  onCompanionPrimary,
  onCompanionRest,
  onCompanionRoar,
  onRespawnEncounter,
}) => {
  return (
    <div className="safe-inset pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* TITLE OVERLAY — Upper sky negative space leaves Kael & courtyard unobstructed */}
      {hud.phase === 'title' && (
        <div className="pointer-events-none flex h-full w-full flex-col items-center justify-between px-6 py-8 sm:py-10">
          <div className="flex flex-col items-center text-center">
            {/* Bespoke dark-fantasy crest emblem */}
            <svg
              width="48"
              height="36"
              viewBox="0 0 48 36"
              fill="none"
              aria-hidden="true"
              className="mb-2 drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]"
            >
              <path
                d="M24 2L28 15L42 18L28 21L24 34L20 21L6 18L20 15L24 2Z"
                fill="#1d181e"
                stroke="#c99b62"
                strokeWidth="1.4"
              />
              <path d="M24 7L26.2 18L24 29L21.8 18L24 7Z" fill="#c9413b" />
            </svg>

            <h1 className="font-display text-[clamp(2rem,4.8vw,3.6rem)] leading-none font-bold tracking-[0.16em] text-[#f0e9da] drop-shadow-[0_4px_20px_rgba(0,0,0,0.85)]">
              THE ABYSSAL SOUL
            </h1>
            <p className="mt-2 text-[11px] font-semibold tracking-[0.28em] text-[#9bd4ff] uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              Aurelion · Ruined Coast
            </p>

            <div className="pointer-events-auto mt-6 flex flex-col items-center gap-2.5 sm:flex-row">
              <button
                type="button"
                data-coop-open="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenCoopLobby();
                }}
                className="font-display inline-flex cursor-pointer items-center gap-2.5 border border-[#c99b62]/70 bg-[#18141a]/88 px-8 py-3 text-sm font-semibold tracking-[0.2em] text-[#f4ede0] uppercase shadow-[0_8px_28px_rgba(0,0,0,0.55)] transition-colors hover:border-[#c9413b] hover:bg-[#5f1c21]"
              >
                <Users className="h-4 w-4" />
                3-Player Co-op
              </button>

              <button
                type="button"
                data-preview="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenPreview();
                }}
                className="inline-flex cursor-pointer items-center gap-2 border border-[#c8bba4]/35 bg-[#12161f]/84 px-5 py-3 text-xs font-semibold tracking-[0.16em] text-[#e6dfd1] uppercase shadow-[0_8px_24px_rgba(0,0,0,0.48)] transition-colors hover:border-[#c99b62]/75 hover:text-[#f5ede0]"
              >
                <User className="h-3.5 w-3.5" />
                Hero Preview
              </button>

              <PWAInstallButton variant="title" />
            </div>
          </div>

          <p className="max-w-full truncate bg-[#0d111a]/65 px-4 py-1.5 text-[11px] tracking-[0.14em] text-[#e8dfd0] uppercase shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
            <span className="hidden sm:inline">Exactly 3 Human Players · Create or Join Private Room to Begin</span>
            <span className="sm:hidden">3-Player Co-op · Tap to Join Party</span>
          </p>
        </div>
      )}

      {/* PLAYING HUD — Ultra-clean perimeter corner clusters keeping >= 90% viewport clear */}
      {hud.phase === 'playing' && (
        <>
          <div className="flex w-full items-start justify-between p-4 sm:p-5">
            {/* Subtle unboxed world area caption + compact Hero Combat Vitals */}
            <div className="flex min-w-0 flex-col gap-1.5 pr-2 text-left drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
              <div className="font-display truncate text-xs font-semibold tracking-[0.14em] text-[#f2eadb] uppercase sm:text-sm sm:tracking-[0.16em]">
                {hud.zoneName}
              </div>
              {hud.combat && (
                <div className="flex w-[168px] flex-col gap-1 rounded-sm border border-[#c99b62]/40 bg-[#0e111a]/80 px-2.5 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.55)] sm:w-[205px]">
                  <div className="flex items-center justify-between text-[10px] font-bold tracking-[0.1em] uppercase">
                    <span style={{ color: hud.combat.accentHex }}>{hud.combat.heroName}</span>
                    <span className="text-[#cfc5b0] tabular-nums">
                      {hud.combat.hp}/{hud.combat.maxHp}
                      {hud.combat.shield > 0 ? <span className="ml-1 text-[#38bdf8]">+{hud.combat.shield}</span> : null}
                    </span>
                  </div>
                  {/* HP + Shield bar */}
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#24181b]">
                    <div
                      className="h-full transition-[width] duration-100"
                      style={{
                        width: `${Math.min(100, (hud.combat.hp / Math.max(1, hud.combat.maxHp)) * 100)}%`,
                        backgroundColor: '#d94848',
                      }}
                    />
                    {hud.combat.shield > 0 && (
                      <div
                        className="absolute inset-y-0 left-0 bg-[#38bdf8]/65"
                        style={{
                          width: `${Math.min(100, (hud.combat.shield / Math.max(1, hud.combat.maxHp)) * 100)}%`,
                        }}
                      />
                    )}
                  </div>
                  {/* Energy + Ultimate bar */}
                  <div className="flex items-center gap-1.5">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#131a29]">
                      <div
                        className="h-full transition-[width] duration-100"
                        style={{
                          width: `${Math.min(100, (hud.combat.energy / Math.max(1, hud.combat.maxEnergy)) * 100)}%`,
                          backgroundColor: hud.combat.accentHex,
                        }}
                      />
                    </div>
                    <span className="text-[9px] font-bold text-[#67e8f9] tabular-nums">
                      ULT {Math.round((hud.combat.ultimate / Math.max(1, hud.combat.maxUltimate)) * 100)}%
                    </span>
                  </div>
                  {/* Courtyard Encounter Tracker */}
                  <div className="flex items-center justify-between pt-0.5 text-[9px] tracking-[0.08em] text-[#d6cbb7] uppercase">
                    <span className="tabular-nums">
                      Foes {hud.combat.enemiesTotal - hud.combat.enemiesAlive}/{hud.combat.enemiesTotal}
                    </span>
                    {hud.combat.enemiesAlive === 0 && (
                      <button
                        type="button"
                        data-respawn-encounter="true"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onRespawnEncounter();
                        }}
                        className="pointer-events-auto cursor-pointer border border-[#c99b62]/70 bg-[#2a1f16]/95 px-1.5 py-0.5 text-[8px] font-bold text-[#ffe29a] hover:bg-[#3f2c1b]"
                      >
                        Respawn
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Compact square utility icon buttons */}
            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
              {onZoomIn && onZoomOut && hud.cameraMode !== 'overview' && (
                <div className="flex items-center border border-[#c8bba4]/25 bg-[#12161f]/75">
                  <button
                    type="button"
                    tabIndex={-1}
                    data-zoom-in="true"
                    aria-label="Zoom camera in"
                    title="Zoom in (Scroll up)"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onZoomIn();
                    }}
                    className="flex h-9 w-8 cursor-pointer items-center justify-center text-[#e6dfd1] transition-colors hover:bg-[#1e2431] hover:text-[#ffd268]"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    data-zoom-out="true"
                    aria-label="Zoom camera out"
                    title="Zoom out (Scroll down)"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onZoomOut();
                    }}
                    className="flex h-9 w-8 cursor-pointer items-center justify-center border-l border-[#c8bba4]/20 text-[#e6dfd1] transition-colors hover:bg-[#1e2431] hover:text-[#ffd268]"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              {onToggleCameraMode && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-camera-mode-toggle="true"
                  aria-label={hud.cameraMode === 'overview' ? 'Switch to gameplay camera' : 'Switch to world overview'}
                  title="Overview / Gameplay camera (V)"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleCameraMode();
                  }}
                  className={`flex h-9 w-9 cursor-pointer items-center justify-center border bg-[#12161f]/75 text-[#e6dfd1] transition-colors ${
                    hud.cameraMode === 'overview'
                      ? 'border-[#67e8f9] text-[#67e8f9]'
                      : 'border-[#c8bba4]/25 hover:border-[#c99b62]/60'
                  }`}
                >
                  <Eye className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                tabIndex={-1}
                data-map-toggle="true"
                aria-label="Open Aurelion map"
                title="World map (N / Tab)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMap();
                }}
                className={`flex h-9 w-9 cursor-pointer items-center justify-center border bg-[#12161f]/75 text-[#e6dfd1] transition-colors ${
                  hud.kingdomMapOpen
                    ? 'border-[#ffd268] text-[#ffd268]'
                    : 'border-[#c8bba4]/25 hover:border-[#c99b62]/60'
                }`}
              >
                <MapIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label={hud.touchControlsVisible ? 'Hide touch controls' : 'Show touch controls'}
                title="Touch controls"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleTouch();
                }}
                className={`flex h-9 w-9 cursor-pointer items-center justify-center border bg-[#12161f]/75 text-[#e6dfd1] transition-colors ${
                  hud.touchControlsVisible
                    ? 'border-[#c9413b]/80 text-[#f5d8c8]'
                    : 'border-[#c8bba4]/25 hover:border-[#c99b62]/60'
                }`}
              >
                <Gamepad2 className="h-4 w-4" />
              </button>

              {onToggleSettings && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-settings-toggle="true"
                  aria-label="Open settings"
                  title="Settings"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleSettings();
                  }}
                  className={`flex h-9 w-9 cursor-pointer items-center justify-center border bg-[#12161f]/75 text-[#e6dfd1] transition-colors ${
                    settingsOpen
                      ? 'border-[#ffd268] text-[#ffd268]'
                      : 'border-[#c8bba4]/25 hover:border-[#c99b62]/60'
                  }`}
                >
                  <Settings className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                tabIndex={-1}
                aria-label="Reset player to courtyard center"
                title="Reset position (R)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onReset();
                }}
                className="flex h-9 w-9 cursor-pointer items-center justify-center border border-[#c8bba4]/25 bg-[#12161f]/75 text-[#e6dfd1] transition-colors hover:border-[#c99b62]/60"
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                title="Toggle sound (M)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                className="flex h-9 w-9 cursor-pointer items-center justify-center border border-[#c8bba4]/25 bg-[#12161f]/75 text-[#e6dfd1] transition-colors hover:border-[#c99b62]/60"
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause"
                title="Pause (Esc)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                className="flex h-9 w-9 cursor-pointer items-center justify-center border border-[#c8bba4]/25 bg-[#12161f]/75 text-[#e6dfd1] transition-colors hover:border-[#c99b62]/60"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </div>

          {(hud.puzzleMessage || hud.promptLabel || hud.life?.noticeText) && (
            <div className="mb-2 flex flex-col items-center gap-1.5 px-4 [@media(max-height:500px)]:pr-52">
              {hud.life?.noticeText && hud.life.status === 'alive' && (
                <div
                  data-life-notice="true"
                  className="max-w-[300px] border border-[#67e8f9]/55 bg-[#0c1824]/92 px-3 py-1 text-center text-[10.5px] font-semibold tracking-[0.12em] text-[#cffafe] uppercase shadow-[0_6px_24px_rgba(0,0,0,0.65)] sm:max-w-[420px] sm:text-[11px]"
                >
                  {hud.life.noticeText}
                </div>
              )}
              {hud.puzzleMessage && (
                <div className="max-w-[300px] border border-[#c99b62]/60 bg-[#141821]/92 px-3 py-1 text-center text-[10.5px] font-medium tracking-[0.06em] text-[#f5e7cb] shadow-[0_6px_24px_rgba(0,0,0,0.65)] sm:max-w-[420px] sm:text-[11px]">
                  {hud.puzzleMessage}
                </div>
              )}
              {hud.promptLabel && (
                <div className="max-w-[290px] truncate border border-[#c8bba4]/40 bg-[#10141e]/90 px-2.5 py-1 text-[9.5px] tracking-[0.08em] text-[#f0e9da] uppercase shadow-[0_4px_16px_rgba(0,0,0,0.6)] sm:max-w-[390px] sm:px-3 sm:text-[10.5px]">
                  <span className="mr-1.5 border border-[#c99b62]/70 px-1 py-0.5 text-[9px] font-bold text-[#ffd268]">E</span>
                  {hud.promptLabel}
                  {hud.promptHint ? <span className="ml-1.5 hidden text-[#bfb49d] lg:inline">· {hud.promptHint}</span> : null}
                </div>
              )}
            </div>
          )}

          {hud.life && hud.life.status !== 'alive' && (
            <div
              data-death-overlay="true"
              className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-center bg-[#090408]/78 transition-opacity duration-200"
            >
              <p className="font-display text-2xl font-bold tracking-[0.2em] text-[#f87171] uppercase drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)]">
                {hud.life.noticeText ?? 'Fallen'}
              </p>
              <p className="mt-2 text-[11px] font-medium tracking-[0.18em] text-[#e6dfd1]/85 uppercase">
                Returning to {hud.life.activeCheckpointName}
              </p>
            </div>
          )}

          <div className="mb-3 flex flex-col items-center gap-2 px-3">
            {hud.cameraMode === 'overview' && onJumpWaypoint && (
              <div className="pointer-events-auto ml-40 flex max-w-[74vw] flex-wrap items-center justify-center gap-1 border border-[#c99b62]/45 bg-[#0e131e]/90 px-2 py-1.5 shadow-[0_6px_22px_rgba(0,0,0,0.7)]">
                {COASTAL_WAYPOINTS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    data-coastal-jump={wp.id}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onJumpWaypoint(wp.id);
                    }}
                    className="cursor-pointer border border-[#c8bba4]/25 bg-[#151d2e] px-2 py-1 text-[9px] font-semibold tracking-[0.08em] text-[#e8dfd0] uppercase hover:border-[#67e8f9] hover:text-[#67e8f9]"
                  >
                    {wp.name}
                  </button>
                ))}
                <button
                  type="button"
                  data-coastal-jump="coast_village_bridge"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onJumpWaypoint('coast_village_bridge');
                  }}
                  className="cursor-pointer border border-[#c99b62]/55 bg-[#241c13] px-2 py-1 text-[9px] font-semibold tracking-[0.08em] text-[#ffd268] uppercase hover:border-[#ffd268]"
                >
                  Highland Viaduct
                </button>
                {VILLAGE_WAYPOINTS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    data-village-jump={wp.id}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onJumpWaypoint(wp.id);
                    }}
                    className="cursor-pointer border border-[#ff9f43]/35 bg-[#1e1718] px-2 py-1 text-[9px] font-semibold tracking-[0.08em] text-[#f5d5b3] uppercase hover:border-[#ff9f43] hover:text-[#ffd268]"
                  >
                    {wp.name.replace('Village – ', '')}
                  </button>
                ))}
                {SHADOW_FOREST_WAYPOINTS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    data-forest-jump={wp.id}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onJumpWaypoint(wp.id);
                    }}
                    className="cursor-pointer border border-[#6ca07c]/45 bg-[#121f1c] px-2 py-1 text-[9px] font-semibold tracking-[0.08em] text-[#cde5d3] uppercase hover:border-[#a2e0b4] hover:text-white"
                  >
                    {wp.name.replace('Shadow Forest – ', 'SF: ')}
                  </button>
                ))}
                {SF5_WAYPOINTS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    data-sf5-jump={wp.id}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onJumpWaypoint(wp.id);
                    }}
                    className="cursor-pointer border border-[#6ee7a8]/40 bg-[#0f1f1b] px-2 py-1 text-[9px] font-semibold tracking-[0.08em] text-[#b9f5d6] uppercase hover:border-[#6ee7a8] hover:text-white"
                  >
                    {wp.name.replace('Shadow Forest – ', 'SF5: ')}
                  </button>
                ))}
                {CS_WAYPOINTS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    data-cs-jump={wp.id}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onJumpWaypoint(wp.id);
                    }}
                    className={`cursor-pointer border px-2 py-1 text-[9px] font-semibold tracking-[0.08em] uppercase hover:text-white ${
                      wp.region === 3
                        ? 'border-[#e85676]/45 bg-[#221019] text-[#f5bac9] hover:border-[#e85676]'
                        : 'border-[#4ecdc4]/45 bg-[#0e2022] text-[#b2ece8] hover:border-[#4ecdc4]'
                    }`}
                  >
                    {wp.name.replace('Cursed Swamp – ', 'CS: ')}
                  </button>
                ))}
              </div>
            )}
            {/* Compact context-sensitive Byakko ground companion controls (desktop + Android touch) */}
            {hud.companionAction && (
              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  type="button"
                  data-companion="primary"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCompanionPrimary();
                  }}
                  className="cursor-pointer border border-[#c99b62]/45 bg-[#10141e]/86 px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-[#f0e9da] uppercase shadow-[0_4px_14px_rgba(0,0,0,0.55)] transition-colors hover:border-[#4faeff] hover:bg-[#143050]"
                >
                  <span className="mr-1.5 hidden text-[#8ae4ff] sm:inline">F</span>
                  {hud.companionAction}
                </button>
                {hud.companionCanRest && (
                  <button
                    type="button"
                    data-companion="rest"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onCompanionRest();
                    }}
                    className="cursor-pointer border border-[#c99b62]/35 bg-[#10141e]/86 px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-[#e6dfd1] uppercase shadow-[0_4px_14px_rgba(0,0,0,0.55)] transition-colors hover:border-[#4faeff] hover:bg-[#143050]"
                  >
                    <span className="mr-1.5 hidden text-[#8ae4ff] sm:inline">G</span>
                    {hud.companionResting ? 'Follow' : 'Sit'}
                  </button>
                )}
                {hud.companionCanRoar && (
                  <button
                    type="button"
                    data-companion="roar"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onCompanionRoar();
                    }}
                    className="cursor-pointer border border-[#c8bba4]/25 bg-[#10141e]/86 px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-[#dcd3c2] uppercase shadow-[0_4px_14px_rgba(0,0,0,0.55)] transition-colors hover:border-[#4faeff]"
                  >
                    <span className="mr-1.5 hidden text-[#8ae4ff] sm:inline">H</span>
                    Roar
                  </button>
                )}
              </div>
            )}

            {hud.parkour &&
              (hud.parkour.stamina < hud.parkour.maxStamina - 0.5 ||
                hud.parkour.mode === 'cliff_climb' ||
                hud.parkour.mode === 'ledge_hang' ||
                hud.parkour.mode === 'ledge_shimmy' ||
                hud.parkour.mode === 'beam_hang' ||
                hud.parkour.mode === 'rope_swing' ||
                hud.parkour.mode === 'wall_run_left' ||
                hud.parkour.mode === 'wall_run_right' ||
                hud.parkour.mode === 'wall_run_up') && (
                <div className="mb-1.5 flex w-36 flex-col items-center gap-0.5">
                  <div className="h-1.5 w-full overflow-hidden border border-[#c99b62]/50 bg-[#0d111a]/75">
                    <div
                      className="h-full bg-gradient-to-r from-[#b87b3e] to-[#f1d28c] transition-[width] duration-75"
                      style={{
                        width: `${Math.max(
                          0,
                          Math.min(100, (hud.parkour.stamina / Math.max(1, hud.parkour.maxStamina)) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

            {!hud.touchControlsVisible && (
              <span className="max-w-[54vw] truncate bg-[#0d111a]/65 px-3 py-1 text-[9px] tracking-[0.11em] text-[#e5dcce] uppercase shadow-[0_2px_10px_rgba(0,0,0,0.65)] sm:max-w-full sm:text-[10px]">
                <span className="hidden sm:inline">WASD · Space · Shift · C · X · E · J · K</span>
                <span className="sm:hidden">Gamepad icon for controls</span>
              </span>
            )}
          </div>
        </>
      )}

      {/* PAUSED MODAL */}
      {hud.phase === 'paused' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#090c12]/72 p-4">
          <div className="w-full max-w-xs border border-[#c99b62]/45 bg-[#141821] p-7 text-center shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
            <h2 className="font-display text-2xl font-bold tracking-[0.18em] text-[#f0e9da] uppercase">
              Paused
            </h2>
            <p className="mt-1.5 text-xs tracking-[0.1em] text-[#c2b8a3]/80 uppercase">
              {hud.zoneName}
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onResume();
                }}
                className="font-display cursor-pointer border border-[#c99b62]/65 bg-[#5f1c21] py-2.5 text-xs font-semibold tracking-[0.18em] text-[#f4ede0] uppercase transition-colors hover:bg-[#78232a]"
              >
                Resume
              </button>
              {onToggleSettings && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleSettings();
                  }}
                  className="cursor-pointer border border-[#c8bba4]/25 bg-[#1e2431] py-2.5 text-xs font-medium tracking-[0.14em] text-[#e6dfd1] uppercase transition-colors hover:border-[#c99b62]/55"
                >
                  Settings
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onReset();
                  onResume();
                }}
                className="cursor-pointer border border-[#c8bba4]/25 bg-[#1e2431] py-2.5 text-xs font-medium tracking-[0.14em] text-[#e6dfd1] uppercase transition-colors hover:border-[#c99b62]/55"
              >
                Reset Position
              </button>
              <PWAInstallButton variant="pause" />
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTitle();
                }}
                className="cursor-pointer border border-transparent py-2 text-xs font-medium tracking-[0.14em] text-[#b9b09d] uppercase transition-colors hover:text-[#f0e9da]"
              >
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
