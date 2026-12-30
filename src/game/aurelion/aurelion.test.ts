import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AURELION_BOSSES,
  AURELION_CELL_SIZE,
  AURELION_GRID_COUNT,
  AURELION_LOCATIONS,
  AURELION_PUZZLE_CATALOG,
  AURELION_ROUTES,
  AURELION_WORLD_BOUNDS,
  getCellCoord,
  getLocationStreamRing,
  pilgrimRoadCenterX,
  SpatialHashGrid,
} from './worldRegistry';
import {
  AURELION_INTERACTABLES,
  findOverlappingVillageBuildings,
  FORGOTTEN_VILLAGE_BUILDINGS,
  sampleAurelionGroundY,
  VILLAGE_DISTRICTS,
} from './forgottenVillageLayout';
import {
  canFastTravelTo,
  createInitialAurelionState,
  discoverWaystoneForLocation,
  getSolvedVillagePuzzleCount,
  triggerAurelionInteraction,
} from './forgottenVillageState';
import {
  COURTYARD_BUILDINGS,
  COURTYARD_INTERACTABLES,
  COURTYARD_NPCS,
  sampleCourtyardGroundY,
} from './ruinedCourtyardLayout';
import {
  applyCourtyardDelta,
  createInitialCourtyardState,
  exportCourtyardDelta,
  getCourtyardCounts,
  triggerCourtyardInteraction,
} from './ruinedCourtyardState';
import {
  ARCHITECTURAL_FAMILIES,
  buildCuratedVillageProps,
  FORGOTTEN_VILLAGE_PATHS,
  getFamilyCounts,
} from './villageArchitecture';

test('Aurelion bounds span 7.2 x 7.2 km divided into 24x24 300m streaming cells', () => {
  const width = AURELION_WORLD_BOUNDS.maxX - AURELION_WORLD_BOUNDS.minX;
  const depth = AURELION_WORLD_BOUNDS.maxZ - AURELION_WORLD_BOUNDS.minZ;
  assert.equal(width, 7200);
  assert.equal(depth, 7200);
  assert.equal(width / AURELION_CELL_SIZE, AURELION_GRID_COUNT);
  assert.equal(getCellCoord(0, 0).key, '12_12');
  assert.equal(getCellCoord(-3600, -3600).key, '0_0');
  assert.equal(getCellCoord(3599, 3599).key, '23_23');
});

test('Aurelion master registry has 10 locations, 63 puzzles (5-6 each), and 7 bosses', () => {
  assert.equal(AURELION_LOCATIONS.length, 10);
  assert.ok(AURELION_ROUTES.length >= 15);
  assert.equal(AURELION_PUZZLE_CATALOG.length, 63);
  assert.equal(AURELION_BOSSES.length, 7);

  for (const loc of AURELION_LOCATIONS) {
    const count = AURELION_PUZZLE_CATALOG.filter((p) => p.locationId === loc.id).length;
    assert.ok(count >= 5 && count <= 6, `${loc.name} must have 5-6 puzzles, got ${count}`);
  }
  const legendCount = AURELION_PUZZLE_CATALOG.filter((p) => p.locationId === 'legendary').length;
  assert.equal(legendCount, 6);

  const finalBoss = AURELION_BOSSES.find((b) => b.tier === 'regional_boss');
  assert.equal(finalBoss?.phases, 3);
});

test('Distance-based streaming ring classifies active, mid, and far territories', () => {
  const village = AURELION_LOCATIONS.find((l) => l.id === 'forgotten_village')!;
  const citadel = AURELION_LOCATIONS.find((l) => l.id === 'shattered_citadel')!;
  assert.equal(getLocationStreamRing(village, -450, 2450), 'active');
  assert.equal(getLocationStreamRing(citadel, -450, 2450), 'far');

  const grid = new SpatialHashGrid<string>(300);
  grid.insertBox(-500, -400, 2400, 2500, 'fv_shelter');
  grid.insertBox(1800, 1900, -1300, -1200, 'iq_crane');
  assert.deepEqual(grid.queryRadius(-450, 2450, 100), ['fv_shelter']);
  assert.deepEqual(grid.queryRadius(1850, -1250, 100), ['iq_crane']);
});

test('Forgotten Village has exactly 48 varied, non-overlapping, purposeful buildings across 6 districts', () => {
  assert.equal(VILLAGE_DISTRICTS.length, 6);
  assert.equal(FORGOTTEN_VILLAGE_BUILDINGS.length, 48);

  const overlaps = findOverlappingVillageBuildings();
  assert.deepEqual(overlaps, [], `Unexpected overlapping village buildings: ${JSON.stringify(overlaps)}`);

  for (const d of VILLAGE_DISTRICTS) {
    const count = FORGOTTEN_VILLAGE_BUILDINGS.filter((b) => b.district === d.id).length;
    assert.equal(count, d.count, `District ${d.name} expected ${d.count} buildings, got ${count}`);
  }

  for (const b of FORGOTTEN_VILLAGE_BUILDINGS) {
    assert.ok(b.purpose.trim().length > 10, `Building ${b.id} must have a meaningful purpose`);
  }
});

