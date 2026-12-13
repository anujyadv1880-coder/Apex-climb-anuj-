import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTestModeWorld,
  buildWorldStage,
  getTerrainHeightAt,
  getTunnelRoofYAt,
  queryBestWheelSurface,
} from './terrain';
import {
  computeVehicleStats,
  createDefaultUpgrades,
  DRIVER_ORDER,
  DRIVER_SPECS,
  getLevelTargetM,
  getUpgradeCost,
  STAGE_CONFIGS,
  STAGE_ORDER,
  VEHICLE_ORDER,
  VEHICLE_SPECS,
} from './vehicles';
import { createInitialCarState, stepCarPhysics } from './physics';
import { gameAudio, VEHICLE_SOUND_PROFILES } from './audio';
import type { CarSoundMode } from './types';

test('world stage builds steep mountains, descents, secret areas, and tight fuel pacing', () => {
  const world = buildWorldStage('countryside', 1400, 1);
  assert.equal(world.secretAreas.length, 4);
  assert.ok(world.platforms.length >= 4, 'should contain bridges and tunnel roofs');
  assert.ok(world.tunnels.length >= 2, 'should contain subterranean tunnels');
  assert.ok(world.coins.length > 30, 'should place modest 5-coin clusters');
  const roadCoins = world.coins.filter((c) => !c.secretAreaId);
  assert.ok(roadCoins.length > 20 && roadCoins.every((c) => c.value === 5), 'each standard road coin should award 5 coins');
  assert.ok(world.fuels.length >= 4, 'should place spaced fuel cans along route');

  let minY = Infinity;
  let maxY = -Infinity;
  for (let m = 20; m <= 600; m += 5) {
    const y = getTerrainHeightAt(world, 80 + m * 22);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  assert.ok(maxY - minY > 150, `expected rolling hill range > 150px, got ${maxY - minY}`);

  const firstFuelM = (world.fuels[0].x - 80) / 22;
  assert.ok(firstFuelM >= 235 && firstFuelM <= 275, `expected balanced fuel spacing 235..275m, got ${firstFuelM}`);
});

test('unlimited level targets start at 1000m and scale gently by +100m per level', () => {
  assert.equal(getLevelTargetM('countryside', 1), 1000);
  assert.equal(getLevelTargetM('countryside', 2), 1100);
  assert.equal(getLevelTargetM('countryside', 3), 1200);
  assert.equal(getLevelTargetM('countryside', 4), 1300);
  assert.ok(getLevelTargetM('countryside', 600) > 60000);
  assert.ok(getLevelTargetM('glacier', 1) >= 1100);
});

test('all 6 Day and Night maps generate valid terrain, countries, biomes, and secret areas', () => {
  assert.equal(STAGE_ORDER.length, 6);
  const biomes = new Set<string>();
  const countries = new Set<string>();
  for (const sId of STAGE_ORDER) {
    const world = buildWorldStage(sId, 1400, 1);
    const cfg = STAGE_CONFIGS[sId];
    assert.equal(world.secretAreas.length, 4);
    assert.ok(cfg.timeOfDay, `${sId} must define timeOfDay`);
    assert.ok(cfg.country.length > 0, `${sId} must define country`);
    assert.ok(cfg.region.length > 0, `${sId} must define region`);
    assert.equal(cfg.subRegions.length, 3, `${sId} must define 3 sub-regions`);
    assert.ok(cfg.unlockCost >= 0, `${sId} unlockCost must be non-negative`);
    biomes.add(cfg.biome);
    countries.add(cfg.country);
  }
  assert.ok(biomes.has('Forest'));
  assert.ok(biomes.has('City'));
  assert.ok(biomes.has('Cold Desert'));
  assert.equal(countries.size, 6);
});

test('all 12 vehicles spawn and settle stably with zero input on lifted springs', () => {
  assert.equal(VEHICLE_ORDER.length, 12);
  const world = buildWorldStage('countryside', 1400, 1);
  const stage = STAGE_CONFIGS.countryside;

  for (const id of VEHICLE_ORDER) {
    const spec = VEHICLE_SPECS[id];
    const stats = computeVehicleStats(id, createDefaultUpgrades());
    assert.ok(stats.frontSpringStiffnessMult >= 1.05, `${id} should have calibrated front coil balance`);
    assert.ok(stats.springPopBoost >= 1.05, `${id} should have controlled spring rebound`);

    const car = createInitialCarState(world, spec, stats);
    for (let i = 0; i < 180; i++) {
      stepCarPhysics(car, world, stage, spec, stats, { gas: false, brake: false }, 1 / 60);
    }

    assert.equal(car.alive, true, `${id} must survive 3s idle start`);
    assert.ok(car.frontWheel.onGround || car.rearWheel.onGround, `${id} wheels must contact ground`);
    assert.ok(Math.abs(car.vy) < 75, `${id} vertical velocity should settle (${car.vy})`);
  }
});

test('gas pedal drives forward, drains fuel, and completes level at target', () => {
  const world = buildWorldStage('countryside', 1400, 1);
  const stage = STAGE_CONFIGS.countryside;
  const spec = VEHICLE_SPECS.jeep;
  const stats = computeVehicleStats('jeep', createDefaultUpgrades());
  const car = createInitialCarState(world, spec, stats);
  const targetM = getLevelTargetM('countryside', 1);

  let reachedTarget = false;
  for (let i = 0; i < 120; i++) {
    const ev = stepCarPhysics(
      car,
      world,
      stage,
      spec,
      stats,
      { gas: true, brake: false },
      1 / 60,
      undefined,
      targetM
    );
    if (ev.levelCompleted) reachedTarget = true;
  }

  assert.ok(car.distanceM > 15, `expected distance > 15m, got ${car.distanceM}`);
  assert.ok(car.fuel < car.maxFuel, 'fuel should drain under throttle');

  const winCar = createInitialCarState(world, spec, stats);
  winCar.x = 80 + (targetM + 2) * 22;
  winCar.y = getTerrainHeightAt(world, winCar.x) - 52;
  const winEv = stepCarPhysics(
    winCar,
    world,
    stage,
    spec,
    stats,
    { gas: true, brake: false },
    1 / 60,
    undefined,
    targetM
  );
  assert.equal(winEv.levelCompleted || reachedTarget, true);
  assert.equal(winCar.levelCompleted, true);
});

test('Level 1 stays approachable while Level 100 climbs scale progressively steeper', () => {
  const worldL1 = buildWorldStage('countryside', 1600, 1);
  const worldL100 = buildWorldStage('countryside', 1600, 100);
  const stage = STAGE_CONFIGS.countryside;
  const spec = VEHICLE_SPECS.jeep;
  const stats = computeVehicleStats('jeep', createDefaultUpgrades());
  const car = createInitialCarState(worldL1, spec, stats);

  for (let i = 0; i < 360; i++) {
    stepCarPhysics(car, worldL1, stage, spec, stats, { gas: true, brake: false }, 1 / 60);
  }
  assert.equal(car.alive, true, 'Level 1 should let players drive 6s smoothly without unfair crash');

  const avgSlope = (w: typeof worldL1) => {
    let total = 0;
    let count = 0;
    for (let m = 40; m <= 900; m += 5) {
      const y1 = getTerrainHeightAt(w, 80 + m * 22);
      const y2 = getTerrainHeightAt(w, 80 + (m + 5) * 22);
      total += Math.abs(y2 - y1);
      count++;
    }
    return total / count;
  };
  const worldL10 = buildWorldStage('countryside', 1600, 10);
  const s1 = avgSlope(worldL1);
  const s10 = avgSlope(worldL10);
  const s100 = avgSlope(worldL100);
  assert.ok(s10 > s1, `Level 10 avg slope (${s10.toFixed(2)}) should exceed Level 1 (${s1.toFixed(2)})`);
  assert.ok(s100 > s1 * 1.65, `Level 100 avg slope (${s100.toFixed(2)}) should exceed Level 1 (${s1.toFixed(2)}) * 1.65`);
});

test('driver head impact triggers game over when car is inverted on ground', () => {
  const world = buildWorldStage('countryside', 1400, 1);
  const stage = STAGE_CONFIGS.countryside;
  const spec = VEHICLE_SPECS.jeep;
  const stats = computeVehicleStats('jeep', createDefaultUpgrades());
  const car = createInitialCarState(world, spec, stats);

  car.invulnerableTimer = 0;
  car.x = 240;
  car.angle = Math.PI;
  car.y = getTerrainHeightAt(world, car.x) - 18;
  car.vy = 140;

  let diedReason = null;
  for (let i = 0; i < 30; i++) {
    const ev = stepCarPhysics(
      car,
      world,
      stage,
      spec,
      stats,
      { gas: false, brake: false },
      1 / 60
    );
    if (ev.died) diedReason = ev.died;
  }

  assert.equal(car.alive, false);
  assert.equal(diedReason, 'head_impact');
});

test('fuel pickup restores fuel to max capacity and out-of-fuel ends run when stopped', () => {
  const world = buildWorldStage('countryside', 1400, 1);
  const stage = STAGE_CONFIGS.countryside;
  const spec = VEHICLE_SPECS.jeep;
  const stats = computeVehicleStats('jeep', createDefaultUpgrades());
  const car = createInitialCarState(world, spec, stats);
  car.invulnerableTimer = 0;

  const firstFuel = world.fuels[0];
  car.fuel = 18;
  car.x = firstFuel.x;
  car.y = firstFuel.y;

  const pickupEv = stepCarPhysics(
    car,
    world,
    stage,
    spec,
    stats,
    { gas: false, brake: false },
    1 / 60
  );
  assert.equal(pickupEv.collectedFuel.length, 1);
  assert.equal(car.fuel, car.maxFuel);

  const car2 = createInitialCarState(world, spec, stats);
  car2.invulnerableTimer = 0;
  car2.fuel = 0;
  car2.vx = 0;
  car2.vy = 0;

  for (let i = 0; i < 120; i++) {
    stepCarPhysics(
      car2,
      world,
      stage,
      spec,
      stats,
      { gas: false, brake: false },
      1 / 60
    );
  }
  assert.equal(car2.alive, false);
  assert.equal(car2.deathReason, 'out_of_fuel');
});

test('bridge platform surface supports upper driving path without trapping lower ground', () => {
  const world = buildWorldStage('countryside', 1400, 1);
  const bridge = world.platforms.find((p) => p.secretAreaId);
  assert.ok(bridge, 'expected at least one secret bridge');

  const midX = (bridge.x1 + bridge.x2) * 0.5;
  const midY = (bridge.y1 + bridge.y2) * 0.5;

  const upperQuery = queryBestWheelSurface(world, midX, midY - 12, 19);
  assert.equal(upperQuery.surfaceType, 'bridge');

  const lowerQuery = queryBestWheelSurface(world, midX, midY + 95, 19);
  assert.equal(lowerQuery.surfaceType, 'terrain');
});

test('all 6 upgrade formulas scale performance and cost smoothly across 20 levels', () => {
  const base = computeVehicleStats('jeep', createDefaultUpgrades());
  const max = computeVehicleStats('jeep', {
    engine: 20,
    gearbox: 20,
    suspension: 20,
    brakes: 20,
    tires: 20,
    fuel: 20,
  });

  assert.ok(max.engineTorque > base.engineTorque * 1.25 && max.engineTorque < base.engineTorque * 1.6);
  assert.ok(max.topSpeed > base.topSpeed * 1.22 && max.topSpeed < base.topSpeed * 1.5);
  assert.ok(max.brakePower > base.brakePower * 1.2);
  assert.ok(max.springPopBoost > base.springPopBoost);
  assert.ok(max.tireGrip > base.tireGrip * 1.2);
  assert.ok(max.fuelCapacity > base.fuelCapacity * 1.25);
  assert.ok(getUpgradeCost('gearbox', 1) >= 100);
  assert.ok(getUpgradeCost('gearbox', 19) > getUpgradeCost('gearbox', 1));
  assert.equal(getUpgradeCost('brakes', 20), 0);
});

test('all 6 stages guarantee >= 205px sloped tunnel headroom and Red Jeep traverses 1000m & caves cleanly', () => {
  for (const sId of STAGE_ORDER) {
    const world = buildWorldStage(sId, 2200, 1);
    for (const tun of world.tunnels) {
      let minHeadroom = Infinity;
      for (let x = tun.x1; x <= tun.x2; x += 12) {
        const floorY = getTerrainHeightAt(world, x);
        minHeadroom = Math.min(minHeadroom, floorY - getTunnelRoofYAt(tun, x));
      }
      assert.ok(
        minHeadroom >= 205,
        `${sId} tunnel ${tun.id} headroom ${minHeadroom.toFixed(1)}px must be >= 205px`
      );
    }

    const stage = STAGE_CONFIGS[sId];
    const spec = VEHICLE_SPECS.jeep;
    const stats = computeVehicleStats('jeep', createDefaultUpgrades());
    const car = createInitialCarState(world, spec, stats);

    let minFuelPctBeforeRefill = 100;
    let pickedFirstFuel = false;
    for (let i = 0; i < 6500 && car.alive && car.distanceM < 1000; i++) {
      const airborne = !car.frontWheel.onGround && !car.rearWheel.onGround;
      const gas = airborne ? car.angle > 0.12 : true;
      const brake = airborne && car.angle < -0.22;
      const prevFuel = car.fuel;
      const ev = stepCarPhysics(car, world, stage, spec, stats, { gas, brake }, 1 / 60);
      if (!pickedFirstFuel) {
        minFuelPctBeforeRefill = Math.min(minFuelPctBeforeRefill, (prevFuel / car.maxFuel) * 100);
        if (ev.collectedFuel.length > 0) pickedFirstFuel = true;
      }
    }

    assert.equal(car.alive, true, `${sId}: Jeep died (${car.deathReason}) at ${car.distanceM}m`);
    assert.ok(car.distanceM >= 1000, `${sId}: Jeep stalled at ${car.distanceM}m`);
    assert.ok(pickedFirstFuel, `${sId}: Jeep should reach first fuel can cleanly`);
    assert.ok(
      minFuelPctBeforeRefill >= 5 && minFuelPctBeforeRefill <= 45,
      `${sId}: expected tension fuel drop (5%..45%), got ${minFuelPctBeforeRefill.toFixed(1)}%`
    );

    // Force Jeep INSIDE both caves and verify clean exit traversal
    const cave2 = createInitialCarState(buildWorldStage(sId, 2200, 1), spec, stats, 322 * 22);
    const w2 = buildWorldStage(sId, 2200, 1);
    for (let i = 0; i < 1500 && cave2.alive && cave2.distanceM < 415; i++) {
      const airborne = !cave2.frontWheel.onGround && !cave2.rearWheel.onGround;
      const gas = airborne ? cave2.angle > 0.12 : true;
      const brake = airborne && cave2.angle < -0.22;
      stepCarPhysics(cave2, w2, stage, spec, stats, { gas, brake }, 1 / 60);
    }
    assert.equal(cave2.alive, true, `${sId}: died in Cave 2 (${cave2.deathReason}) at ${cave2.distanceM}m`);
    assert.ok(cave2.distanceM >= 410, `${sId}: stuck in Cave 2 at ${cave2.distanceM}m`);
  }
});

test('Levels 1..5 each generate distinct road profiles, varied feature positions, gradually steeper toughness, and remain drivable', () => {
  const levels = [1, 2, 3, 4, 5];
  const worlds = levels.map((lvl) => buildWorldStage('countryside', 2600, lvl));

  const avgSlope = (w: (typeof worlds)[number]) => {
    let total = 0;
    let count = 0;
    for (let m = 40; m <= 920; m += 5) {
      total += Math.abs(
        getTerrainHeightAt(w, 80 + (m + 5) * 22) - getTerrainHeightAt(w, 80 + m * 22)
      );
      count++;
    }
    return total / count;
  };

  // Gradual level-by-level toughness progression
  assert.ok(avgSlope(worlds[2]) > avgSlope(worlds[0]), 'Level 3 should be noticeably tougher than Level 1');
  assert.ok(avgSlope(worlds[4]) > avgSlope(worlds[2]), 'Level 5 should be tougher than Level 3');

  // Verify every consecutive level pair has a genuinely distinct road waveform
  for (let i = 0; i < worlds.length; i++) {
    for (let j = i + 1; j < worlds.length; j++) {
      let diffSum = 0;
      for (let m = 50; m <= 950; m += 25) {
        diffSum += Math.abs(
          getTerrainHeightAt(worlds[i], 80 + m * 22) - getTerrainHeightAt(worlds[j], 80 + m * 22)
        );
      }
      const avgDiff = diffSum / 37;
      assert.ok(
        avgDiff > 32,
        `Level ${levels[i]} and Level ${levels[j]} must have genuinely different routes (avgDiff=${avgDiff.toFixed(1)}px)`
      );
    }
  }

  // Verify enlarged Trailblazer 4x4 clears Levels 2..5 caves and hills cleanly without traps
  for (const lvl of [2, 3, 4, 5]) {
    const w = buildWorldStage('countryside', 2600, lvl);
    const stage = STAGE_CONFIGS.countryside;
    const spec = VEHICLE_SPECS.jeep;
    const stats = computeVehicleStats('jeep', createDefaultUpgrades());
    const car = createInitialCarState(w, spec, stats);

    for (let step = 0; step < 5200 && car.alive && car.distanceM < 1000; step++) {
      const airborne = !car.frontWheel.onGround && !car.rearWheel.onGround;
      const gas = airborne ? car.angle > 0.12 : true;
      const brake = airborne && car.angle < -0.22;
      stepCarPhysics(car, w, stage, spec, stats, { gas, brake }, 1 / 60);
    }
    assert.equal(car.alive, true, `Level ${lvl} died (${car.deathReason}) at ${car.distanceM}m`);
    assert.ok(car.distanceM >= 950, `Level ${lvl} stalled at ${car.distanceM}m`);
  }
});

test('all 12 vehicles define unique acoustic sound profiles and physics emits jump & high-drop impact events', () => {
  const signatures = new Set<string>();
  for (const id of VEHICLE_ORDER) {
    const prof = VEHICLE_SOUND_PROFILES[id];
    assert.ok(prof, `missing sound profile for ${id}`);
    assert.ok(prof.maxFreq > prof.idleFreq * 2, `${id} sound profile must sweep pitch cleanly`);
    assert.ok(prof.gainScale >= 0.85, `${id} engine gain should be clearly audible`);
    const sig = `${prof.primaryType}:${prof.subType}:${prof.idleFreq}:${prof.maxFreq}:${prof.subRatio}`;
    assert.ok(!signatures.has(sig), `duplicate sound signature for ${id}: ${sig}`);
    signatures.add(sig);
  }
  assert.equal(signatures.size, 12);

  // Simulate ramp launch followed by high-drop landing
  const world = buildWorldStage('countryside', 1400, 1);
  const stage = STAGE_CONFIGS.countryside;
  const spec = VEHICLE_SPECS.jeep;
  const stats = computeVehicleStats('jeep', createDefaultUpgrades());
  const car = createInitialCarState(world, spec, stats, 220);

  // Place grounded first, then launch upward to confirm tookOffSpeed triggers
  for (let i = 0; i < 20; i++) {
    stepCarPhysics(car, world, stage, spec, stats, { gas: true, brake: false }, 1 / 60);
  }
  car.vy = -280;
  car.y -= 28;
  let sawTakeoff = 0;
  let maxImpact = 0;
  let maxAirTimeImpact = 0;
  for (let i = 0; i < 160; i++) {
    const ev = stepCarPhysics(car, world, stage, spec, stats, { gas: false, brake: false }, 1 / 60);
    if (ev.tookOffSpeed > sawTakeoff) sawTakeoff = ev.tookOffSpeed;
    if (ev.wheelImpactSpeed > maxImpact) {
      maxImpact = ev.wheelImpactSpeed;
      maxAirTimeImpact = ev.impactAirTime;
    }
  }
  assert.ok(sawTakeoff > 75, `expected ramp takeoff event > 75, got ${sawTakeoff}`);
  assert.ok(maxImpact > 155, `expected landing impact event > 155, got ${maxImpact}`);
  assert.ok(maxAirTimeImpact > 0.25, `expected non-zero air time on landing impact, got ${maxAirTimeImpact}`);
});

test('all 6 human drivers define realistic personas and elevated unlock costs', () => {
  assert.equal(DRIVER_ORDER.length, 6);
  assert.equal(DRIVER_SPECS[DRIVER_ORDER[0]].unlockCost, 0);
  let prevCost = 0;
  for (const id of DRIVER_ORDER.slice(1)) {
    const driver = DRIVER_SPECS[id];
    assert.ok(driver, `missing driver spec for ${id}`);
    assert.ok(driver.unlockCost >= 2500, `${id} unlock cost (${driver.unlockCost}) should be expensive`);
    assert.ok(driver.unlockCost > prevCost, `${id} unlock cost should progress upwards`);
    assert.equal(/toy|doll/i.test(`${driver.name} ${driver.title}`), false, `${id} should have realistic persona`);
    prevCost = driver.unlockCost;
  }
});

test('speed-split bridge & underpass: slow approach enters underpass while high speed crosses upper bridge', () => {
  const testWorld = buildTestModeWorld('countryside');
  assert.equal(testWorld.isTestTrack, true);
  assert.ok(testWorld.secretAreas.length >= 3, 'test mode should include multiple dual-route features');

  const bridgePlats = testWorld.platforms.filter((p) => p.id.includes('feat_1'));
  const x1 = bridgePlats[0].x1;
  const x2 = bridgePlats[bridgePlats.length - 1].x2;
  const spec = VEHICLE_SPECS.jeep;
  const stats = computeVehicleStats('jeep', createDefaultUpgrades());

  // 1. Slow approach (~175 px/s) rolls underneath the bridge
  const slowCar = createInitialCarState(testWorld, spec, stats, 80);
  let slowBridgeFrames = 0;
  let slowUnderFrames = 0;
  for (let i = 0; i < 1800 && slowCar.alive && slowCar.x < x2 + 120; i++) {
    stepCarPhysics(
      slowCar,
      testWorld,
      STAGE_CONFIGS.countryside,
      spec,
      stats,
      { gas: slowCar.vx < 175, brake: false },
      1 / 60
    );
    if (slowCar.x >= x1 + 60 && slowCar.x <= x2 - 60) {
      const t = Math.max(0, Math.min(1, (slowCar.x - x1) / (x2 - x1)));
      const deckY = bridgePlats[0].y1 * (1 - t) + bridgePlats[bridgePlats.length - 1].y2 * t;
      if (slowCar.frontWheel.surfaceType === 'bridge' || slowCar.rearWheel.surfaceType === 'bridge') {
        slowBridgeFrames++;
      }
      if (slowCar.y > deckY + 35) slowUnderFrames++;
    }
  }
  assert.equal(slowCar.alive, true, 'slow underpass run should survive cleanly');
  assert.equal(slowBridgeFrames, 0, 'slow car must stay underneath bridge deck');
  assert.ok(slowUnderFrames > 100, `expected > 100 underpass frames, got ${slowUnderFrames}`);

  // 2. Fast full-throttle approach launches onto the upper bridge deck
  const fastCar = createInitialCarState(testWorld, spec, stats, 80);
  let fastBridgeFrames = 0;
  let fastUnderFrames = 0;
  for (let i = 0; i < 1500 && fastCar.alive && fastCar.x < x2 + 120; i++) {
    stepCarPhysics(
      fastCar,
      testWorld,
      STAGE_CONFIGS.countryside,
      spec,
      stats,
      { gas: true, brake: false },
      1 / 60
    );
    if (fastCar.x >= x1 + 60 && fastCar.x <= x2 - 60) {
      const t = Math.max(0, Math.min(1, (fastCar.x - x1) / (x2 - x1)));
      const deckY = bridgePlats[0].y1 * (1 - t) + bridgePlats[bridgePlats.length - 1].y2 * t;
      if (fastCar.frontWheel.surfaceType === 'bridge' || fastCar.rearWheel.surfaceType === 'bridge') {
        fastBridgeFrames++;
      }
      if (fastCar.y > deckY + 35) fastUnderFrames++;
    }
  }
  assert.equal(fastCar.alive, true, 'fast upper-bridge run should survive cleanly');
  assert.ok(fastBridgeFrames > 60, `expected > 60 upper bridge frames, got ${fastBridgeFrames}`);
  assert.equal(fastUnderFrames, 0, 'fast car must remain on upper bridge rather than falling under');
});

test('car sound modes and horn/rev audition helpers work safely outside browser audio context', () => {
  const modes: CarSoundMode[] = ['balanced', 'sport', 'heavy'];
  for (const mode of modes) {
    gameAudio.setCarSoundMode(mode);
    gameAudio.playTestRev('jeep');
    gameAudio.playHorn('monster');
  }
  gameAudio.setCarSoundMode('balanced');
  assert.ok(VEHICLE_SOUND_PROFILES.tractor.idleFreq < VEHICLE_SOUND_PROFILES.dirtbike.idleFreq);
});




