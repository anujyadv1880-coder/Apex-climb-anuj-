import type {
  CarPhysicsState,
  ComputedVehicleStats,
  DeathReason,
  InputState,
  StageConfig,
  VehicleSpec,
} from './types';
import { PIXELS_PER_METER } from './vehicles';
import {
  getTerrainHeightAt,
  getTunnelRoofYAt,
  queryBestWheelSurface,
  type WorldStageData,
} from './terrain';

export interface PhysicsStepEvents {
  collectedCoins: Array<{ x: number; y: number; value: number }>;
  collectedFuel: Array<{ x: number; y: number }>;
  brokenCrates: Array<{ x: number; y: number; bonusCoins: number }>;
  discoveredSecrets: Array<{ id: string; name: string; bonusCoins: number }>;
  stunts: Array<{ title: string; subtitle: string; coins: number; color: string }>;
  wheelImpactSpeed: number;
  impactAirTime: number;
  tookOffSpeed: number;
  died: DeathReason;
  levelCompleted: boolean;
}

export function normalizeAngle(a: number): number {
  let res = a;
  while (res > Math.PI) res -= Math.PI * 2;
  while (res < -Math.PI) res += Math.PI * 2;
  return res;
}

export function createInitialCarState(
  world: WorldStageData,
  spec: VehicleSpec,
  stats: ComputedVehicleStats,
  spawnX = 80
): CarPhysicsState {
  const groundY = getTerrainHeightAt(world, spawnX);
  const startY = groundY - stats.suspensionTravel - spec.wheelRadius + 6;
  const headX = spawnX + spec.driverSeatX;
  const headY = startY + spec.driverSeatY - spec.headOffsetY;

  return {
    x: spawnX,
    y: startY,
    vx: 0,
    vy: 0,
    angle: 0,
    angularVel: 0,
    frontWheel: {
      offsetX: spec.frontWheelOffsetX,
      radius: spec.wheelRadius,
      worldX: spawnX + spec.frontWheelOffsetX,
      worldY: startY + stats.suspensionTravel,
      compression: 0,
      prevCompression: 0,
      spinAngle: 0,
      angularVel: 0,
      onGround: false,
      groundNormalX: 0,
      groundNormalY: -1,
      surfaceType: 'terrain',
    },
    rearWheel: {
      offsetX: spec.rearWheelOffsetX,
      radius: spec.wheelRadius,
      worldX: spawnX + spec.rearWheelOffsetX,
      worldY: startY + stats.suspensionTravel,
      compression: 0,
      prevCompression: 0,
      spinAngle: 0,
      angularVel: 0,
      onGround: false,
      groundNormalX: 0,
      groundNormalY: -1,
      surfaceType: 'terrain',
    },
    fuel: stats.fuelCapacity,
    maxFuel: stats.fuelCapacity,
    rpm: 0.12,
    speedKmh: 0,
    distanceM: 0,
    maxDistanceM: 0,
    coinsRun: 0,
    alive: true,
    deathReason: null,
    deathTimer: 0,
    outOfFuelTimer: 0,
    headX,
    headY,
    headBobY: 0,
    headBobVel: 0,
    airTime: 0,
    accumulatedFlipAngle: 0,
    flipsCount: 0,
    wheelieTime: 0,
    invulnerableTimer: 0.45,
    hitstopTimer: 0,
    trauma: 0,
    inSecretAreaId: null,
    levelCompleted: false,
  };
}