test('Terrain sampler preserves legacy Vareth box and provides continuous Pilgrim Road heights', () => {
  assert.equal(sampleAurelionGroundY(0, 0, 4.5), null);
  assert.equal(sampleAurelionGroundY(0, 0, -250), null);

  const startY = sampleAurelionGroundY(pilgrimRoadCenterX(80), 5, 80);
  const midY = sampleAurelionGroundY(pilgrimRoadCenterX(1150), 5, 1150);
  const endY = sampleAurelionGroundY(pilgrimRoadCenterX(2110), 15, 2110);
  assert.ok(startY !== null && midY !== null && endY !== null);
  assert.ok(midY > startY && endY > midY, 'Road should climb smoothly from City Entrance to Gateward');

  assert.equal(sampleAurelionGroundY(-490, -35, 2738), -35);
});

test('Forgotten Village rescues evolve Shelter Tier 1->4 (10->38) and all 6 puzzles solve cleanly', () => {
  const st = createInitialAurelionState();
  assert.equal(st.survivors, 10);
  assert.equal(st.shelterTier, 1);
  assert.equal(canFastTravelTo(st, 'ws_starspire'), false);
  assert.equal(discoverWaystoneForLocation(st, 'starspire_observatory'), true);
  assert.equal(canFastTravelTo(st, 'ws_starspire'), true);

  // Rescues lift 10 -> 18 (T2) -> 24 (T2/T3) -> 30 (T3) -> 38 (T4)
  for (const id of ['res_aw_convoy', 'res_fv_stables', 'res_fv_ironbark', 'res_fv_chapel']) {
    const it = AURELION_INTERACTABLES.find((x) => x.id === id)!;
    assert.equal(triggerAurelionInteraction(st, it).triggered, true);
  }
  assert.equal(st.survivors, 38);
  assert.equal(st.shelterTier, 4);

  // Wrong chime order resets cleanly
  const c2 = AURELION_INTERACTABLES.find((x) => x.id === 'pz_fv_chime_2')!;
  const wrong = triggerAurelionInteraction(st, c2);
  assert.equal(wrong.sound, 'blocked');
  assert.equal(st.chimeOrder.length, 0);

  // Solve all 6 Forgotten Village puzzles in order
  for (const id of [
    'pz_fv_ledger_desk',
    'pz_fv_smuggler_cask',
    'pz_fv_chime_1',
    'pz_fv_chime_2',
    'pz_fv_chime_3',
    'pz_fv_aqueduct_valve',
    'pz_fv_bell_a',
    'pz_fv_bell_b',
    'pz_fv_bell_c',
    'pz_fv_heirloom_1',
    'pz_fv_heirloom_2',
    'pz_fv_heirloom_3',
  ]) {
    const it = AURELION_INTERACTABLES.find((x) => x.id === id)!;
    triggerAurelionInteraction(st, it);
  }
  assert.equal(getSolvedVillagePuzzleCount(st), 6);
});

