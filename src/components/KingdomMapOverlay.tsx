import React, { useState } from 'react';
import { Compass, MapPin, Navigation, X } from 'lucide-react';
import { KINGDOM_MAP_NODES, KINGDOM_STAGES } from '../game/kingdomLayout';
import {
  AURELION_LOCATIONS,
  AURELION_PUZZLE_CATALOG,
  AURELION_ROUTES,
  type AurelionLocationDef,
} from '../game/aurelion/worldRegistry';
import type { HudSnapshot } from '../game/types';

interface KingdomMapOverlayProps {
  open: boolean;
  onClose: () => void;
  currentStage: number;
  completedStage: number;
  objective: string;
  npcsHelped: number;
  enemiesCleared: number;
  enemiesTotal: number;
  shardsCollected: number;
  shardsTotal: number;
  zoneName: string;
  playerPos?: { x: number; z: number };
  aurelion?: HudSnapshot['aurelion'];
  onFastTravel?: (waystoneId: string) => void;
}

// Legacy Vareth prototype coordinate mapping
function toMapX(x: number): number {
  return ((x + 245) / 412) * 390 + 15;
}
function toMapY(z: number): number {
  return ((z + 345) / 415) * 340 + 20;
}

// Aurelion 7.2 x 7.2 km (-3600..+3600) coordinate mapping into SVG viewBox (0..440 x 0..380)
function toAtlasX(x: number): number {
  return ((x + 3200) / 6400) * 396 + 22;
}
function toAtlasY(z: number): number {
  return ((z + 3100) / 6400) * 336 + 22;
}

const VARETH_ROUTES: Array<[string, string]> = [
  ['mn_entrance', 'mn_res'],
  ['mn_res', 'mn_lib'],
  ['mn_lib', 'mn_mkt'],
  ['mn_mkt', 'mn_hosp'],
  ['mn_hosp', 'mn_cath'],
  ['mn_cath', 'mn_noble'],
  ['mn_noble', 'mn_plains'],
  ['mn_plains', 'mn_ruins'],
  ['mn_plains', 'mn_alder'],
  ['mn_alder', 'mn_briar'],
  ['mn_briar', 'mn_bridge'],
  ['mn_bridge', 'mn_obs'],
  ['mn_obs', 'mn_barracks'],
  ['mn_barracks', 'mn_fort'],
  ['mn_fort', 'mn_ruined'],
  ['mn_ruined', 'mn_prison'],
  ['mn_prison', 'mn_catacombs'],
  ['mn_catacombs', 'mn_palace'],
];

const STATUS_BADGE: Record<AurelionLocationDef['status'], { label: string; color: string }> = {
  playable: { label: 'Playable', color: '#67b89c' },
  prototype: { label: 'Prototype', color: '#ffd268' },
  planned: { label: 'Planned', color: '#8b95aa' },
};