export function stepCarPhysics(
  car: CarPhysicsState,
  world: WorldStageData,
  stage: StageConfig,
  spec: VehicleSpec,
  stats: ComputedVehicleStats,
  input: InputState,
  dt: number,
  discoveredSet?: Set<string>,
  levelTargetM?: number,
  isTitleDemo = false
): PhysicsStepEvents {
  const events: PhysicsStepEvents = {
    collectedCoins: [],
    collectedFuel: [],
    brokenCrates: [],
    discoveredSecrets: [],
    stunts: [],
    wheelImpactSpeed: 0,
    impactAirTime: 0,
    tookOffSpeed: 0,
    died: null,
    levelCompleted: false,
  };

  const clampedDt = Math.min(Math.max(dt, 0.0001), 0.05);
  car.trauma = Math.max(0, car.trauma - clampedDt * 1.9);

  if (car.hitstopTimer > 0) {
    car.hitstopTimer = Math.max(0, car.hitstopTimer - clampedDt);
    return events;
  }

  if (!car.alive) {
    car.deathTimer += clampedDt;
  }

  if (car.invulnerableTimer > 0) {
    car.invulnerableTimer = Math.max(0, car.invulnerableTimer - clampedDt);
  }

  const hasFuel = car.fuel > 0.01;
  if (car.alive && hasFuel) {
    const load = input.gas ? 0.92 : input.brake ? 0.56 : 0.28;
    car.fuel = Math.max(0, car.fuel - stats.fuelBurnRate * load * clampedDt);
  }

  const targetRpm = !car.alive || !hasFuel
    ? 0
    : input.gas
      ? Math.min(1, 0.45 + (Math.abs(car.vx) / stats.topSpeed) * 0.55)
      : input.brake
        ? 0.55
        : 0.16;
  car.rpm += (targetRpm - car.rpm) * Math.min(1, clampedDt * 9);

  const subSteps = 4;
  const subDt = clampedDt / subSteps;
  const mass = spec.baseMass;
  const inertia = spec.baseInertia;

  const prevVy = car.vy;
  const wasAirborne = !car.frontWheel.onGround && !car.rearWheel.onGround;

  for (let step = 0; step < subSteps; step++) {
    const cos = Math.cos(car.angle);
    const sin = Math.sin(car.angle);
    const fwdX = cos;
    const fwdY = sin;
    const downX = -sin;
    const downY = cos;

    let forceX = 0;
    let forceY = mass * stage.gravity;
    let torque = 0;

    const wheels = [car.rearWheel, car.frontWheel];
    for (let wIdx = 0; wIdx < 2; wIdx++) {
      const wheel = wheels[wIdx];
      const isRear = wIdx === 0;
      const isFront = wIdx === 1;

      const mountX = car.x + fwdX * wheel.offsetX;
      const mountY = car.y + fwdY * wheel.offsetX;

      const restCenterX = mountX + downX * stats.suspensionTravel;
      const restCenterY = mountY + downY * stats.suspensionTravel;

      const surface = queryBestWheelSurface(
        world,
        restCenterX,
        restCenterY,
        wheel.radius
      );
      wheel.surfaceType = surface.surfaceType;
      wheel.groundNormalX = surface.nx;
      wheel.groundNormalY = surface.ny;

      const bottomAtRestY = restCenterY + wheel.radius;
      const penetration = bottomAtRestY - surface.y;

      wheel.prevCompression = wheel.compression;

      if (penetration > 0 && downY > -0.28) {
        wheel.onGround = true;
        const maxComp = stats.suspensionTravel * 0.92;
        const clampedComp = Math.min(
          maxComp,
          penetration / Math.max(0.55, Math.abs(downY))
        );
        wheel.compression = clampedComp;

        const ext = Math.max(2, stats.suspensionTravel - clampedComp);
        wheel.worldX = mountX + downX * ext;
        wheel.worldY = mountY + downY * ext;

        const rx = wheel.worldX - car.x;
        const ry = wheel.worldY - car.y;
        const contactVx = car.vx - car.angularVel * ry;
        const contactVy = car.vy + car.angularVel * rx;

        const normalVel = contactVx * surface.nx + contactVy * surface.ny;
        const rawCompRate = (wheel.compression - wheel.prevCompression) / subDt;
        const compRate = Math.max(-220, Math.min(240, rawCompRate));

        // Plush long-travel spring-loaded suspension & controlled off-road rebound
        const kSpring = isFront
          ? stats.suspensionStiffness * stats.frontSpringStiffnessMult
          : stats.suspensionStiffness * 1.12;
        const landingDampBoost = normalVel < -140 ? 1.24 : 1.0;
        const cDamp = (isFront ? stats.suspensionDamping * 0.92 : stats.suspensionDamping * 0.84) * landingDampBoost;

        const cappedCompRate = Math.max(0, Math.min(180, compRate));
        const springPop = cappedCompRate * 0.88 * stats.springPopBoost;

        const springMag = Math.max(
          0,
          wheel.compression * kSpring - normalVel * cDamp + springPop
        );

        const fxN = surface.nx * springMag;
        const fyN = surface.ny * springMag;
        forceX += fxN;
        forceY += fyN;
        torque += rx * fyN - ry * fxN;

        // Gentle front coilover crest lift only during flat/uphill crests (never catapult on fast downhill landings)
        if (isFront && compRate > 20 && car.vx > 85 && car.vy < 140 && car.angle > -0.15 && car.angle < 0.25) {
          torque -= Math.min(540, cappedCompRate * 2.1 * stats.springPopBoost);
        }

        if (penetration > stats.suspensionTravel + 6 && car.vy > 0) {
          const excess = penetration - stats.suspensionTravel - 6;
          forceY -= excess * kSpring * 1.85;
        }

        const tx = -surface.ny;
        const ty = surface.nx;
        const tangentVel = contactVx * tx + contactVy * ty;

        const groundAngularVel = tangentVel / wheel.radius;
        wheel.angularVel += (groundAngularVel - wheel.angularVel) * Math.min(1, subDt * 24);

        const isDriven = spec.awd || isRear;
        const tractionCap =
          stats.tireGrip * stage.groundFriction * Math.min(1.65, 0.56 + springMag / 520);

        if (car.alive && hasFuel && isDriven) {
          const driveShare = spec.awd ? (isRear ? 0.62 : 0.38) : 1.0;

          if (input.gas) {
            const speedRatio = Math.max(0, Math.min(1, tangentVel / stats.topSpeed));
            const torqueCurve = 1 - speedRatio * 0.78;
            const rawDrive = stats.engineTorque * driveShare * torqueCurve * tractionCap;
            forceX += tx * rawDrive;
            forceY += ty * rawDrive;

            if (!isTitleDemo) {
              // Controllable uphill traction feel without sudden loop-outs
              if (isRear) {
                const uphillFactor = ty < -0.1 ? 0.32 : 0.16;
                torque -= rawDrive * uphillFactor;
              }
              if (ty > 0.14 && isFront) {
                torque += rawDrive * 0.18;
              }
            }
            wheel.angularVel += 15 * subDt;
          } else if (input.brake) {
            if (tangentVel > 24) {
              const brakeF =
                -Math.min(tangentVel * 16, stats.engineTorque * 1.45 * stats.brakePower) *
                tractionCap *
                0.68;
              forceX += tx * brakeF;
              forceY += ty * brakeF;
              // Slamming brake on steep descent pitches nose forward if overdone
              if (!isTitleDemo && ty > 0.16 && isFront) {
                torque += Math.abs(brakeF) * 0.3;
              }
              wheel.angularVel *= 0.82;
            } else {
              const revRatio = Math.max(0, Math.min(1, -tangentVel / (stats.topSpeed * 0.48)));
              const revDrive =
                -stats.engineTorque *
                0.66 *
                driveShare *
                (1 - revRatio * 0.84) *
                tractionCap;
              forceX += tx * revDrive;
              forceY += ty * revDrive;
              wheel.angularVel -= 8 * subDt;
            }
          }
        }

        const drag =
          -tangentVel * stage.rollingResistance * (input.gas || input.brake ? 0.3 : 1.5);
        forceX += tx * drag;
        forceY += ty * drag;
      } else {
        // Controlled crest pop when launching at speed
        if (wheel.onGround && car.vy < -35 && car.vx > 125) {
          forceY -= 8 * mass * stats.springPopBoost;
        }
        wheel.onGround = false;
        wheel.compression = Math.max(0, wheel.compression - subDt * 125);
        wheel.worldX = mountX + downX * (stats.suspensionTravel - wheel.compression);
        wheel.worldY = mountY + downY * (stats.suspensionTravel - wheel.compression);

        if (car.alive && hasFuel && input.gas && (spec.awd || isRear)) {
          wheel.angularVel = Math.min(36, wheel.angularVel + 48 * subDt);
        } else if (car.alive && hasFuel && input.brake) {
          wheel.angularVel = Math.max(-22, wheel.angularVel - 38 * subDt);
        } else {
          wheel.angularVel *= 0.992;
        }
      }

      wheel.spinAngle += wheel.angularVel * subDt;
    }

    // Smooth realistic air pitch control (Gas pitches nose up, Brake pitches nose down)
    const airborne = !car.frontWheel.onGround && !car.rearWheel.onGround;
    if (car.alive && airborne) {
      if (isTitleDemo) {
        torque -= normalizeAngle(car.angle) * inertia * 2.4;
      } else {
        if (input.gas) {
          torque -= stats.airTorque * 0.72 * inertia;
        } else if (input.brake) {
          torque += stats.airTorque * 0.72 * inertia;
        }
      }
    }

    // Chassis roof bounce guard when upside down
    const roofOffsetY = -spec.chassisHeight * 0.55;
    const roofX = car.x - downX * roofOffsetY;
    const roofY = car.y - downY * roofOffsetY;
    const roofGround = getTerrainHeightAt(world, roofX);
    if (roofY > roofGround - 4 && Math.abs(normalizeAngle(car.angle)) > 1.18) {
      const roofPen = roofY - (roofGround - 4);
      forceY -= roofPen * 260;
      forceX -= car.vx * 2.5;
      car.angularVel *= 0.88;
    }

    // Tunnel ceiling collision (only when chassis is genuinely inside the cavern below the slab)
    for (const tun of world.tunnels) {
      if (car.x >= tun.x1 && car.x <= tun.x2) {
        const tunRoofY = getTunnelRoofYAt(tun, car.x);
        if (car.y > tunRoofY + 28) {
          const carTopY = car.y - spec.chassisHeight * 0.65;
          if (carTopY < tunRoofY + 4) {
            const pen = tunRoofY + 4 - carTopY;
            forceY += pen * 420;
            if (car.vy < 0) car.vy *= -0.2;
          }
        }
      }
    }

    // Breakable crate collisions
    for (const crate of world.crates) {
      if (crate.broken) continue;
      if (
        Math.abs(car.x - crate.x) < spec.chassisLength * 0.5 + crate.width * 0.45 &&
        Math.abs(car.y - crate.y) < spec.chassisHeight * 0.65 + crate.height * 0.5
      ) {
        crate.broken = true;
        car.coinsRun += crate.bonusCoins;
        car.trauma = Math.min(1, car.trauma + 0.25);
        car.vx *= 0.86;
        events.brokenCrates.push({
          x: crate.x,
          y: crate.y,
          bonusCoins: crate.bonusCoins,
        });
      }
    }

    car.vx += (forceX / mass) * subDt;
    car.vy += (forceY / mass) * subDt;
    car.angularVel += (torque / inertia) * subDt;

    car.vx *= 1 - 0.045 * subDt;
    car.vy *= 1 - 0.028 * subDt;
    car.angularVel *= airborne ? 1 - 1.55 * subDt : 1 - 2.9 * subDt;
    if (car.angularVel > 4.6) car.angularVel = 4.6;
    else if (car.angularVel < -4.6) car.angularVel = -4.6;

    car.vx = Math.max(-460, Math.min(stats.topSpeed * 1.35, car.vx));
    car.vy = Math.max(-980, Math.min(980, car.vy));
    car.angularVel = Math.max(-8.8, Math.min(8.8, car.angularVel));

    car.x += car.vx * subDt;
    car.y += car.vy * subDt;
    car.angle += car.angularVel * subDt;

    if (car.x < -120) {
      car.x = -120;
      if (car.vx < 0) car.vx = 0;
    }
  }

  // Takeoff & landing impact detection
  const isAirborneNow = !car.frontWheel.onGround && !car.rearWheel.onGround;
  if (!wasAirborne && isAirborneNow && car.vy < -75) {
    events.tookOffSpeed = -car.vy;
  }
  if (wasAirborne && !isAirborneNow && prevVy > 155) {
    events.wheelImpactSpeed = prevVy;
    events.impactAirTime = car.airTime;
    car.trauma = Math.min(1, car.trauma + Math.min(0.45, (prevVy - 155) / 650));
  }

  // Update driver head position with spring neck bob
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  const upX = sin;
  const upY = -cos;

  const dvY = (car.vy - prevVy) / clampedDt;
  car.headBobVel += (-car.headBobY * 130 - car.headBobVel * 12 + dvY * 0.016) * clampedDt;
  car.headBobY = Math.max(-8, Math.min(8, car.headBobY + car.headBobVel * clampedDt));

  const seatWorldX = car.x + cos * spec.driverSeatX - sin * spec.driverSeatY;
  const seatWorldY = car.y + sin * spec.driverSeatX + cos * spec.driverSeatY;
  car.headX = seatWorldX + upX * (spec.headOffsetY - car.headBobY);
  car.headY = seatWorldY + upY * (spec.headOffsetY - car.headBobY);

  // Driver head impact death check
  if (car.alive && car.invulnerableTimer <= 0 && !isTitleDemo) {
    const headTerrainY = getTerrainHeightAt(world, car.headX);
    const tiltAbs = Math.abs(normalizeAngle(car.angle));
    const headHitGround =
      car.headY + spec.headRadius * 0.8 >= headTerrainY &&
      (tiltAbs > 1.22 || (tiltAbs > 1.02 && Math.abs(car.vy) > 270));

    let headHitBridge = false;
    for (const plat of world.platforms) {
      if (car.headX >= plat.x1 && car.headX <= plat.x2) {
        const t = (car.headX - plat.x1) / Math.max(1, plat.x2 - plat.x1);
        const platY = plat.y1 + (plat.y2 - plat.y1) * t;
        if (tiltAbs > 1.24 && Math.abs(car.headY - platY) < spec.headRadius + 6) {
          headHitBridge = true;
          break;
        }
      }
    }

    let headHitTunnelRoof = false;
    for (const tun of world.tunnels) {
      if (car.headX >= tun.x1 && car.headX <= tun.x2) {
        const tunRoofY = getTunnelRoofYAt(tun, car.headX);
        if (car.y > tunRoofY + 28 && car.headY - spec.headRadius * 0.55 <= tunRoofY + 2 && tiltAbs > 1.32) {
          headHitTunnelRoof = true;
          break;
        }
      }
    }

    if (headHitGround || headHitBridge || headHitTunnelRoof) {
      car.alive = false;
      car.deathReason = 'head_impact';
      car.deathTimer = 0;
      car.hitstopTimer = 0.06;
      car.trauma = 0.92;
      car.vx *= 0.3;
      car.vy = -80;
      events.died = 'head_impact';
    }
  }

  // Out of fuel defeat check
  if (car.alive && car.fuel <= 0.01 && !isTitleDemo) {
    const speed = Math.hypot(car.vx, car.vy);
    if (speed < 24 && (car.frontWheel.onGround || car.rearWheel.onGround)) {
      car.outOfFuelTimer += clampedDt;
      if (car.outOfFuelTimer >= 1.15) {
        car.alive = false;
        car.deathReason = 'out_of_fuel';
        car.deathTimer = 0;
        events.died = 'out_of_fuel';
      }
    } else {
      car.outOfFuelTimer = Math.max(0, car.outOfFuelTimer - clampedDt * 0.5);
    }
  } else {
    car.outOfFuelTimer = 0;
  }

  car.distanceM = Math.max(0, Math.round((car.x - 80) / PIXELS_PER_METER));
  car.maxDistanceM = Math.max(car.maxDistanceM, car.distanceM);
  car.speedKmh = Math.round((Math.hypot(car.vx, car.vy) / PIXELS_PER_METER) * 3.6);

  // Level completion check
  if (
    car.alive &&
    !isTitleDemo &&
    typeof levelTargetM === 'number' &&
    car.maxDistanceM >= levelTargetM &&
    !car.levelCompleted
  ) {
    car.levelCompleted = true;
    events.levelCompleted = true;
  }

  // Stunt detection
  if (car.alive && !isTitleDemo) {
    if (isAirborneNow) {
      car.airTime += clampedDt;
      car.accumulatedFlipAngle += car.angularVel * clampedDt;

      if (Math.abs(car.accumulatedFlipAngle) >= Math.PI * 1.82) {
        const isBackflip = car.accumulatedFlipAngle < 0;
        car.accumulatedFlipAngle -= Math.sign(car.accumulatedFlipAngle) * Math.PI * 2;
        car.flipsCount += 1;
        const bonus = 25;
        car.coinsRun += bonus;
        events.stunts.push({
          title: isBackflip ? 'BACKFLIP!' : 'FRONTFLIP!',
          subtitle: `+${bonus} COINS`,
          coins: bonus,
          color: '#F59E0B',
        });
      }
    } else {
      if (car.airTime >= 1.1) {
        const bonus = Math.max(10, Math.round(car.airTime * 10));
        car.coinsRun += bonus;
        events.stunts.push({
          title: 'BIG AIR!',
          subtitle: `${car.airTime.toFixed(1)}s · +${bonus} COINS`,
          coins: bonus,
          color: '#38BDF8',
        });
      }
      car.airTime = 0;
      car.accumulatedFlipAngle = 0;

      if (car.rearWheel.onGround && !car.frontWheel.onGround && car.angle < -0.22) {
        car.wheelieTime += clampedDt;
        if (car.wheelieTime >= 1.4) {
          car.wheelieTime = 0;
          const bonus = 15;
          car.coinsRun += bonus;
          events.stunts.push({
            title: 'WHEELIE!',
            subtitle: `+${bonus} COINS`,
            coins: bonus,
            color: '#34D399',
          });
        }
      } else {
        car.wheelieTime = 0;
      }
    }
  }

  // Coin collection
  const pickupRadius = spec.chassisLength * 0.58 + 18;
  for (const coin of world.coins) {
    if (coin.collected) continue;
    const dx = coin.x - car.x;
    if (Math.abs(dx) > pickupRadius + 20) continue;
    const dy = coin.y - car.y;
    if (dx * dx + dy * dy <= pickupRadius * pickupRadius) {
      coin.collected = true;
      car.coinsRun += coin.value;
      events.collectedCoins.push({ x: coin.x, y: coin.y, value: coin.value });
    }
  }

  // Fuel collection
  const fuelRadius = spec.chassisLength * 0.65 + 24;
  for (const f of world.fuels) {
    if (f.collected) continue;
    const dx = f.x - car.x;
    if (Math.abs(dx) > fuelRadius + 24) continue;
    const dy = f.y - car.y;
    if (dx * dx + dy * dy <= fuelRadius * fuelRadius) {
      f.collected = true;
      car.fuel = car.maxFuel;
      car.outOfFuelTimer = 0;
      events.collectedFuel.push({ x: f.x, y: f.y });
    }
  }

  // Secret area discovery check
  car.inSecretAreaId = null;
  for (const sec of world.secretAreas) {
    if (
      car.x >= sec.startX &&
      car.x <= sec.endX &&
      car.y >= sec.triggerYMin &&
      car.y <= sec.triggerYMax
    ) {
      car.inSecretAreaId = sec.id;
      if (!discoveredSet || !discoveredSet.has(sec.id)) {
        discoveredSet?.add(sec.id);
        car.coinsRun += sec.bonusCoins;
        events.discoveredSecrets.push({
          id: sec.id,
          name: sec.name,
          bonusCoins: sec.bonusCoins,
        });
      }
      break;
    }
  }

  return events;
}