test('Ruined Courtyard & South Gatehouse has 6 sections, 3 NPCs, preserves legacy Vareth ground, and supports all 6 puzzles + 3-hero co-op', () => {
  assert.equal(COURTYARD_BUILDINGS.length, 6);
  assert.equal(COURTYARD_NPCS.length, 3);

  const playableRc = AURELION_PUZZLE_CATALOG.filter(
    (p) => p.locationId === 'ruined_courtyard' && p.status === 'playable'
  );
  assert.equal(playableRc.length, 6);

  // Legacy Vareth footprint (x: -22..22, z <= 56) must remain null so physics stay untouched
  assert.equal(sampleCourtyardGroundY(0, 0, 4.5), null);
  assert.equal(sampleCourtyardGroundY(18, 0, 40), null);
  // Outer expansion apron & elevated Belfry & subterranean Sunken Crypt
  assert.equal(sampleCourtyardGroundY(0, 0, 72), 0);
  assert.equal(sampleCourtyardGroundY(-36, 4.6, 62), 4.6);
  assert.equal(sampleCourtyardGroundY(34, -4.2, 94), -4.2);

  const st = createInitialCourtyardState();
  const find = (id: string) => COURTYARD_INTERACTABLES.find((x) => x.id === id)!;

  // Crypt hatch starts locked before Fallen Banners
  const hatch = find('rc_hatch_crypt_down');
  assert.equal(triggerCourtyardInteraction(st, hatch, 'laringa').sound, 'blocked');

  // Wrong Banner order resets cleanly
  assert.equal(triggerCourtyardInteraction(st, find('rc_pz_ban_breach'), 'laringa').sound, 'blocked');
  assert.equal(st.bannerOrder.length, 0);

  // Wrong Acoustic order resets cleanly
  assert.equal(triggerCourtyardInteraction(st, find('rc_pz_ac_2'), 'laringa').sound, 'blocked');
  assert.equal(st.acousticOrder.length, 0);

  // 3-hero co-op plate strictly rejects wrong hero (no AI stand-in)
  assert.equal(triggerCourtyardInteraction(st, find('rc_coop_mota'), 'laringa').sound, 'blocked');
  assert.equal(triggerCourtyardInteraction(st, find('rc_coop_chawn'), 'mota').sound, 'blocked');

  // Talk to NPCs, collect relics & tablets, solve all 6 puzzles
  for (const id of ['rc_int_corin', 'rc_int_doren', 'rc_int_mira']) {
    assert.equal(triggerCourtyardInteraction(st, find(id), 'laringa').triggered, true);
  }
  for (const id of ['rc_tab_guard', 'rc_tab_waypost', 'rc_tab_crypt', 'rc_rel_signet', 'rc_rel_key', 'rc_rel_oath']) {
    assert.equal(triggerCourtyardInteraction(st, find(id), 'laringa').triggered, true);
  }
  for (const id of [
    'rc_pz_crest_w',
    'rc_pz_crest_e',
    'rc_pz_sun_m1',
    'rc_pz_sun_m2',
    'rc_pz_claw_latch',
    'rc_pz_ban_watch',
    'rc_pz_ban_breach',
    'rc_pz_ban_evac',
    'rc_pz_ac_1',
    'rc_pz_ac_2',
    'rc_pz_ac_3',
  ]) {
    triggerCourtyardInteraction(st, find(id), 'laringa');
  }
  assert.equal(st.shortcutDropped, true);
  assert.equal(st.cryptUnlocked, true);
  assert.ok(triggerCourtyardInteraction(st, hatch, 'laringa').teleportTarget);

  // Attune 3-hero seal with matching human heroes
  assert.equal(triggerCourtyardInteraction(st, find('rc_coop_laringa'), 'laringa').sound, 'mechanism');
  assert.equal(triggerCourtyardInteraction(st, find('rc_coop_mota'), 'mota').sound, 'mechanism');
  assert.equal(triggerCourtyardInteraction(st, find('rc_coop_chawn'), 'chawn').sound, 'success');
  assert.equal(st.treasuryUnlocked, true);

  const counts = getCourtyardCounts(st);
  assert.equal(counts.puzzlesSolved, 6);
  assert.equal(counts.tabletsFound, 3);
  assert.equal(counts.relicsFound, 3);
  assert.equal(counts.npcsMet, 3);
  assert.equal(counts.coopPlates, 3);

  // Verify JSON-serializable room sync delta round-trip
  const delta = exportCourtyardDelta(st);
  const peer = createInitialCourtyardState();
  applyCourtyardDelta(peer, JSON.parse(JSON.stringify(delta)));
  assert.deepEqual(getCourtyardCounts(peer), counts);
  assert.equal(peer.cryptUnlocked, true);
  assert.equal(peer.shortcutDropped, true);
  assert.equal(peer.treasuryUnlocked, true);
});

test('Forgotten Village upgrades all 48 buildings across 10 architectural families with continuous paths and curated props', () => {
  assert.equal(ARCHITECTURAL_FAMILIES.length, 10);
  const counts = getFamilyCounts();
  let total = 0;
  for (const fam of ARCHITECTURAL_FAMILIES) {
    assert.ok(counts[fam] >= 2, `Architectural family ${fam} should have >=2 buildings, got ${counts[fam]}`);
    total += counts[fam];
  }
  assert.equal(total, 48);

  // Continuous path network connects all 6 districts with multi-point polylines
  assert.ok(FORGOTTEN_VILLAGE_PATHS.length >= 5);
  for (const p of FORGOTTEN_VILLAGE_PATHS) {
    assert.ok(p.points.length >= 4 && p.width >= 3.5);
  }

  // Curated storytelling props cover stalls, carts, barrels, crates, fences, lanterns, signs, rubble, walls & shrubs
  const props = buildCuratedVillageProps();
  const kinds = new Set(props.map((p) => p.kind));
  assert.ok(props.length >= 90, `Expected rich prop density (>=90 props), got ${props.length}`);
  for (const req of [
    'market_stall',
    'cart',
    'barrel_cluster',
    'crate_stack',
    'lantern_post',
    'fence_run',
    'rubble_pile',
    'shrub_cluster',
    'ruined_wall',
    'signpost',
  ] as const) {
    assert.ok(kinds.has(req), `Missing curated prop kind: ${req}`);
  }
});