export const KingdomMapOverlay: React.FC<KingdomMapOverlayProps> = ({
  open,
  onClose,
  currentStage,
  completedStage,
  objective,
  npcsHelped,
  enemiesCleared,
  enemiesTotal,
  shardsCollected,
  shardsTotal,
  zoneName,
  playerPos,
  aurelion,
  onFastTravel,
}) => {
  const [tab, setTab] = useState<'atlas' | 'capital'>('atlas');
  const [selectedLocId, setSelectedLocId] = useState<string>('forgotten_village');

  if (!open) return null;

  const nodeById = new Map(KINGDOM_MAP_NODES.map((n) => [n.id, n]));
  const locById = new Map(AURELION_LOCATIONS.map((l) => [l.id, l]));
  const selectedLoc = locById.get(selectedLocId as AurelionLocationDef['id']) ?? AURELION_LOCATIONS[1];
  const discovered = new Set(aurelion?.discoveredWaystones ?? []);
  const selectedUnlocked = discovered.has(selectedLoc.waystone.id);

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#070a11]/86 p-2 sm:p-5">
      <div className="relative flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden border border-[#c99b62]/55 bg-[#10141e] shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c99b62]/25 px-4 py-2.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Compass className="h-4 w-4 text-[#ffd268]" />
            <div>
              <h2 className="font-display text-sm font-bold tracking-[0.16em] text-[#f2eadb] uppercase sm:text-base">
                {tab === 'atlas' ? 'Aurelion Atlas · 7.2 × 7.2 km' : 'Capital Core · Vareth Prototype'}
              </h2>
              <p className="text-[10px] tracking-[0.08em] text-[#bfb5a0] uppercase">
                {tab === 'atlas'
                  ? `Cell ${aurelion?.activeCellKey ?? '12_12'} · ${aurelion?.regionName ?? zoneName} · Playable Puzzles ${(aurelion?.rcPuzzlesSolved ?? 0) + (aurelion?.villagePuzzlesSolved ?? 0)}/12 (${AURELION_PUZZLE_CATALOG.length} total)`
                  : `Stage ${currentStage}/${KINGDOM_STAGES.length} · ${zoneName}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('atlas')}
              className={`cursor-pointer border px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase ${
                tab === 'atlas'
                  ? 'border-[#ffd268] bg-[#2a2114] text-[#ffe59c]'
                  : 'border-[#c8bba4]/25 text-[#bfb5a0] hover:border-[#c99b62]/60'
              }`}
            >
              Aurelion Atlas
            </button>
            <button
              type="button"
              onClick={() => setTab('capital')}
              className={`cursor-pointer border px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase ${
                tab === 'capital'
                  ? 'border-[#ffd268] bg-[#2a2114] text-[#ffe59c]'
                  : 'border-[#c8bba4]/25 text-[#bfb5a0] hover:border-[#c99b62]/60'
              }`}
            >
              Capital Core
            </button>
            <button
              type="button"
              aria-label="Close map"
              onClick={onClose}
              className="ml-1 flex h-8 w-8 cursor-pointer items-center justify-center border border-[#c8bba4]/30 text-[#e8dfd0] transition-colors hover:border-[#c99b62] hover:text-[#ffd268]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {tab === 'atlas' ? (
          <div className="flex flex-1 flex-col gap-3 overflow-auto bg-[radial-gradient(circle_at_50%_40%,#192234_0%,#0c1018_75%)] p-3 md:flex-row sm:p-4">
            <svg
              viewBox="0 0 440 380"
              className="mx-auto w-full max-w-[540px] flex-1 select-none"
              role="img"
              aria-label="Aurelion 7.2 km regional atlas"
            >
              {/* Subtle 300m grid reference */}
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <g key={i} opacity={0.14}>
                  <line x1={22 + i * 79} y1={20} x2={22 + i * 79} y2={358} stroke="#8da0bf" strokeWidth="0.7" />
                  <line x1={22} y1={22 + i * 67} x2={418} y2={22 + i * 67} stroke="#8da0bf" strokeWidth="0.7" />
                </g>
              ))}

              {/* Connecting Routes */}
              {AURELION_ROUTES.map((rt) => {
                const a = locById.get(rt.from);
                const b = locById.get(rt.to);
                if (!a || !b) return null;
                const isUnder = rt.kind === 'underground';
                const isStory = rt.kind === 'story_gate';
                return (
                  <line
                    key={rt.id}
                    x1={toAtlasX(a.centerX)}
                    y1={toAtlasY(a.centerZ)}
                    x2={toAtlasX(b.centerX)}
                    y2={toAtlasY(b.centerZ)}
                    stroke={isUnder ? '#38bdf8' : isStory ? '#a78bfa' : rt.kind === 'shortcut' ? '#67b89c' : '#c99b62'}
                    strokeWidth={isStory ? 2.2 : 1.4}
                    strokeDasharray={isUnder ? '3 3' : rt.kind === 'shortcut' || rt.kind === 'trail' ? '5 3' : undefined}
                    opacity={isUnder ? 0.55 : 0.72}
                  />
                );
              })}

              {/* 10 Major Locations */}
              {AURELION_LOCATIONS.map((loc) => {
                const mx = toAtlasX(loc.centerX);
                const my = toAtlasY(loc.centerZ);
                const isSel = selectedLoc.id === loc.id;
                const hasWs = discovered.has(loc.waystone.id);
                const stColor = STATUS_BADGE[loc.status].color;
                return (
                  <g
                    key={loc.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedLocId(loc.id)}
                  >
                    <circle
                      cx={mx}
                      cy={my}
                      r={isSel ? 13 : 9.5}
                      fill={loc.status === 'planned' ? '#171d2c' : '#241e18'}
                      stroke={isSel ? '#ffe59c' : stColor}
                      strokeWidth={isSel ? 2.4 : 1.5}
                      strokeDasharray={loc.status === 'planned' ? '2 2' : undefined}
                    />
                    <circle cx={mx} cy={my} r={hasWs ? 3.5 : 2.2} fill={hasWs ? '#ffd268' : stColor} />
                    <text
                      x={mx}
                      y={
                        my +
                        (loc.id === 'forgotten_village'
                          ? 25
                          : loc.id === 'ruined_courtyard'
                            ? 20
                            : loc.id === 'hollowed_cisterns'
                              ? -17
                              : loc.id === 'aurelion_capital'
                                ? 21
                                : 18)
                      }
                      textAnchor="middle"
                      fontSize="8"
                      fill={isSel ? '#ffe59c' : '#e7e0d2'}
                      className="font-sans font-semibold"
                    >
                      {loc.order}. {loc.name.split('&')[0].trim()}
                    </text>
                  </g>
                );
              })}

              {/* Live Player Marker */}
              {playerPos && (
                <circle
                  cx={toAtlasX(playerPos.x)}
                  cy={toAtlasY(playerPos.z)}
                  r="4.5"
                  fill="#ff564a"
                  stroke="#fff7ea"
                  strokeWidth="1.6"
                />
              )}
            </svg>

            {/* Right-hand Location Inspector & Waystone Fast-Travel */}
            <div className="flex w-full shrink-0 flex-col justify-between gap-1.5 overflow-y-auto border border-[#c99b62]/25 bg-[#0c111b]/95 p-2 md:w-64">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[8.5px] font-bold tracking-[0.14em] text-[#ffd268] uppercase">
                    Region #{selectedLoc.order}
                  </span>
                  <span
                    className="border px-1.5 py-0.5 text-[8.5px] font-bold tracking-wider uppercase"
                    style={{
                      color: STATUS_BADGE[selectedLoc.status].color,
                      borderColor: STATUS_BADGE[selectedLoc.status].color,
                    }}
                  >
                    {STATUS_BADGE[selectedLoc.status].label}
                  </span>
                </div>
                <h3 className="mt-0.5 font-display text-[13px] font-bold text-[#f3ecde]">
                  {selectedLoc.name}
                </h3>
                <p className="text-[9.5px] text-[#bfb5a0]">{selectedLoc.subtitle}</p>
                <p className="mt-0.5 text-[10px] leading-snug text-[#dfd8c8]">{selectedLoc.summary}</p>

                <div className="mt-1.5 grid grid-cols-2 gap-1 text-[9.5px] text-[#c7beab]">
                  <div className="border border-[#c99b62]/15 bg-[#121826] px-1.5 py-0.5">
                    Puzzles: <strong className="text-[#f4ecdc]">{selectedLoc.puzzleCount}</strong>
                  </div>
                  <div className="border border-[#c99b62]/15 bg-[#121826] px-1.5 py-0.5">
                    Elev: <strong className="text-[#f4ecdc]">{selectedLoc.minY}..{selectedLoc.maxY}m</strong>
                  </div>
                </div>

                {selectedLoc.id === 'ruined_courtyard' && aurelion && (
                  <div className="mt-1 border border-[#ff8a38]/40 bg-[#231710] px-2 py-1 text-[9px] leading-snug text-[#f5dcc6]">
                    <div className="font-bold tracking-wider uppercase">
                      South Gatehouse · 6 Sections
                    </div>
                    <div>
                      Puzzles: <strong>{aurelion.rcPuzzlesSolved}/6</strong> · Relics: <strong>{aurelion.rcRelicsFound}/3</strong> · Tablets: <strong>{aurelion.rcTabletsFound}/3</strong>
                    </div>
                    <div className="text-[#dfc2a8]">
                      NPCs: <strong>{aurelion.rcNpcsMet}/3</strong> · Crypt: <strong>{aurelion.rcCryptUnlocked ? 'Open' : 'Sealed'}</strong>
                    </div>
                  </div>
                )}

                {selectedLoc.id === 'forgotten_village' && aurelion && (
                  <div className="mt-1 border border-[#67b89c]/35 bg-[#102022] px-2 py-1 text-[9px] leading-snug text-[#cceee3]">
                    <div className="font-bold tracking-wider uppercase">
                      Hollowspring Shelter · Tier {aurelion.shelterTier}/4
                    </div>
                    <div>
                      Survivors: <strong>{aurelion.survivors}/{aurelion.maxSurvivors}</strong> · Puzzles: <strong>{aurelion.villagePuzzlesSolved}/6</strong>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1 border-t border-[#c99b62]/15 pt-1.5">
                <div className="flex items-center gap-1.5 text-[9.5px] text-[#cfc5b0]">
                  <MapPin className="h-3 w-3 shrink-0 text-[#ffd268]" />
                  <span className="truncate">{selectedLoc.waystone.name}</span>
                </div>
                {onFastTravel && selectedUnlocked && selectedLoc.status !== 'planned' ? (
                  <button
                    type="button"
                    data-waystone-travel={selectedLoc.waystone.id}
                    onClick={() => onFastTravel(selectedLoc.waystone.id)}
                    className="flex w-full cursor-pointer items-center justify-center gap-1.5 border border-[#ffd268]/70 bg-[#3a2c12] px-3 py-1.5 text-[9.5px] font-bold tracking-[0.12em] text-[#ffe9a8] uppercase hover:bg-[#4e3b17]"
                  >
                    <Navigation className="h-3 w-3" />
                    Fast Travel
                  </button>
                ) : (
                  <div className="border border-[#c8bba4]/20 bg-[#121722] px-2 py-1 text-center text-[9.5px] text-[#98a1b3]">
                    {selectedLoc.status === 'planned'
                      ? 'Planned blueprint territory (not yet built)'
                      : 'Discover Waystone on foot to unlock'}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="relative flex-1 overflow-auto bg-[radial-gradient(circle_at_50%_40%,#192234_0%,#0c1018_75%)] p-3 sm:p-4">
            <svg
              viewBox="0 0 420 380"
              className="mx-auto w-full max-w-[600px] select-none"
              role="img"
              aria-label="Vareth kingdom map schematic"
            >
              {VARETH_ROUTES.map(([aId, bId]) => {
                const a = nodeById.get(aId);
                const b = nodeById.get(bId);
                if (!a || !b) return null;
                const unlocked = !b.stage || b.optional || completedStage >= b.stage - 1;
                return (
                  <line
                    key={`${aId}-${bId}`}
                    x1={toMapX(a.x)}
                    y1={toMapY(a.z)}
                    x2={toMapX(b.x)}
                    y2={toMapY(b.z)}
                    stroke={b.optional ? '#67b89c' : unlocked ? '#c99b62' : '#3a4254'}
                    strokeWidth={b.optional ? 1.2 : 1.7}
                    strokeDasharray={b.optional ? '3 3' : unlocked ? undefined : '4 4'}
                    opacity={unlocked ? 0.85 : 0.45}
                  />
                );
              })}

              {KINGDOM_MAP_NODES.map((n) => {
                const isDone = Boolean(n.stage && completedStage >= n.stage);
                const isCurrent = Boolean(n.stage && currentStage === n.stage);
                const fill = n.optional ? '#2a5f50' : isDone ? '#4f9f6f' : isCurrent ? '#ffd268' : '#262d3d';
                const stroke = isCurrent ? '#fff4cf' : isDone ? '#9de0b5' : n.optional ? '#72cbb0' : '#657089';
                const mx = toMapX(n.x);
                const my = toMapY(n.z);
                return (
                  <g key={n.id}>
                    <circle cx={mx} cy={my} r={isCurrent ? 7.5 : 5.5} fill={fill} stroke={stroke} strokeWidth={isCurrent ? 2 : 1.2} />
                    <text
                      x={mx}
                      y={
                        my +
                        (n.id === 'mn_catacombs' || n.id === 'mn_palace'
                          ? -10
                          : n.id === 'mn_lib'
                            ? -10
                            : n.id === 'mn_hosp'
                              ? 15
                              : n.id === 'mn_prison'
                                ? 14
                                : 13)
                      }
                      textAnchor="middle"
                      fontSize="7.4"
                      fill={isCurrent ? '#ffe59c' : isDone ? '#e5f5e9' : '#c7c0b0'}
                      className="font-sans font-semibold tracking-wide"
                    >
                      {n.stage ? `${n.stage}. ` : ''}{n.label}
                    </text>
                  </g>
                );
              })}

              {playerPos && (
                <circle
                  cx={toMapX(playerPos.x)}
                  cy={toMapY(playerPos.z)}
                  r="4.2"
                  fill="#ff564a"
                  stroke="#fff7ea"
                  strokeWidth="1.6"
                />
              )}
            </svg>
          </div>
        )}

        {/* Bottom Progression Status Footer */}
        <div className="flex flex-col gap-2 border-t border-[#c99b62]/25 bg-[#0c1018] px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0">
            <div className="text-[10px] tracking-[0.12em] text-[#ffd268] uppercase">
              {tab === 'atlas' ? 'Streaming Status' : 'Current Objective'}
            </div>
            <div className="truncate text-xs text-[#f0e9da]">
              {tab === 'atlas'
                ? `Courtyard: ${aurelion?.courtyardLoaded ? 'Loaded' : 'Unloaded'} · Road: ${aurelion?.roadLoaded ? 'Loaded' : 'Unloaded'} · Village: ${aurelion?.villageLoaded ? 'Loaded' : 'Unloaded'} · Shelter T${aurelion?.shelterTier ?? 1} (${aurelion?.survivors ?? 10}/38)`
                : objective}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3 text-[10px] tracking-[0.08em] text-[#cfc5b0] uppercase tabular-nums">
            <span>Shards {shardsCollected}/{shardsTotal}</span>
            <span>Allies {npcsHelped}</span>
            <span>Threats {enemiesCleared}/{enemiesTotal}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
