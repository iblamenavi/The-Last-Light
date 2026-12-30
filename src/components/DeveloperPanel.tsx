import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Compass,
  Navigation,
  RotateCcw,
  Search,
  Shield,
  Wrench,
  X,
} from 'lucide-react';
import {
  DEV_CATEGORIES,
  DEV_REGIONS,
  filterDevLocations,
  type DevLocationCategory,
  type DevLocationMarker,
  type DevRegionName,
} from '../game/devLocations';
import { getHeroDisplayName, PLAYABLE_HERO_IDS } from '../game/characters/heroController';
import type { DevModeState } from '../game/devMode';
import type { GameEngine } from '../game/engine';

interface DeveloperPanelProps {
  engine: GameEngine | null;
  dev: DevModeState;
  onRefresh: () => void;
}

export const DeveloperPanel: React.FC<DeveloperPanelProps> = ({
  engine,
  dev,
  onRefresh,
}) => {
  const [tab, setTab] = useState<'tools' | 'teleport'>('tools');
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState<DevRegionName | 'All'>('All');
  const [category, setCategory] = useState<DevLocationCategory | 'All'>('All');

  const tel = engine ? engine.getDevLiveTelemetry() : null;
  const filtered = useMemo(
    () => filterDevLocations(query, region, category),
    [query, region, category]
  );

  if (!engine) return null;

  const toggle = (
    flag:
      | 'noFallMode'
      | 'godMode'
      | 'freeFly'
      | 'freeCamera'
      | 'showMarkers'
      | 'showColliders'
      | 'showNpcMarkers'
      | 'disableFog'
      | 'minimapVisible'
  ) => {
    engine.toggleDevFlag(flag);
    onRefresh();
  };

  const handleTeleport = (loc: DevLocationMarker) => {
    engine.teleportToLocation(loc);
    onRefresh();
  };

  const altActive = dev.freeFly || dev.freeCamera;

  return (
    <>
      {/* Discreet corner DEV button (visible on mobile & desktop in Dev Mode) */}
      <button
        type="button"
        data-dev-button="true"
        tabIndex={-1}
        aria-label="Toggle developer mode panel"
        onClick={(e) => {
          e.currentTarget.blur();
          engine.toggleDevPanel();
          onRefresh();
        }}
        className={`pointer-events-auto fixed top-16 right-4 z-30 flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 text-[10px] font-bold tracking-[0.14em] uppercase shadow-[0_4px_14px_rgba(0,0,0,0.65)] transition-colors sm:top-[68px] sm:right-5 ${
          dev.panelOpen || dev.noFallMode || dev.freeFly || dev.freeCamera || dev.godMode
            ? 'border-[#ffd268] bg-[#3b2c12]/90 text-[#ffe89e]'
            : 'border-[#c8bba4]/35 bg-[#10151f]/80 text-[#dfd6c4] hover:border-[#ffd268]/70'
        }`}
      >
        <Wrench className="h-3 w-3" />
        DEV
      </button>

      {/* Mobile Touch Altitude Controls when Free-Fly or Free-Camera is active */}
      {altActive && (
        <div className="pointer-events-auto fixed right-4 bottom-24 z-25 flex flex-col gap-2 sm:right-5 sm:bottom-20">
          <div className="bg-[#0d121d]/85 px-2 py-0.5 text-center text-[9px] font-bold tracking-[0.1em] text-[#ffd268] uppercase">
            {dev.freeCamera ? 'Free-Cam' : 'Free-Fly'}
          </div>
          <button
            type="button"
            data-dev-up="true"
            onPointerDown={() => engine.setDevVertical(1)}
            onPointerUp={() => engine.setDevVertical(0)}
            onPointerLeave={() => engine.setDevVertical(0)}
            onPointerCancel={() => engine.setDevVertical(0)}
            className="flex h-11 w-11 cursor-pointer items-center justify-center border border-[#ffd268]/60 bg-[#141b29]/90 text-[#ffe89e] active:bg-[#4c3812]"
            aria-label="Ascend"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
          <button
            type="button"
            data-dev-down="true"
            onPointerDown={() => engine.setDevVertical(-1)}
            onPointerUp={() => engine.setDevVertical(0)}
            onPointerLeave={() => engine.setDevVertical(0)}
            onPointerCancel={() => engine.setDevVertical(0)}
            className="flex h-11 w-11 cursor-pointer items-center justify-center border border-[#ffd268]/60 bg-[#141b29]/90 text-[#ffe89e] active:bg-[#4c3812]"
            aria-label="Descend"
          >
            <ArrowDown className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Compact Collapsible Developer Drawer */}
      {dev.panelOpen && (
        <div
          data-dev-panel="true"
          className="pointer-events-auto fixed top-24 right-3 z-40 flex max-h-[72vh] w-[min(340px,calc(100vw-24px))] flex-col overflow-hidden border border-[#c99b62]/60 bg-[#0e131e]/96 text-[#ebe3d4] shadow-[0_20px_60px_rgba(0,0,0,0.85)] sm:right-5"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#c99b62]/25 px-3 py-2">
            <div className="flex items-center gap-1.5">
              <Wrench className="h-3.5 w-3.5 text-[#ffd268]" />
              <span className="font-display text-xs font-bold tracking-[0.14em] uppercase">
                Developer Mode
              </span>
            </div>
            <button
              type="button"
              aria-label="Close developer panel"
              onClick={() => {
                engine.toggleDevPanel();
                onRefresh();
              }}
              className="flex h-6 w-6 cursor-pointer items-center justify-center border border-[#c8bba4]/25 text-[#d7cebd] hover:border-[#ffd268] hover:text-[#ffd268]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Live Readout Strip */}
          {tel && (
            <div className="border-b border-[#c99b62]/15 bg-[#0a0e16] px-3 py-1.5 text-[10px] leading-snug text-[#cbc2ae]">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold text-[#f3ead9]">{tel.zone}</span>
                <span className="shrink-0 font-mono text-[#ffd268]">
                  {tel.x.toFixed(1)}, {tel.y.toFixed(1)}, {tel.z.toFixed(1)}
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[9px] text-[#a7a08e]">
                <span className="truncate">CP: {tel.nearestCheckpoint.name}</span>
                {tel.preventedFalls > 0 && (
                  <span className="text-[#72e39a]">Falls saved: {tel.preventedFalls}</span>
                )}
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className="grid grid-cols-2 border-b border-[#c99b62]/20 text-[10px] font-bold tracking-[0.12em] uppercase">
            <button
              type="button"
              data-dev-tab="tools"
              onClick={() => setTab('tools')}
              className={`flex cursor-pointer items-center justify-center gap-1 py-2 ${
                tab === 'tools'
                  ? 'border-b-2 border-[#ffd268] bg-[#182032] text-[#ffd268]'
                  : 'text-[#bfb6a2] hover:text-[#f2eadb]'
              }`}
            >
              <Shield className="h-3 w-3" />
              Tools
            </button>
            <button
              type="button"
              data-dev-tab="teleport"
              onClick={() => setTab('teleport')}
              className={`flex cursor-pointer items-center justify-center gap-1 py-2 ${
                tab === 'teleport'
                  ? 'border-b-2 border-[#ffd268] bg-[#182032] text-[#ffd268]'
                  : 'text-[#bfb6a2] hover:text-[#f2eadb]'
              }`}
            >
              <Navigation className="h-3 w-3" />
              Teleport ({filtered.length})
            </button>
          </div>

          {/* TOOLS TAB */}
          {tab === 'tools' && (
            <div className="flex-1 overflow-y-auto p-3">
              <div className="grid grid-cols-2 gap-1.5 text-[10px] font-semibold tracking-[0.06em] uppercase">
                <ToggleBtn label="No-Fall Mode" active={dev.noFallMode} dataKey="no-fall" onClick={() => toggle('noFallMode')} />
                <ToggleBtn label="God Mode" active={dev.godMode} dataKey="god-mode" onClick={() => toggle('godMode')} />
                <ToggleBtn label="Free-Fly" active={dev.freeFly} dataKey="free-fly" onClick={() => toggle('freeFly')} />
                <ToggleBtn label="Free-Camera" active={dev.freeCamera} dataKey="free-cam" onClick={() => toggle('freeCamera')} />
                <ToggleBtn label="Minimap" active={dev.minimapVisible} dataKey="minimap" onClick={() => toggle('minimapVisible')} />
                <ToggleBtn label="Markers" active={dev.showMarkers} dataKey="markers" onClick={() => toggle('showMarkers')} />
                <ToggleBtn label="Colliders" active={dev.showColliders} dataKey="colliders" onClick={() => toggle('showColliders')} />
                <ToggleBtn label="NPC / Enemy" active={dev.showNpcMarkers} dataKey="npcs" onClick={() => toggle('showNpcMarkers')} />
                <ToggleBtn label="Fog Off" active={dev.disableFog} dataKey="fog-off" onClick={() => toggle('disableFog')} />
                <button
                  type="button"
                  onClick={() => {
                    engine.toggleDevFlag('minimapExpanded');
                    onRefresh();
                  }}
                  className="flex cursor-pointer items-center justify-center gap-1 border border-[#c99b62]/45 bg-[#192132] px-2 py-2 text-[#ffd268] hover:bg-[#27324b]"
                >
                  <Compass className="h-3 w-3" />
                  Full Map
                </button>
              </div>

              {/* Aurelion Coastal World Quick-Jump (Dev Only) */}
              <div className="mt-3 border-t border-[#c99b62]/15 pt-2.5">
                <div className="text-[10px] font-semibold tracking-[0.08em] text-[#d7cebd] uppercase">
                  Aurelion Coastal Landmarks
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-1 text-[9px] font-semibold uppercase">
                  {[
                    { id: 'landing', label: 'Moonlit Landing' },
                    { id: 'keep', label: 'Crownwall Keep' },
                    { id: 'docks', label: 'Shipwreck Cove' },
                    { id: 'hamlet', label: 'Crimson Ridge' },
                    { id: 'grotto', label: 'Tidal Grotto' },
                    { id: 'seastack', label: 'Sea Stack Spire' },
                  ].map((pt) => (
                    <button
                      key={pt.id}
                      type="button"
                      data-aurelion-jump={pt.id}
                      onClick={() => {
                        engine.teleportCoastalWaypoint(pt.id);
                        onRefresh();
                      }}
                      className="cursor-pointer border border-[#67b89c]/45 bg-[#122024] px-1.5 py-1.5 text-[#c7f2e3] hover:border-[#67b89c]"
                    >
                      {pt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dev-Only Hero Testing Switcher (NOT multiplayer) */}
              <div className="mt-3 border-t border-[#c99b62]/15 pt-2.5">
                <div className="text-[10px] font-semibold tracking-[0.08em] text-[#d7cebd] uppercase">
                  Test Hero (Dev Only)
                </div>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-[10px] font-semibold uppercase">
                  {PLAYABLE_HERO_IDS.map((hid) => {
                    const active = engine.getActiveHeroId() === hid;
                    return (
                      <button
                        key={hid}
                        type="button"
                        data-dev-hero={hid}
                        onClick={() => {
                          engine.switchDevHero(hid);
                          onRefresh();
                        }}
                        className={`cursor-pointer border px-1.5 py-1.5 text-center transition-colors ${
                          active
                            ? 'border-[#ffd268] bg-[#3f3112] text-[#ffeaa3]'
                            : 'border-[#c8bba4]/22 bg-[#141b29] text-[#cfc6b4] hover:border-[#c99b62]/55'
                        }`}
                      >
                        {hid === 'mota' ? 'Mota' : getHeroDisplayName(hid).split(' ')[0]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Speed Multiplier */}
              <div className="mt-3 border-t border-[#c99b62]/15 pt-2.5">
                <div className="flex items-center justify-between text-[10px] text-[#d7cebd] uppercase">
                  <span>Move / Fly Speed</span>
                  <span className="font-mono text-[#ffd268]">{dev.speedMultiplier.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={4.0}
                  step={0.1}
                  value={dev.speedMultiplier}
                  onChange={(e) => {
                    engine.setDevSpeed(parseFloat(e.target.value));
                    onRefresh();
                  }}
                  className="mt-1.5 w-full accent-[#ffd268]"
                />
              </div>

              {/* Actions */}
              <div className="mt-3 flex gap-2 border-t border-[#c99b62]/15 pt-2.5">
                <button
                  type="button"
                  disabled={!dev.previousPosition}
                  onClick={() => {
                    engine.teleportBack();
                    onRefresh();
                  }}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-1 border border-[#c8bba4]/30 bg-[#182030] py-1.5 text-[10px] uppercase disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <RotateCcw className="h-3 w-3" />
                  Prev Pos
                </button>
                <button
                  type="button"
                  data-dev-disable="true"
                  onClick={() => {
                    engine.disableDevMode();
                    onRefresh();
                  }}
                  className="flex-1 cursor-pointer border border-[#c9413b]/60 bg-[#4a181c] py-1.5 text-[10px] font-semibold text-[#ffd9d5] uppercase hover:bg-[#662228]"
                >
                  Disable All
                </button>
              </div>
              <p className="mt-2 text-[9px] leading-tight text-[#9d9582]">
                Free-Fly / Free-Cam: drag to look · WASD/joystick move · Space/C or touch ▲/▼ altitude.
              </p>
            </div>
          )}

          {/* TELEPORT TAB */}
          {tab === 'teleport' && (
            <div className="flex flex-1 flex-col overflow-hidden p-2.5">
              <div className="relative">
                <Search className="absolute top-2 left-2 h-3.5 w-3.5 text-[#a79f8d]" />
                <input
                  type="text"
                  data-dev-search="true"
                  placeholder="Search city, dungeon, interior..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="w-full border border-[#c99b62]/35 bg-[#0a0f18] py-1.5 pr-2 pl-7 text-xs text-[#f0e9da] outline-none focus:border-[#ffd268]"
                />
              </div>

              <div className="mt-2 flex gap-1.5">
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value as DevRegionName | 'All')}
                  className="flex-1 border border-[#c8bba4]/25 bg-[#121826] px-1.5 py-1 text-[10px] text-[#e6dfd1]"
                >
                  <option value="All">All Regions</option>
                  {DEV_REGIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as DevLocationCategory | 'All')}
                  className="flex-1 border border-[#c8bba4]/25 bg-[#121826] px-1.5 py-1 text-[10px] text-[#e6dfd1]"
                >
                  <option value="All">All Types</option>
                  {DEV_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              {dev.previousPosition && (
                <button
                  type="button"
                  onClick={() => {
                    engine.teleportBack();
                    onRefresh();
                  }}
                  className="mt-2 flex cursor-pointer items-center justify-center gap-1 border border-[#c99b62]/45 bg-[#292114] py-1 text-[10px] font-semibold text-[#ffe89e] uppercase hover:bg-[#3f311b]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Return to Previous Position
                </button>
              )}

              <div className="mt-2 flex-1 space-y-1 overflow-y-auto pr-1">
                {filtered.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    data-dev-loc={loc.id}
                    onClick={() => handleTeleport(loc)}
                    className="flex w-full cursor-pointer items-center justify-between border border-[#c8bba4]/15 bg-[#141a28] px-2.5 py-1.5 text-left transition-colors hover:border-[#ffd268]/65 hover:bg-[#1e273a]"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-[11px] font-medium text-[#f2eadb]">{loc.name}</div>
                      <div className="truncate text-[9px] text-[#a9a18e]">
                        {loc.region} · {loc.category}
                      </div>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#c99b62]" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};

const ToggleBtn: React.FC<{
  label: string;
  active: boolean;
  dataKey: string;
  onClick: () => void;
}> = ({ label, active, dataKey, onClick }) => (
  <button
    type="button"
    data-dev-toggle={dataKey}
    onClick={onClick}
    className={`cursor-pointer border px-2 py-2 text-center transition-colors ${
      active
        ? 'border-[#ffd268] bg-[#3f3112] text-[#ffeaa3]'
        : 'border-[#c8bba4]/22 bg-[#141b29] text-[#cfc6b4] hover:border-[#c99b62]/55'
    }`}
  >
    {label}
  </button>
);
