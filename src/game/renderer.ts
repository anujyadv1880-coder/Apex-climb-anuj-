import type {
  CarPhysicsState,
  DriverSpec,
  FloatingPopup,
  InputState,
  Particle,
  StageConfig,
  VehicleCustomStyle,
  VehicleSpec,
} from './types';
import { PIXELS_PER_METER } from './vehicles';
import { getTerrainHeightAt, type WorldStageData } from './terrain';

const MAX_PARTICLES = 240;

// Module-level caches to avoid per-frame allocations & GC hitches
const HEX_CACHE = new Map<string, string>();
const RIDGE_X_BUF = new Float32Array(256);
const RIDGE_Y_BUF = new Float32Array(256);
const TERRAIN_Y_BUF = new Float32Array(512);

interface CachedSky {
  key: string;
  skyGrad: CanvasGradient;
  mistGrad: CanvasGradient;
}
let cachedSky: CachedSky | null = null;

export class ParticlePool {
  public readonly items: Particle[] = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 4,
    alpha: 1,
    life: 0,
    maxLife: 1,
    color: '#8B6847',
    kind: 'dust',
  }));
  private cursor = 0;

  public spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    kind: Particle['kind']
  ) {
    const p = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.alpha = 1;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
    p.kind = kind;
  }

  public update(dt: number) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.items[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'dust' || p.kind === 'wood' || p.kind === 'spark') {
        p.vy += 320 * dt;
      } else if (p.kind === 'smoke') {
        p.vy -= 45 * dt;
        p.size += dt * 10;
      }
      p.alpha = Math.max(0, p.life / p.maxLife);
    }
  }

  public clear() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.items[i].active = false;
    }
  }
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

export function renderGameScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  world: WorldStageData,
  stage: StageConfig,
  car: CarPhysicsState,
  spec: VehicleSpec,
  driver: DriverSpec,
  style: VehicleCustomStyle,
  input: InputState,
  camera: CameraState,
  particles: ParticlePool,
  popups: FloatingPopup[],
  timeSec: number,
  isTitleMode: boolean,
  levelNumber = 1,
  levelTargetM = 240,
  cameraShakeEnabled = true
) {
  ctx.save();

  // Dynamic mid-run sub-region shift every 380m
  const regionIdx = Math.floor(Math.max(0, car.distanceM) / 380) % 3;
  const skyKey = `${stage.id}:${regionIdx}:${height}`;
  if (!cachedSky || cachedSky.key !== skyKey) {
    const skyTopColor =
      regionIdx === 1
        ? adjustHex(stage.skyTop, 14)
        : regionIdx === 2
          ? adjustHex(stage.skyTop, -10)
          : stage.skyTop;
    const skyMidColor =
      regionIdx === 1
        ? adjustHex(stage.skyMid, -12)
        : regionIdx === 2
          ? adjustHex(stage.skyMid, 16)
          : stage.skyMid;

    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, skyTopColor);
    skyGrad.addColorStop(0.55, skyMidColor);
    skyGrad.addColorStop(1, stage.skyHorizon);

    const mistGrad = ctx.createLinearGradient(0, height * 0.5, 0, height);
    mistGrad.addColorStop(0, 'rgba(255,255,255,0)');
    mistGrad.addColorStop(
      1,
      regionIdx === 2 && stage.id === 'countryside'
        ? 'rgba(186, 230, 253, 0.28)'
        : stage.ambientMist
    );

    cachedSky = { key: skyKey, skyGrad, mistGrad };
  }

  // 1. Atmospheric Multi-Stop Sky Gradient
  ctx.fillStyle = cachedSky.skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Twinkling Starfield on Night & Dusk Maps
  if (stage.timeOfDay === 'night' || stage.timeOfDay === 'dusk') {
    const maxStarY = Math.max(80, Math.floor(height * 0.56));
    const starRgb = stage.id === 'volcano' ? '254, 202, 202' : '248, 250, 252';
    for (let i = 0; i < 40; i++) {
      const sx = ((i * 197 - camera.x * 0.012) % width + width) % width;
      const sy = (i * 89) % maxStarY;
      const twinkle = 0.42 + 0.55 * Math.sin(timeSec * 2.4 + i * 1.7);
      ctx.fillStyle = `rgba(${starRgb}, ${twinkle.toFixed(2)})`;
      const s = i % 5 === 0 ? 2.4 : 1.6;
      ctx.fillRect(sx, sy, s, s);
    }
  }

  // Sun or Moon Disc & Atmospheric Halo
  const sunX = width * 0.76 - (camera.x * 0.008) % (width * 0.4);
  const sunY = height * 0.22;
  const isNight = stage.timeOfDay === 'night';
  const haloR = Math.min(width, height) * 0.32;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, haloR);
  sunGlow.addColorStop(0, stage.sunColor);
  sunGlow.addColorStop(
    0.24,
    isNight
      ? stage.id === 'volcano'
        ? 'rgba(239, 68, 68, 0.26)'
        : 'rgba(186, 230, 253, 0.28)'
      : 'rgba(255, 232, 179, 0.36)'
  );
  sunGlow.addColorStop(1, 'rgba(255, 232, 179, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, haloR, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(sunX, sunY, isNight ? 28 : 34, 0, Math.PI * 2);
  ctx.fillStyle = stage.sunColor;
  ctx.fill();

  if (isNight) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.beginPath();
    ctx.arc(sunX - 7, sunY - 5, 5, 0, Math.PI * 2);
    ctx.arc(sunX + 9, sunY + 6, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Soft atmospheric sunbeams
    ctx.fillStyle = 'rgba(255, 248, 220, 0.08)';
    for (let r = -1; r <= 1; r++) {
      ctx.beginPath();
      ctx.moveTo(sunX + r * 12, sunY);
      ctx.lineTo(sunX - width * (0.18 + r * 0.08), height * 0.82);
      ctx.lineTo(sunX - width * (0.06 + r * 0.08), height * 0.82);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Drifting layered clouds
  drawClouds(ctx, width, height, camera.x, timeSec);

  // Subtle ambient life in the distant sky (flapping horizon birds on day maps, drifting ash/snow)
  if (stage.id === 'countryside' || stage.id === 'canyon' || stage.id === 'desert') {
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.42)';
    ctx.lineWidth = 1.4;
    for (let b = 0; b < 4; b++) {
      const bx = (((b * 230 + timeSec * 16 - camera.x * 0.03) % (width + 120)) + width + 120) % (width + 120) - 60;
      const by = height * (0.19 + (b % 2) * 0.07) + Math.sin(timeSec * 2 + b) * 4;
      const flap = Math.sin(timeSec * 7.5 + b * 1.9) * 3;
      ctx.beginPath();
      ctx.moveTo(bx - 6, by + flap);
      ctx.quadraticCurveTo(bx - 2, by - 3, bx, by);
      ctx.quadraticCurveTo(bx + 2, by - 3, bx + 6, by + flap);
      ctx.stroke();
    }
  } else if (stage.id === 'glacier' || stage.id === 'volcano') {
    ctx.fillStyle = stage.id === 'volcano' ? 'rgba(251, 146, 60, 0.42)' : 'rgba(241, 245, 249, 0.45)';
    for (let m = 0; m < 18; m++) {
      const mx = (((m * 149 - camera.x * 0.08 - timeSec * 18) % width) + width) % width;
      const my =
        stage.id === 'volcano'
          ? height - (((m * 71 + timeSec * 24) % Math.max(80, height * 0.72)))
          : (((m * 71 + timeSec * 26) % Math.max(80, height * 0.78)));
      ctx.fillRect(mx, my, 2.2, 2.2);
    }
  }

  if (stage.id === 'moonnight') {
    // Distant misty hills + city skyline backdrop with lit skyscraper windows
    drawParallaxRidge(ctx, width, height, camera.x * 0.06, height * 0.56, 75, 0.0019, '#0B1324', false);
    drawCitySkyline(ctx, width, height, camera.x * 0.16, regionIdx);
  } else {
    // 3-layer realistic atmospheric depth mountain ranges with sunlit/shaded relief
    drawParallaxRidge(
      ctx,
      width,
      height,
      camera.x * 0.07,
      height * 0.56,
      118,
      0.0019,
      adjustHex(stage.mountainFar, 26),
      stage.id === 'glacier' || stage.id === 'countryside'
    );
    drawParallaxRidge(
      ctx,
      width,
      height,
      camera.x * 0.15,
      height * 0.64,
      98,
      0.0027,
      stage.mountainFar,
      stage.id === 'glacier' || stage.id === 'countryside'
    );
    drawParallaxRidge(
      ctx,
      width,
      height,
      camera.x * 0.32,
      height * 0.74,
      72,
      0.0044,
      stage.mountainNear,
      false
    );
  }

  // Atmospheric horizon mist & valley haze
  ctx.fillStyle = cachedSky.mistGrad;
  ctx.fillRect(0, height * 0.5, width, height * 0.5);

  // Camera Shake from trauma^2 (respects Driving Settings toggle)
  const shakePower = cameraShakeEnabled ? car.trauma * car.trauma : 0;
  const shakeX = shakePower * (Math.sin(timeSec * 57) * 14);
  const shakeY = shakePower * (Math.cos(timeSec * 63) * 14);

  // World Space Transform
  ctx.save();
  ctx.translate(width * 0.5 + shakeX, height * 0.54 + shakeY);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  const viewHalfW = (width * 0.65) / camera.zoom;
  const minVisX = camera.x - viewHalfW - 140;
  const maxVisX = camera.x + viewHalfW + 140;

  // 2. Render Subterranean Tunnels Backdrop (behind car & floor)
  for (const tun of world.tunnels) {
    if (tun.x2 < minVisX || tun.x1 > maxVisX) continue;
    drawTunnelBackdrop(
      ctx,
      world,
      tun.x1,
      tun.x2,
      tun.roofY,
      tun.roofYEnd ?? tun.roofY,
      stage,
      timeSec
    );
  }

  // 3. Render Main Terrain Strata & Surface
  drawTerrainBody(ctx, world, stage, minVisX, maxVisX, camera.y + height / camera.zoom + 300);

  // 4. Render Elevated Platforms / Bridges & Tunnel Roofs
  for (const plat of world.platforms) {
    if (plat.x2 < minVisX || plat.x1 > maxVisX) continue;
    drawPlatformBridge(ctx, plat, stage);
  }

  // 5. Render Tunnel Overhang Roof Caps
  for (const tun of world.tunnels) {
    if (tun.x2 < minVisX || tun.x1 > maxVisX) continue;
    drawTunnelArchCap(ctx, tun.x1, tun.x2, tun.roofY, tun.roofYEnd ?? tun.roofY, stage);
  }

  // 6. Render Road Signposts (100m markers, Finish Arch & Secret Hints)
  drawMileMarkersAndSigns(ctx, world, minVisX, maxVisX);
  if (!isTitleMode) {
    drawLevelFinishGate(ctx, world, levelNumber, levelTargetM, minVisX, maxVisX);
  }

  // 7. Render Breakable Crates
  for (const crate of world.crates) {
    if (crate.broken || crate.x < minVisX || crate.x > maxVisX) continue;
    drawWoodenCrate(ctx, crate.x, crate.y, crate.width, crate.height);
  }

  // 8. Render Fuel Jerrycans
  for (const f of world.fuels) {
    if (f.collected || f.x < minVisX || f.x > maxVisX) continue;
    drawFuelCan(ctx, f.x, f.y + Math.sin(timeSec * 3.4 + f.id) * 3, timeSec);
  }

  // 9. Render Collectible Coins
  for (const coin of world.coins) {
    if (coin.collected || coin.x < minVisX || coin.x > maxVisX) continue;
    drawCoin(ctx, coin.x, coin.y + Math.sin(timeSec * 4.2 + coin.id * 0.6) * 2.5, coin.value, timeSec + coin.id * 0.3);
  }

  // 10. Render Vehicle + Suspension + Articulated Driver
  drawVehicleWithDriver(ctx, car, spec, driver, style, input, timeSec);

  // 11. Render Pooled Particles
  for (let i = 0; i < particles.items.length; i++) {
    const p = particles.items[i];
    if (!p.active || p.x < minVisX || p.x > maxVisX) continue;
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    if (p.kind === 'wood') {
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.25, p.size, p.size * 0.5);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // 12. Render Floating Popups (+Coins / +Fuel)
  if (!isTitleMode) {
    ctx.textAlign = 'center';
    ctx.font = '700 18px "Barlow Condensed", sans-serif';
    for (const pop of popups) {
      const alpha = Math.max(0, pop.life / pop.maxLife);
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  ctx.restore();
  ctx.restore();
}

function drawClouds(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camX: number,
  timeSec: number
) {
  for (let i = 0; i < 7; i++) {
    const span = width + 440;
    const rawX = (i * 310 - camX * 0.045 + timeSec * (5 + (i % 3) * 2)) % span;
    const cx = rawX < -220 ? rawX + span : rawX;
    const cy = height * (0.11 + (i % 4) * 0.072);
    const scale = 0.85 + (i % 3) * 0.28;

    // Soft shaded cloud underbelly
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.beginPath();
    ctx.ellipse(cx + 28 * scale, cy + 8 * scale, 52 * scale, 13 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit volumetric cloud puffs
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.arc(cx, cy, 22 * scale, 0, Math.PI * 2);
    ctx.arc(cx + 25 * scale, cy - 11 * scale, 30 * scale, 0, Math.PI * 2);
    ctx.arc(cx + 55 * scale, cy - 2 * scale, 22 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParallaxRidge(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scrollX: number,
  baseY: number,
  amp: number,
  freq: number,
  color: string,
  snowCaps = false
) {
  const step = 22;
  let ptCount = 0;
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let sx = 0; sx <= width + step && ptCount < RIDGE_X_BUF.length; sx += step) {
    const wx = sx + scrollX;
    const y =
      baseY -
      Math.abs(Math.sin(wx * freq) * amp) -
      Math.sin(wx * freq * 2.3 + 1.1) * (amp * 0.36) -
      Math.cos(wx * freq * 5.1) * (amp * 0.14);
    RIDGE_X_BUF[ptCount] = sx;
    RIDGE_Y_BUF[ptCount] = y;
    ptCount++;
    ctx.lineTo(sx, y);
  }
  ctx.lineTo(width, height);
  ctx.closePath();

  const ridgeGrad = ctx.createLinearGradient(0, baseY - amp * 1.4, 0, height);
  ridgeGrad.addColorStop(0, adjustHex(color, 22));
  ridgeGrad.addColorStop(0.45, color);
  ridgeGrad.addColorStop(1, adjustHex(color, -24));
  ctx.fillStyle = ridgeGrad;
  ctx.fill();

  // Sculpted 3D mountain shadow slope ribs on leeward sides of peaks
  ctx.fillStyle = 'rgba(0, 0, 0, 0.11)';
  for (let i = 1; i < ptCount - 1; i++) {
    const px = RIDGE_X_BUF[i];
    const py = RIDGE_Y_BUF[i];
    if (py < baseY - amp * 0.72 && RIDGE_Y_BUF[i - 1] >= py && RIDGE_Y_BUF[i + 1] >= py) {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + 12, py + amp * 0.48);
      ctx.lineTo(px + 42, py + amp * 0.64);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Subtle snowy alpine summit dustings when applicable
  if (snowCaps) {
    ctx.fillStyle = 'rgba(241, 245, 249, 0.32)';
    for (let i = 1; i < ptCount - 1; i++) {
      const px = RIDGE_X_BUF[i];
      const py = RIDGE_Y_BUF[i];
      if (py < baseY - amp * 0.92 && RIDGE_Y_BUF[i - 1] >= py && RIDGE_Y_BUF[i + 1] >= py) {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 22, py + 24);
        ctx.lineTo(px - 6, py + 18);
        ctx.lineTo(px + 8, py + 26);
        ctx.lineTo(px + 24, py + 22);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Sunlit atmospheric rim highlight along distant crests
  ctx.beginPath();
  for (let i = 0; i < ptCount; i++) {
    if (i === 0) ctx.moveTo(RIDGE_X_BUF[i], RIDGE_Y_BUF[i]);
    else ctx.lineTo(RIDGE_X_BUF[i], RIDGE_Y_BUF[i]);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawCitySkyline(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scrollX: number,
  regionIdx: number
) {
  const groundLine = height * 0.78;
  const blockW = 86;
  const startIdx = Math.floor(scrollX / blockW) - 1;
  const count = Math.ceil(width / blockW) + 3;

  // Pass 1: Building silhouettes + rooftop penthouses/antennas
  for (let idx = startIdx; idx < startIdx + count; idx++) {
    const hash = Math.abs(Math.sin(idx * 12.9898) * 43758.5453) % 1;
    const bx = idx * blockW - scrollX;
    const bw = 62 + Math.floor(hash * 24);
    const bh = 110 + Math.floor(((hash * 7.3) % 1) * (regionIdx === 2 ? 195 : 155));
    const by = groundLine - bh;

    ctx.fillStyle = idx % 2 === 0 ? '#0F172A' : '#16223B';
    ctx.fillRect(bx, by, bw, bh + height * 0.3);
    // Subtle skyscraper rim highlight
    ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.fillRect(bx, by, 3, bh);

    if (hash > 0.62) {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(bx + bw * 0.25, by - 14, bw * 0.5, 14);
      ctx.fillStyle = regionIdx === 2 ? '#38BDF8' : '#EF4444';
      ctx.fillRect(bx + bw * 0.48, by - 24, 3, 10);
    }
  }

  // Pass 2: Batched glowing windows (only 3 fillStyle changes total across entire skyline!)
  const winColors = [
    'rgba(56, 189, 248, 0.72)',
    'rgba(253, 224, 71, 0.78)',
    'rgba(251, 191, 36, 0.54)',
  ];
  for (let colorBucket = 0; colorBucket < 3; colorBucket++) {
    ctx.fillStyle = winColors[colorBucket];
    for (let idx = startIdx; idx < startIdx + count; idx++) {
      const hash = Math.abs(Math.sin(idx * 12.9898) * 43758.5453) % 1;
      const bx = idx * blockW - scrollX;
      const bh = 110 + Math.floor(((hash * 7.3) % 1) * (regionIdx === 2 ? 195 : 155));
      const by = groundLine - bh;
      const rows = Math.floor((bh - 20) / 16);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < 4; c++) {
          const winSeed = (idx * 31 + r * 17 + c * 13) % 11;
          if (winSeed > 4) continue;
          const bucket = winSeed === 0 ? 0 : winSeed === 1 ? 1 : 2;
          if (bucket !== colorBucket) continue;
          ctx.fillRect(bx + 8 + c * 13, by + 10 + r * 16, 7, 9);
        }
      }
    }
  }
}

function drawTerrainBody(
  ctx: CanvasRenderingContext2D,
  world: WorldStageData,
  stage: StageConfig,
  minX: number,
  maxX: number,
  bottomY: number
) {
  const step = 12;
  const startX = Math.floor(minX / step) * step;
  const endX = Math.ceil(maxX / step) * step;

  // Sample visible terrain height once into pre-allocated Float32Array
  let count = 0;
  let ySum = 0;
  for (let x = startX; x <= endX && count < TERRAIN_Y_BUF.length; x += step) {
    const ty = getTerrainHeightAt(world, x);
    TERRAIN_Y_BUF[count++] = ty;
    ySum += ty;
  }
  if (count < 2) return;
  const avgY = ySum / count;
  const lastSampleX = startX + (count - 1) * step;

  const sampleY = (x: number): number => {
    const idx = Math.floor((x - startX) / step);
    if (idx < 0) return TERRAIN_Y_BUF[0];
    if (idx >= count - 1) return TERRAIN_Y_BUF[count - 1];
    const frac = (x - (startX + idx * step)) / step;
    return TERRAIN_Y_BUF[idx] + (TERRAIN_Y_BUF[idx + 1] - TERRAIN_Y_BUF[idx]) * frac;
  };

  // Deep soil & strata polygon
  ctx.beginPath();
  ctx.moveTo(startX, bottomY);
  for (let i = 0; i < count; i++) {
    ctx.lineTo(startX + i * step, TERRAIN_Y_BUF[i]);
  }
  ctx.lineTo(lastSampleX, bottomY);
  ctx.closePath();

  // Anchor soil gradient relative to average visible terrain elevation so mountains & valleys shade seamlessly
  const soilGrad = ctx.createLinearGradient(0, avgY - 40, 0, avgY + 420);
  soilGrad.addColorStop(0, stage.soilTop);
  soilGrad.addColorStop(1, stage.soilDeep);
  ctx.fillStyle = soilGrad;
  ctx.fill();

  // Sedimentary rock strata stripes inside soil (using cached buffer!)
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.lineWidth = 10;
  for (let offset = 52; offset <= 196; offset += 52) {
    ctx.beginPath();
    for (let i = 0; i < count; i += 3) {
      const x = startX + i * step;
      const y = TERRAIN_Y_BUF[i] + offset + Math.sin(x * 0.015) * 6;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Volcanic deep lava ember veins inside soil
  if (stage.id === 'volcano') {
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.28)';
    ctx.lineWidth = 3.5;
    for (let offset = 78; offset <= 168; offset += 90) {
      ctx.beginPath();
      for (let i = 0; i < count; i += 4) {
        const x = startX + i * step;
        const y = TERRAIN_Y_BUF[i] + offset + Math.cos(x * 0.025) * 9;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  // Embedded multi-tone rocks & pebbles deterministically placed
  for (let x = Math.floor(startX / 84) * 84; x <= lastSampleX; x += 84) {
    const h = (Math.abs(Math.sin(x * 0.137)) * 1000) % 1;
    const ry = sampleY(x) + 28 + h * 74;
    const rad = 5 + (Math.abs(x * 17) % 7);
    ctx.fillStyle = stage.rockAccent;
    ctx.beginPath();
    ctx.ellipse(x, ry, rad * 1.4, rad * 0.85, (x % 5) * 0.3, 0, Math.PI * 2);
    ctx.fill();
    // Subtle sunlit top facet on boulder
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.ellipse(x - 1, ry - rad * 0.3, rad * 0.85, rad * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Top surface turf/ice/sandstone crust
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const x = startX + i * step;
    if (i === 0) ctx.moveTo(x, TERRAIN_Y_BUF[i]);
    else ctx.lineTo(x, TERRAIN_Y_BUF[i]);
  }
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stage.surfaceEdge;
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const x = startX + i * step;
    if (i === 0) ctx.moveTo(x, TERRAIN_Y_BUF[i] - 2);
    else ctx.lineTo(x, TERRAIN_Y_BUF[i] - 2);
  }
  ctx.lineWidth = 8;
  ctx.strokeStyle = stage.surfaceTop;
  ctx.stroke();

  // Crisp realistic sunlit crown edge along road surface
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const x = startX + i * step;
    if (i === 0) ctx.moveTo(x, TERRAIN_Y_BUF[i] - 5);
    else ctx.lineTo(x, TERRAIN_Y_BUF[i] - 5);
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = adjustHex(stage.surfaceTop, 32);
  ctx.stroke();

  // Fine gravel & tire-track surface speckles
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  for (let x = Math.floor(startX / 22) * 22; x <= lastSampleX; x += 22) {
    const y = sampleY(x) + 1 + (Math.abs(x * 7) % 5);
    ctx.fillRect(x, y, 3, 2);
  }

  // Surface realism per biome
  if (stage.id === 'countryside') {
    ctx.strokeStyle = '#6A9B47';
    ctx.lineWidth = 2;
    for (let x = Math.floor(startX / 26) * 26; x <= lastSampleX; x += 26) {
      const y = sampleY(x) - 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y - 7);
      ctx.moveTo(x + 2, y);
      ctx.lineTo(x + 4, y - 8);
      ctx.stroke();
    }
    // Small meadow wildflowers
    for (let x = Math.floor(startX / 78) * 78; x <= lastSampleX; x += 78) {
      const y = sampleY(x) - 9;
      ctx.fillStyle = Math.abs(x) % 2 === 0 ? '#FEF08A' : '#FFFFFF';
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
  } else if (stage.id === 'moonnight') {
    // Highway dashed amber center stripes + reflective roadside catseyes
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.5;
    for (let x = Math.floor(startX / 44) * 44; x <= lastSampleX; x += 44) {
      const y1 = sampleY(x) - 1.5;
      const y2 = sampleY(x + 18) - 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y1);
      ctx.lineTo(x + 18, y2);
      ctx.stroke();
    }
    ctx.fillStyle = '#38BDF8';
    for (let x = Math.floor(startX / 132) * 132; x <= lastSampleX; x += 132) {
      ctx.fillRect(x, sampleY(x) - 6, 4, 2.5);
    }
  } else if (stage.id === 'glacier') {
    ctx.fillStyle = '#E2E8F0';
    for (let x = Math.floor(startX / 58) * 58; x <= lastSampleX; x += 58) {
      const y = sampleY(x) - 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y - 8);
      ctx.lineTo(x + 4, y);
      ctx.closePath();
      ctx.fill();
    }
  } else if (stage.id === 'desert' || stage.id === 'canyon') {
    // Wind-rippled sand streaks & scrub tufts
    ctx.strokeStyle = 'rgba(255, 237, 213, 0.25)';
    ctx.lineWidth = 1.6;
    for (let x = Math.floor(startX / 66) * 66; x <= lastSampleX; x += 66) {
      const y = sampleY(x) + 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 16, sampleY(x + 16) + 3);
      ctx.stroke();
    }
  }
}

function drawTunnelBackdrop(
  ctx: CanvasRenderingContext2D,
  world: WorldStageData,
  x1: number,
  x2: number,
  roofY1: number,
  roofY2: number,
  stage: StageConfig,
  timeSec: number
) {
  // Dark cavern interior wall matching sloped tunnel ceiling
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x1, roofY1);
  ctx.lineTo(x2, roofY2);
  for (let x = x2; x >= x1; x -= 20) {
    ctx.lineTo(x, getTerrainHeightAt(world, x) + 10);
  }
  ctx.closePath();
  ctx.fillStyle = '#181412';
  ctx.fill();

  // Mine timber support frames & glowing warm lanterns hanging along sloped ceiling
  const span = x2 - x1;
  const posts = 5;
  for (let i = 1; i < posts; i++) {
    const t = i / posts;
    const px = x1 + span * t;
    const roofAtP = roofY1 + (roofY2 - roofY1) * t;
    const floorY = getTerrainHeightAt(world, px);

    // Timber pillar
    ctx.fillStyle = '#4B3222';
    ctx.fillRect(px - 6, roofAtP, 12, Math.max(20, floorY - roofAtP));

    // Lantern glow
    const flicker = 0.88 + Math.sin(timeSec * 8 + i * 2.1) * 0.12;
    const lx = px;
    const ly = roofAtP + 26;
    const glow = ctx.createRadialGradient(lx, ly, 3, lx, ly, 68 * flicker);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.52)');
    glow.addColorStop(0.5, 'rgba(245, 158, 11, 0.16)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, 68 * flicker, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FCD34D';
    ctx.fillRect(lx - 4, ly - 5, 8, 10);
  }
  void stage;
  ctx.restore();
}

function drawTunnelArchCap(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  roofY1: number,
  roofY2: number,
  stage: StageConfig
) {
  const roofAt = (x: number) => {
    const t = Math.max(0, Math.min(1, (x - x1) / Math.max(1, x2 - x1)));
    return roofY1 + (roofY2 - roofY1) * t;
  };

  // Overhead sloped rock slab matching upper deck (-26px above roofY) with stalactite bottom edge
  ctx.save();
  ctx.fillStyle = stage.soilDeep;
  ctx.beginPath();
  ctx.moveTo(x1 - 16, roofY1 - 26);
  ctx.lineTo(x2 + 16, roofY2 - 26);
  ctx.lineTo(x2 + 10, roofY2 + 8);
  for (let x = x2; x >= x1; x -= 28) {
    const jag = Math.abs(Math.sin(x * 0.19)) * 12;
    ctx.lineTo(x, roofAt(x) + jag);
  }
  ctx.lineTo(x1 - 10, roofY1 + 8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = stage.surfaceTop;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x1 - 16, roofY1 - 26);
  ctx.lineTo(x2 + 16, roofY2 - 26);
  ctx.stroke();
  ctx.restore();
}

function drawPlatformBridge(
  ctx: CanvasRenderingContext2D,
  plat: WorldStageData['platforms'][number],
  stage: StageConfig
) {
  ctx.save();
  const dx = plat.x2 - plat.x1;
  const dy = plat.y2 - plat.y1;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);

  ctx.translate(plat.x1, plat.y1);
  ctx.rotate(angle);

  if (plat.material === 'wood') {
    // Truss underside
    ctx.fillStyle = '#4A2F1D';
    ctx.fillRect(0, 6, len, 7);
    // Individual wooden planks
    const plankW = 18;
    for (let px = 0; px < len; px += plankW + 3) {
      ctx.fillStyle = (px / 21) % 2 === 0 ? '#8D5B36' : '#784C2C';
      ctx.fillRect(px, -3, Math.min(plankW, len - px), 9);
      ctx.strokeStyle = '#3B2314';
      ctx.lineWidth = 1;
      ctx.strokeRect(px, -3, Math.min(plankW, len - px), 9);
    }
  } else if (plat.material === 'steel') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, -3, len, 11);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(0, -3, len, 3);
    // Riveted cross truss
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    for (let px = 0; px < len - 24; px += 28) {
      ctx.beginPath();
      ctx.moveTo(px, 8);
      ctx.lineTo(px + 14, 20);
      ctx.lineTo(px + 28, 8);
      ctx.stroke();
    }
  } else {
    // Rock bridge deck
    ctx.fillStyle = stage.soilTop;
    ctx.fillRect(0, -2, len, 14);
    ctx.fillStyle = stage.surfaceTop;
    ctx.fillRect(0, -4, len, 6);
  }
  ctx.restore();
}

function drawMileMarkersAndSigns(
  ctx: CanvasRenderingContext2D,
  world: WorldStageData,
  minX: number,
  maxX: number
) {
  // Start-line wooden gantry at 0m (x = 80)
  if (80 >= minX - 60 && 80 <= maxX + 60) {
    const sy = getTerrainHeightAt(world, 80);
    ctx.fillStyle = '#4A2F1D';
    ctx.fillRect(145, sy - 118, 8, 118);
    ctx.fillStyle = '#18181B';
    ctx.fillRect(112, sy - 128, 74, 24);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.strokeRect(112, sy - 128, 74, 24);
    ctx.fillStyle = '#FCD34D';
    ctx.font = '800 13px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('START', 149, sy - 111);
  }

  // Background environmental props along hills (Forest, City, Cold Desert, Canyon, Hot Desert, Volcano)
  const propStep = world.stageId === 'countryside' ? 110 : 155;
  const startProp = Math.floor(minX / propStep) * propStep;
  for (let px = startProp; px <= maxX; px += propStep) {
    if (px < 170) continue;
    const py = getTerrainHeightAt(world, px);
    if (world.stageId === 'countryside') {
      // Realistic multi-tiered pine & deciduous trees + mossy roadside boulders
      const h = 52 + ((Math.abs(px * 13) % 34));
      if (Math.abs(px) % 3 === 0) {
        // Broadleaf oak/cedar silhouette
        ctx.fillStyle = '#4A2F1D';
        ctx.fillRect(px - 4, py - 26, 8, 26);
        ctx.fillStyle = '#1E4628';
        ctx.beginPath();
        ctx.arc(px - 10, py - 34, 15, 0, Math.PI * 2);
        ctx.arc(px + 10, py - 32, 14, 0, Math.PI * 2);
        ctx.arc(px, py - 44, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2F663C';
        ctx.beginPath();
        ctx.arc(px + 4, py - 45, 11, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 3-tier alpine pine with sunlit foliage highlights
        ctx.fillStyle = '#3E2716';
        ctx.fillRect(px - 3.5, py - 22, 7, 22);
        const tiers = [
          { yOff: 14, w: 22, hT: h * 0.48, c: '#173B21' },
          { yOff: 30, w: 18, hT: h * 0.45, c: '#1E4D2B' },
          { yOff: 44, w: 13, hT: h * 0.4, c: '#2D6A3E' },
        ];
        for (const t of tiers) {
          ctx.fillStyle = t.c;
          ctx.beginPath();
          ctx.moveTo(px, py - t.yOff - t.hT);
          ctx.lineTo(px - t.w, py - t.yOff);
          ctx.lineTo(px + t.w, py - t.yOff);
          ctx.closePath();
          ctx.fill();
        }
      }
      // Small mossy roadside boulder every 2nd tree
      if (Math.abs(px) % 2 === 0) {
        const bx = px + 28;
        const by = getTerrainHeightAt(world, bx);
        ctx.fillStyle = '#57534E';
        ctx.beginPath();
        ctx.ellipse(bx, by - 3, 10, 6, 0, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#4D7C0F';
        ctx.beginPath();
        ctx.ellipse(bx + 2, by - 5, 7, 3, 0, Math.PI, 0);
        ctx.fill();
      }
    } else if (world.stageId === 'glacier') {
      // Cold desert faceted ice/granite boulders + snowdrifts
      const h = 30 + (Math.abs(px * 7) % 20);
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(px - 18, py + 2);
      ctx.lineTo(px - 7, py - h);
      ctx.lineTo(px + 9, py - h * 0.78);
      ctx.lineTo(px + 18, py + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(px - 11, py - h * 0.55);
      ctx.lineTo(px - 7, py - h);
      ctx.lineTo(px + 9, py - h * 0.78);
      ctx.lineTo(px + 2, py - h * 0.35);
      ctx.closePath();
      ctx.fill();
    } else if (world.stageId === 'moonnight') {
      // Glowing city highway streetlamps casting warm pools + signals
      ctx.fillStyle = '#334155';
      ctx.fillRect(px - 2.5, py - 76, 5, 76);
      ctx.fillRect(px - 2, py - 76, 22, 3.5);
      const lampCone = ctx.createRadialGradient(px + 17, py - 68, 2, px + 17, py - 34, 48);
      lampCone.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
      lampCone.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = lampCone;
      ctx.beginPath();
      ctx.arc(px + 17, py - 56, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(px + 13, py - 73, 8, 4);
      if (Math.abs(px) % 3 === 0) {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(px - 14, py - 46, 12, 22);
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.arc(px - 8, py - 39, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (world.stageId === 'desert') {
      // Realistic desert date palm with layered curved fronds + sandstone rock
      const h = 46 + (Math.abs(px * 9) % 24);
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(px, py + 2);
      ctx.quadraticCurveTo(px + 7, py - h * 0.5, px + 3, py - h);
      ctx.stroke();
      ctx.strokeStyle = '#3F6212';
      ctx.lineWidth = 3.2;
      for (let a = -2; a <= 2; a++) {
        ctx.beginPath();
        ctx.moveTo(px + 3, py - h);
        ctx.quadraticCurveTo(px + 3 + a * 11, py - h - 10, px + 3 + a * 17, py - h + 6);
        ctx.stroke();
      }
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.ellipse(px + 18, py - 2, 11, 5.5, 0, Math.PI, 0);
      ctx.fill();
    } else if (world.stageId === 'volcano') {
      // Jagged basalt crag & glowing magma spire
      const h = 38 + (Math.abs(px * 13) % 24);
      ctx.fillStyle = '#1C1917';
      ctx.beginPath();
      ctx.moveTo(px, py - h);
      ctx.lineTo(px - 17, py + 2);
      ctx.lineTo(px + 17, py + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.34)';
      ctx.beginPath();
      ctx.arc(px, py - 4, 15, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#F97316';
      ctx.fillRect(px - 2, py - h + 6, 4, 14);
    } else {
      // Stratified Redrock sandstone mesa column + desert cactus
      const h = 40 + (Math.abs(px * 11) % 26);
      ctx.fillStyle = '#7D3B24';
      ctx.fillRect(px - 9, py - h, 18, h + 2);
      ctx.fillStyle = '#B85A34';
      ctx.fillRect(px - 11, py - h, 22, 6);
      ctx.fillStyle = '#D97706';
      ctx.fillRect(px - 9, py - h * 0.55, 18, 3);
      if (Math.abs(px) % 2 === 0) {
        const cx = px + 26;
        const cy = getTerrainHeightAt(world, cx);
        ctx.fillStyle = '#3F6212';
        ctx.fillRect(cx - 3, cy - 26, 6, 26);
        ctx.fillRect(cx - 10, cy - 20, 7, 4);
        ctx.fillRect(cx - 10, cy - 25, 4, 9);
      }
    }
  }

  // 100m Milestone posts
  const startM = Math.max(100, Math.floor(minX / PIXELS_PER_METER / 100) * 100);
  const endM = Math.ceil(maxX / PIXELS_PER_METER / 100) * 100;
  for (let m = startM; m <= endM; m += 100) {
    const sx = 80 + m * PIXELS_PER_METER;
    const sy = getTerrainHeightAt(world, sx);
    ctx.fillStyle = '#5C4033';
    ctx.fillRect(sx - 3, sy - 44, 6, 44);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(sx - 22, sy - 54, 44, 20);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx - 22, sy - 54, 44, 20);
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${m}m`, sx, sy - 40);
  }

  // Dual-route speed-split clue signposts ahead of bridge/underpass approaches
  for (const sec of world.secretAreas) {
    const signX = sec.startX - 185;
    if (signX < minX || signX > maxX) continue;
    const sy = getTerrainHeightAt(world, signX);
    ctx.fillStyle = '#4A2F1D';
    ctx.fillRect(signX - 3, sy - 66, 6, 66);
    ctx.fillStyle = '#0F172A';
    roundRectPath(ctx, signX - 42, sy - 86, 84, 34, 4);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FCD34D';
    ctx.font = '800 10px "Barlow Condensed", sans-serif';
    ctx.fillText(sec.kind === 'bridge' ? 'FAST ↑ BRIDGE' : 'FAST ↑ OVERPASS', signX, sy - 73);
    ctx.fillStyle = '#38BDF8';
    ctx.fillText('SLOW ↓ UNDERPASS', signX, sy - 59);
  }
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawWoodenCrate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#9A6338';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = '#4A2C16';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 2, -h / 2 + 2);
  ctx.lineTo(w / 2 - 2, h / 2 - 2);
  ctx.moveTo(w / 2 - 2, -h / 2 + 2);
  ctx.lineTo(-w / 2 + 2, h / 2 - 2);
  ctx.stroke();
  ctx.restore();
}

function drawFuelCan(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeSec: number
) {
  ctx.save();
  ctx.translate(x, y);
  const pulse = 0.85 + Math.sin(timeSec * 5) * 0.15;
  ctx.fillStyle = `rgba(239, 68, 68, ${0.18 * pulse})`;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#DC2626';
  roundRectPath(ctx, -13, -15, 26, 30, 4);
  ctx.fill();
  ctx.strokeStyle = '#7F1D1D';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FACC15';
  ctx.fillRect(4, -20, 6, 6);
  ctx.fillStyle = '#991B1B';
  ctx.fillRect(-8, -12, 10, 5);

  ctx.strokeStyle = '#FCA5A5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6, -2);
  ctx.lineTo(6, 9);
  ctx.moveTo(6, -2);
  ctx.lineTo(-6, 9);
  ctx.stroke();
  ctx.restore();
}

function drawLevelFinishGate(
  ctx: CanvasRenderingContext2D,
  world: WorldStageData,
  levelNumber: number,
  targetM: number,
  minVisX: number,
  maxVisX: number
) {
  const gx = 80 + targetM * PIXELS_PER_METER;
  if (gx < minVisX - 80 || gx > maxVisX + 80) return;
  const gy = getTerrainHeightAt(world, gx);

  ctx.save();
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(gx - 4, gy - 155, 8, 155);
  ctx.fillStyle = '#18181B';
  for (let y = gy - 150; y < gy; y += 22) {
    ctx.fillRect(gx - 4, y, 8, 11);
  }

  ctx.fillStyle = '#18181B';
  roundRectPath(ctx, gx - 58, gy - 182, 116, 34, 6);
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  for (let c = 0; c < 8; c++) {
    ctx.fillStyle = c % 2 === 0 ? '#FAFAF9' : '#18181B';
    ctx.fillRect(gx - 48 + c * 12, gy - 178, 12, 6);
  }

  ctx.fillStyle = '#FCD34D';
  ctx.font = '800 14px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`LVL ${levelNumber} FINISH`, gx, gy - 154);
  ctx.restore();
}

function drawCoin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  value: 1 | 5 | 10 | 25 | 100,
  phase: number
) {
  const spinWidth = Math.max(0.24, Math.abs(Math.cos(phase)));
  const radius = value >= 100 ? 16 : value >= 25 ? 14 : value >= 10 ? 12.5 : 11;
  const fill =
    value >= 100
      ? '#38BDF8'
      : value >= 25
        ? '#F59E0B'
        : value >= 10
          ? '#FACC15'
          : '#EAB308';
  const rim =
    value >= 100
      ? '#0369A1'
      : value >= 25
        ? '#B45309'
        : '#A16207';

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(spinWidth, 1);

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = rim;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (spinWidth > 0.5) {
    ctx.fillStyle = '#451A03';
    ctx.font = `800 ${radius > 13 ? 10 : 9}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(value), 0, 1);
  }
  ctx.restore();
}

function adjustHex(hex: string, amount: number): string {
  const key = `${hex}|${amount}`;
  const cached = HEX_CACHE.get(key);
  if (cached) return cached;

  let r = 0;
  let g = 0;
  let b = 0;
  if (hex.startsWith('rgb')) {
    const m = hex.match(/\d+/g);
    if (!m || m.length < 3) return hex;
    r = Number(m[0]);
    g = Number(m[1]);
    b = Number(m[2]);
  } else {
    const clean = hex.replace('#', '');
    const full =
      clean.length === 3
        ? clean
            .split('')
            .map((c) => c + c)
            .join('')
        : clean;
    const num = parseInt(full, 16);
    if (Number.isNaN(num)) return hex;
    r = (num >> 16) & 255;
    g = (num >> 8) & 255;
    b = num & 255;
  }
  const cr = Math.max(0, Math.min(255, r + amount)).toString(16).padStart(2, '0');
  const cg = Math.max(0, Math.min(255, g + amount)).toString(16).padStart(2, '0');
  const cb = Math.max(0, Math.min(255, b + amount)).toString(16).padStart(2, '0');
  const out = `#${cr}${cg}${cb}`;
  if (HEX_CACHE.size < 256) {
    HEX_CACHE.set(key, out);
  }
  return out;
}

function makeBodyGradient(
  ctx: CanvasRenderingContext2D,
  topY: number,
  botY: number,
  paintColor: string
): CanvasGradient {
  const g = ctx.createLinearGradient(0, topY, 0, botY);
  g.addColorStop(0, adjustHex(paintColor, 54));
  g.addColorStop(0.22, adjustHex(paintColor, 20));
  g.addColorStop(0.46, paintColor);
  g.addColorStop(0.55, adjustHex(paintColor, 26));
  g.addColorStop(0.75, adjustHex(paintColor, -14));
  g.addColorStop(1, adjustHex(paintColor, -58));
  return g;
}

function makeChromeGradient(
  ctx: CanvasRenderingContext2D,
  topY: number,
  botY: number
): CanvasGradient {
  const g = ctx.createLinearGradient(0, topY, 0, botY);
  g.addColorStop(0, '#F8FAFC');
  g.addColorStop(0.35, '#94A3B8');
  g.addColorStop(0.6, '#E2E8F0');
  g.addColorStop(1, '#334155');
  return g;
}

function drawGlassPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r = 3
) {
  const g = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
  g.addColorStop(0, '#1E293B');
  g.addColorStop(0.55, '#334155');
  g.addColorStop(1, '#0F172A');
  ctx.fillStyle = g;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = '#090D16';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Interior bucket headrest & steering wheel silhouette behind glass
  ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
  roundRectPath(ctx, x + 3, y + h - 9, 7, 8, 2);
  ctx.fill();

  // Crisp diagonal glass sky glint
  ctx.save();
  ctx.globalAlpha = 0.36;
  ctx.fillStyle = '#BAE6FD';
  ctx.beginPath();
  ctx.moveTo(x + 3, y + 2);
  ctx.lineTo(x + Math.min(w - 3, 13), y + 2);
  ctx.lineTo(x + Math.min(w - 3, 6), y + h - 2);
  ctx.lineTo(x + 2, y + h - 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHeadlightCluster(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  r: number,
  beamLen = 58
) {
  // Subtle warm volumetric beam cone
  const beamGrad = ctx.createLinearGradient(hx, hy, hx + beamLen, hy);
  beamGrad.addColorStop(0, 'rgba(254, 249, 195, 0.34)');
  beamGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(hx, hy - r * 0.7);
  ctx.lineTo(hx + beamLen, hy - r * 3.4);
  ctx.lineTo(hx + beamLen, hy + r * 3.4);
  ctx.lineTo(hx, hy + r * 0.7);
  ctx.closePath();
  ctx.fill();

  // Chrome projector housing + bright glass lens
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.arc(hx, hy, r + 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FEF9C3';
  ctx.beginPath();
  ctx.arc(hx, hy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(hx + r * 0.25, hy - r * 0.25, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

export function drawVehicleWithDriver(
  ctx: CanvasRenderingContext2D,
  car: CarPhysicsState,
  spec: VehicleSpec,
  driver: DriverSpec,
  style: VehicleCustomStyle,
  input: InputState,
  timeSec: number
) {
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  const fwdX = cos;
  const fwdY = sin;
  const downX = -sin;
  const downY = cos;

  // Project wheel coordinates onto chassis suspension axis and keep clamped strictly inside wheel-well travel
  const clampWheelVisual = (w: CarPhysicsState['frontWheel']) => {
    const mountX = car.x + fwdX * w.offsetX;
    const mountY = car.y + fwdY * w.offsetX;
    const rawExt = (w.worldX - mountX) * downX + (w.worldY - mountY) * downY;
    const clampedExt = Math.max(3, Math.min(spec.suspensionRest + 4.5, rawExt));
    return {
      wheel: w,
      visX: mountX + downX * clampedExt,
      visY: mountY + downY * clampedExt,
      localExt: clampedExt,
    };
  };

  const rearVis = clampWheelVisual(car.rearWheel);
  const frontVis = clampWheelVisual(car.frontWheel);
  const wheels = [rearVis, frontVis];

  // 0. Realistic ground contact shadow projected under tires/chassis when near surface
  if (car.rearWheel.onGround || car.frontWheel.onGround) {
    const sx = (rearVis.visX + frontVis.visX) * 0.5;
    const sy = Math.max(rearVis.visY + car.rearWheel.radius, frontVis.visY + car.frontWheel.radius) - 1;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(car.angle * 0.65);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 0, spec.chassisLength * 0.52, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 1. Clean hidden wheel-well undercarriage (no exposed suspension rods/coils — authentic real vehicle look)

  // 2. Draw Open-Cockpit Driver Behind Frame (or inside cabin behind glass)
  const drawDriverInside =
    spec.id === 'minibus' ||
    spec.id === 'sportcar' ||
    spec.id === 'rally' ||
    spec.id === 'rover';
  if (!drawDriverInside) {
    drawDriverCharacter(ctx, car, spec, driver);
  }

  // 3. Draw Realistic Sculpted Vehicle Body
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);

  const halfL = spec.chassisLength * 0.5;
  const h = spec.chassisHeight;

  // For motorcycles/scooter, connect sealed telescopic fork lowers & rear swingarm directly to wheel axles
  if (spec.id === 'dirtbike' || spec.id === 'superbike' || spec.id === 'chopper' || spec.id === 'scooter') {
    ctx.strokeStyle = spec.id === 'chopper' ? '#CBD5E1' : '#334155';
    ctx.lineWidth = spec.id === 'scooter' ? 4 : 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(spec.rearWheelOffsetX + 28, -2);
    ctx.lineTo(spec.rearWheelOffsetX, rearVis.localExt);
    ctx.moveTo(spec.frontWheelOffsetX - 18, -14);
    ctx.lineTo(spec.frontWheelOffsetX, frontVis.localExt);
    ctx.stroke();
  }

  switch (spec.id) {
    case 'dirtbike':
      drawDirtBikeBody(ctx, spec, halfL, h, style, input);
      break;
    case 'scooter':
      drawScooterBody(ctx, spec, halfL, h, style, input);
      break;
    case 'superbike':
      drawSuperbikeBody(ctx, spec, halfL, h, style, input);
      break;
    case 'chopper':
      drawChopperBody(ctx, spec, halfL, h, style, input);
      break;
    case 'minibus':
      drawMiniBusBody(ctx, spec, halfL, h, style, input);
      break;
    case 'monster':
      drawMonsterTruckBody(ctx, spec, halfL, h, style, input, false);
      break;
    case 'megamonster':
      drawMonsterTruckBody(ctx, spec, halfL, h, style, input, true);
      break;
    case 'sportcar':
      drawSportCarBody(ctx, spec, halfL, h, style, input);
      break;
    case 'rally':
      drawRallyBuggyBody(ctx, spec, halfL, h, style, input);
      break;
    case 'rover':
      drawExpeditionSUVBody(ctx, spec, halfL, h, style, input);
      break;
    case 'tractor':
      drawTractorBody(ctx, spec, halfL, h, style, input);
      break;
    default:
      drawJeepBody(ctx, spec, halfL, h, style, input);
      break;
  }

  // Exhaust flame burst on high RPM throttle
  if (car.alive && car.fuel > 0 && input.gas && car.rpm > 0.58) {
    const flameLen = 13 + Math.sin(timeSec * 48) * 6;
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.moveTo(-halfL - 2, 4);
    ctx.lineTo(-halfL - flameLen - 8, 1);
    ctx.lineTo(-halfL - 2, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.moveTo(-halfL - 2, 2.5);
    ctx.lineTo(-halfL - flameLen * 0.55 - 4, 1);
    ctx.lineTo(-halfL - 2, -0.5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  if (drawDriverInside) {
    drawDriverCharacter(ctx, car, spec, driver, 0.86);
  }

  // 4. Draw Realistic Rubber Tires, Alloy/Beadlock Rims, Drilled Rotors & Calipers
  for (const item of wheels) {
    const w = item.wheel;
    drawWheelAssembly(
      ctx,
      item.visX,
      item.visY,
      w.radius,
      w.spinAngle,
      style.rimStyle,
      style.accentColor,
      input.brake,
      spec.category === 'Monster'
    );
  }
}

function drawDriverCharacter(
  ctx: CanvasRenderingContext2D,
  car: CarPhysicsState,
  spec: VehicleSpec,
  driver: DriverSpec,
  alpha = 1
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  const seatX = car.x + cos * spec.driverSeatX - sin * spec.driverSeatY;
  const seatY = car.y + sin * spec.driverSeatX + cos * spec.driverSeatY;

  const isBike =
    spec.id === 'dirtbike' ||
    spec.id === 'scooter' ||
    spec.id === 'superbike' ||
    spec.id === 'chopper';
  const isChopper = spec.id === 'chopper';
  const isOpenCar =
    spec.id === 'jeep' || spec.id === 'tractor' || spec.id === 'monster' || spec.id === 'megamonster';

  // Character-specific human palette (skin tone, hair, pants, jacket/shirt, boots, iris)
  const palette: Record<
    DriverSpec['id'],
    {
      skin: string;
      skinShadow: string;
      hair: string;
      shirt: string;
      jacket: string;
      pants: string;
      boot: string;
      iris: string;
      glove: string;
    }
  > = {
    bill: {
      skin: '#F1C29B',
      skinShadow: '#D99E73',
      hair: '#451A03',
      shirt: '#D97706',
      jacket: '#78350F',
      pants: '#1E3A8A',
      boot: '#451A03',
      iris: '#3B1805',
      glove: '#92400E',
    },
    maya: {
      skin: '#F3C7A4',
      skinShadow: '#DCAA82',
      hair: '#7F1D1D',
      shirt: '#F8FAFC',
      jacket: '#B91C1C',
      pants: '#1E293B',
      boot: '#0F172A',
      iris: '#15803D',
      glove: '#DC2626',
    },
    vik: {
      skin: '#E8B890',
      skinShadow: '#CE986C',
      hair: '#3B1E08',
      shirt: '#FEF3C7',
      jacket: '#78350F',
      pants: '#3F6212',
      boot: '#3B1E08',
      iris: '#1E293B',
      glove: '#451A03',
    },
    zara: {
      skin: '#F1C29B',
      skinShadow: '#D99E73',
      hair: '#1E1B4B',
      shirt: '#F472B6',
      jacket: '#BE185D',
      pants: '#0F172A',
      boot: '#1E293B',
      iris: '#312E81',
      glove: '#18181B',
    },
    kabir: {
      skin: '#DDA67B',
      skinShadow: '#C28558',
      hair: '#0F172A',
      shirt: '#EA580C',
      jacket: '#1E293B',
      pants: '#27272A',
      boot: '#09090B',
      iris: '#111827',
      glove: '#EA580C',
    },
    elena: {
      skin: '#F8D2B5',
      skinShadow: '#DFB08C',
      hair: '#B45309',
      shirt: '#E0F2FE',
      jacket: '#1D4ED8',
      pants: '#334155',
      boot: '#1E293B',
      iris: '#0284C7',
      glove: '#1E3A8A',
    },
  };
  const pal = palette[driver.id];

  // 0. Bucket Seat Backrest & Headrest inside open cabins (realistic support behind human driver)
  if (isOpenCar) {
    ctx.save();
    ctx.translate(seatX, seatY);
    ctx.rotate(car.angle);
    ctx.fillStyle = '#18181B';
    roundRectPath(ctx, -9, -18, 6.5, 22, 2.5);
    ctx.fill();
    ctx.fillStyle = '#27272A';
    roundRectPath(ctx, -8.5, -24, 5.5, 7, 2);
    ctx.fill();
    ctx.restore();
  }

  // 1. Articulated Human Legs & Boots (Thigh -> Knee -> Calf -> Foot/Boot)
  if (isBike || spec.id === 'tractor' || spec.id === 'jeep') {
    const hipX = seatX + cos * 1 - sin * 2;
    const hipY = seatY + sin * 1 + cos * 2;
    const kneeFwd = isChopper ? 15 : isBike ? 11 : 13;
    const kneeDown = isChopper ? 5 : 6;
    const footFwd = isChopper ? 23 : isBike ? 9 : 16;
    const footDown = isChopper ? 14 : isBike ? 17 : 15;

    const kneeX = hipX + cos * kneeFwd - sin * kneeDown;
    const kneeY = hipY + sin * kneeFwd + cos * kneeDown;
    const ankleX = hipX + cos * footFwd - sin * footDown;
    const ankleY = hipY + sin * footFwd + cos * footDown;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Jeans / Riding Pants thigh + shin
    ctx.strokeStyle = pal.pants;
    ctx.lineWidth = 7.2;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(ankleX, ankleY);
    ctx.stroke();

    // Knee crease / seam accent
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(kneeX, kneeY, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Leather Boot / Shoe at pedal
    ctx.save();
    ctx.translate(ankleX, ankleY);
    ctx.rotate(car.angle);
    ctx.fillStyle = pal.boot;
    roundRectPath(ctx, -3, -2, 10, 5.2, 2);
    ctx.fill();
    ctx.fillStyle = '#09090B';
    ctx.fillRect(-3, 2.2, 10.5, 1.8); // rubber sole
    ctx.restore();
  }

  // 2. Visible Human Neck connecting shoulders to jawline
  const neckBaseX = seatX + (car.headX - seatX) * 0.72;
  const neckBaseY = seatY + (car.headY - seatY) * 0.72;
  ctx.strokeStyle = pal.skinShadow;
  ctx.lineWidth = 5.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(neckBaseX, neckBaseY);
  ctx.lineTo(car.headX, car.headY + 4);
  ctx.stroke();

  // 3. Proportioned Human Torso & Layered Clothing (Shirt + Jacket/Vest + Belt + Collar)
  const torsoLen = Math.hypot(neckBaseX - seatX, neckBaseY - seatY) + 4;
  const torsoAngle = Math.atan2(neckBaseY - seatY, neckBaseX - seatX) + Math.PI * 0.5;
  ctx.save();
  ctx.translate((seatX + neckBaseX) * 0.5, (seatY + neckBaseY) * 0.5);
  ctx.rotate(torsoAngle);

  // Shirt base
  ctx.fillStyle = pal.shirt;
  roundRectPath(ctx, -7, -torsoLen * 0.52, 14, torsoLen, 4);
  ctx.fill();
  // Jacket / vest overlay with open front lapel
  ctx.fillStyle = pal.jacket;
  roundRectPath(ctx, -7.4, -torsoLen * 0.52, 9.8, torsoLen * 0.94, 3.5);
  ctx.fill();
  ctx.fillRect(3.2, -torsoLen * 0.48, 4, torsoLen * 0.85);
  // Crisp collar
  ctx.fillStyle = pal.shirt;
  ctx.beginPath();
  ctx.moveTo(-4.5, -torsoLen * 0.54);
  ctx.lineTo(4.5, -torsoLen * 0.54);
  ctx.lineTo(1.5, -torsoLen * 0.34);
  ctx.closePath();
  ctx.fill();
  // Waist belt & metallic buckle
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-7.2, torsoLen * 0.34, 14.4, 3.2);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(1.5, torsoLen * 0.33, 3.2, 3.5);

  if (driver.id === 'bill') {
    // Sheriff brass star badge + red neckerchief
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(4.2, -3, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(-4, -torsoLen * 0.5);
    ctx.lineTo(6, -torsoLen * 0.5);
    ctx.lineTo(4.5, -torsoLen * 0.25);
    ctx.closePath();
    ctx.fill();
  } else if (driver.id === 'vik') {
    // Shearling aviator collar
    ctx.fillStyle = '#FEF3C7';
    roundRectPath(ctx, -6.5, -torsoLen * 0.56, 13.5, 4.5, 2);
    ctx.fill();
  } else if (driver.id === 'zara' || driver.id === 'kabir' || driver.id === 'elena') {
    // Racing stripe zipper trim
    ctx.fillStyle = driver.stripeColor;
    ctx.fillRect(1.5, -torsoLen * 0.46, 2, torsoLen * 0.78);
  }
  ctx.restore();

  // 4. Steering Wheel / Handlebars in open cockpit + Articulated Arm, Sleeve & Human Fingers
  const shoulderX = seatX + (car.headX - seatX) * 0.65;
  const shoulderY = seatY + (car.headY - seatY) * 0.65 + 2;
  const gripFwd = isChopper ? 20 : isBike ? 19 : 18;
  const gripUp = isChopper ? 11 : isBike ? 7 : 8;
  const gripX = seatX + cos * gripFwd + sin * gripUp;
  const gripY = seatY + sin * gripFwd - cos * gripUp;
  const elbowX = shoulderX + cos * 9 + sin * 2;
  const elbowY = shoulderY + sin * 9 - cos * 2;

  if (!isBike && isOpenCar) {
    ctx.save();
    ctx.translate(gripX, gripY);
    ctx.rotate(car.angle - 0.42);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(10, 12);
    ctx.stroke();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 2.2, 7.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Far-side forearm peeking slightly ahead for 2-hand realism
  ctx.strokeStyle = pal.jacket;
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shoulderX + cos * 2, shoulderY + sin * 2 - 1);
  ctx.lineTo(gripX + cos * 1.5, gripY + sin * 1.5 - 2);
  ctx.stroke();

  // Near-side Upper Arm (sleeve)
  ctx.strokeStyle = pal.jacket;
  ctx.lineWidth = 5.4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.lineTo(elbowX, elbowY);
  ctx.stroke();

  // Near-side Forearm (skin or fitted sleeve)
  ctx.strokeStyle = driver.id === 'bill' ? pal.skin : pal.jacket;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(elbowX, elbowY);
  ctx.lineTo(gripX, gripY);
  ctx.stroke();

  // Human Hand + Thumb + Articulated Finger segments gripping wheel/bar
  ctx.save();
  ctx.translate(gripX, gripY);
  ctx.rotate(car.angle);
  const handColor = driver.id === 'bill' || driver.id === 'vik' ? pal.skin : pal.glove;
  ctx.fillStyle = handColor;
  roundRectPath(ctx, -3.4, -3.2, 6.4, 5.4, 2.2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  // Segmented finger knuckle grooves
  ctx.beginPath();
  ctx.moveTo(0.2, -2.2);
  ctx.lineTo(2.4, -2.2);
  ctx.moveTo(0.2, -0.4);
  ctx.lineTo(2.4, -0.4);
  ctx.moveTo(0.2, 1.4);
  ctx.lineTo(2.2, 1.4);
  ctx.stroke();
  // Distinct opposable thumb wrap
  ctx.fillStyle = handColor;
  ctx.beginPath();
  ctx.arc(0.4, -2.7, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 5. Realistic Anatomical Human Head & Face (Jawline, Cheekbone, Ear, Nose+Nostril, Eyelid, Iris, Lips, Hair)
  ctx.save();
  ctx.translate(car.headX, car.headY);
  ctx.rotate(car.angle + (car.alive ? 0 : 0.42));

  const r = spec.headRadius;

  // Hair back layer (ponytails/braids behind head)
  if (driver.id === 'maya') {
    ctx.strokeStyle = pal.hair;
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, -1);
    ctx.quadraticCurveTo(-r * 1.15, 5, -r * 1.38, 12);
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(-r * 0.8, 1, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (driver.id === 'zara' || driver.id === 'elena') {
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, -2);
    ctx.quadraticCurveTo(-r * 1.45, 2, -r * 1.38, 11);
    ctx.quadraticCurveTo(-r * 0.95, 9, -r * 0.72, 4);
    ctx.closePath();
    ctx.fill();
  }

  // Anatomical human skull & jawline silhouette
  const skinGrad = ctx.createRadialGradient(-r * 0.15, -r * 0.2, 2, 0, 0, r * 1.1);
  skinGrad.addColorStop(0, pal.skin);
  skinGrad.addColorStop(1, pal.skinShadow);
  ctx.fillStyle = skinGrad;
  ctx.beginPath();
  ctx.moveTo(-r * 0.75, -r * 0.25);
  ctx.quadraticCurveTo(-r * 0.85, -r * 0.98, 0, -r * 0.96);
  ctx.quadraticCurveTo(r * 0.86, -r * 0.92, r * 0.84, -r * 0.12);
  ctx.lineTo(r * 0.88, r * 0.28);
  ctx.quadraticCurveTo(r * 0.78, r * 0.82, r * 0.16, r * 0.88);
  ctx.quadraticCurveTo(-r * 0.52, r * 0.86, -r * 0.76, r * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = '#7C4720';
  ctx.stroke();

  // Subtle cheekbone warmth & under-jaw contour
  ctx.fillStyle =
    driver.id === 'maya' || driver.id === 'zara' || driver.id === 'elena'
      ? 'rgba(244, 114, 182, 0.22)'
      : 'rgba(180, 83, 9, 0.16)';
  ctx.beginPath();
  ctx.ellipse(r * 0.32, r * 0.14, r * 0.24, r * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted 2-tone Human Nose (bridge highlight + nostril shadow)
  ctx.fillStyle = pal.skin;
  ctx.strokeStyle = '#8D5524';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(r * 0.76, -r * 0.16);
  ctx.lineTo(r * 1.07, r * 0.14);
  ctx.quadraticCurveTo(r * 0.92, r * 0.27, r * 0.74, r * 0.24);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6B3E1B';
  ctx.beginPath();
  ctx.arc(r * 0.82, r * 0.19, 0.85, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted Human Ear + inner concha curve
  ctx.fillStyle = pal.skinShadow;
  ctx.beginPath();
  ctx.ellipse(-r * 0.56, r * 0.08, 2.7, 3.8, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7C4720';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-r * 0.56, r * 0.08, 1.3, -0.7, 1.8);
  ctx.stroke();

  // Human Hair crown, temple contour & textured front lock
  ctx.fillStyle = pal.hair;
  ctx.beginPath();
  ctx.arc(-1, -1.5, r * 0.9, Math.PI * 0.72, Math.PI * 1.98);
  ctx.lineTo(r * 0.62, -r * 0.42);
  ctx.lineTo(r * 0.16, -r * 0.34);
  ctx.lineTo(-r * 0.45, -r * 0.12);
  ctx.closePath();
  ctx.fill();

  // Realistic arched Eyebrow matching hair
  ctx.strokeStyle = pal.hair;
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(r * 0.25, -r * 0.34);
  ctx.quadraticCurveTo(r * 0.52, -r * 0.43, r * 0.74, -r * 0.28);
  ctx.stroke();

  // Realistic Human Eye (upper eyelid crease + sclera + colored iris + pupil + corneal glint)
  if (car.alive) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(r * 0.5, -r * 0.14, 2.9, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Upper eyelid crease / eyelash line
    ctx.strokeStyle =
      driver.id === 'maya' || driver.id === 'zara' || driver.id === 'elena' ? '#0F172A' : '#5C3216';
    ctx.lineWidth = driver.id === 'maya' || driver.id === 'zara' || driver.id === 'elena' ? 1.4 : 0.9;
    ctx.beginPath();
    ctx.arc(r * 0.49, -r * 0.14, 2.8, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    ctx.fillStyle = pal.iris;
    ctx.beginPath();
    ctx.arc(r * 0.55, -r * 0.14, 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#09090B';
    ctx.beginPath();
    ctx.arc(r * 0.57, -r * 0.14, 0.75, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(r * 0.61, -r * 0.19, 0.48, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(r * 0.34, -r * 0.14);
    ctx.lineTo(r * 0.68, -r * 0.1);
    ctx.stroke();
  }

  // Beard shadow / stubble for Kabir & sculpted upper+lower human lips
  if (driver.id === 'kabir') {
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(r * 0.28, r * 0.34, r * 0.48, 0.1, Math.PI * 0.75);
    ctx.stroke();
  }
  const lipColor =
    driver.id === 'maya' || driver.id === 'zara' || driver.id === 'elena' ? '#BE185D' : '#8D4925';
  if (car.alive) {
    // Upper lip line + lower lip highlight
    ctx.strokeStyle = lipColor;
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(r * 0.34, r * 0.43);
    ctx.quadraticCurveTo(r * 0.56, r * 0.51, r * 0.76, r * 0.41);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 228, 230, 0.45)';
    ctx.beginPath();
    ctx.ellipse(r * 0.56, r * 0.5, 1.8, 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = lipColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(r * 0.54, r * 0.55, 2.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  // Signature Realistic Headgear per character (always keeping human face clearly visible)
  if (driver.id === 'bill') {
    // Stetson Rancher Hat
    ctx.fillStyle = '#8B4513';
    ctx.strokeStyle = '#3B1805';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.86, -r * 0.5);
    ctx.quadraticCurveTo(-r * 0.74, -r * 1.44, -r * 0.16, -r * 1.32);
    ctx.quadraticCurveTo(r * 0.15, -r * 1.2, r * 0.46, -r * 1.34);
    ctx.quadraticCurveTo(r * 0.82, -r * 1.24, r * 0.86, -r * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#451A03';
    ctx.fillRect(-r * 0.82, -r * 0.66, r * 1.64, 3);
    ctx.fillStyle = '#9A4E1A';
    ctx.beginPath();
    ctx.moveTo(-r * 1.42, -r * 0.58);
    ctx.quadraticCurveTo(0, -r * 0.28, r * 1.46, -r * 0.64);
    ctx.quadraticCurveTo(r * 1.28, -r * 0.36, 0, -r * 0.18);
    ctx.quadraticCurveTo(-r * 1.28, -r * 0.36, -r * 1.42, -r * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (driver.id === 'maya') {
    // Open-face Motocross Cap / Peak
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = '#7F1D1D';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(-1, -r * 0.28, r * 0.88, Math.PI * 0.98, Math.PI * 2.02);
    ctx.lineTo(r * 1.24, -r * 0.42);
    ctx.lineTo(r * 0.3, -r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (driver.id === 'vik') {
    // Aviator leather strap + lifted brass flight goggles
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-r * 0.88, -r * 0.72, r * 1.76, 3.2);
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, 1, -r * 0.92, r * 0.72, r * 0.44, 3);
    ctx.fill();
    ctx.stroke();
  } else if (driver.id === 'zara') {
    // Sleek Pro Rally Visor Cap
    ctx.fillStyle = '#BE185D';
    ctx.beginPath();
    ctx.arc(-1, -r * 0.25, r * 0.88, Math.PI, Math.PI * 2);
    ctx.lineTo(r * 1.18, -r * 0.38);
    ctx.lineTo(r * 0.2, -r * 0.55);
    ctx.closePath();
    ctx.fill();
  } else if (driver.id === 'kabir') {
    // Sporty orange stunt headband
    ctx.fillStyle = '#EA580C';
    ctx.fillRect(-r * 0.86, -r * 0.62, r * 1.72, 3.8);
  } else if (driver.id === 'elena') {
    // Knit Alpine Winter Beanie
    ctx.fillStyle = '#1D4ED8';
    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(-0.5, -r * 0.36, r * 0.86, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(-1, -r * 1.24, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

function drawWheelAssembly(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  radius: number,
  spinAngle: number,
  rimStyle: VehicleCustomStyle['rimStyle'],
  accentColor: string,
  braking: boolean,
  isMonster: boolean
) {
  ctx.save();
  ctx.translate(wx, wy);

  // Outer sculpted rubber tire with radial sidewall depth
  const tireGrad = ctx.createRadialGradient(-radius * 0.2, -radius * 0.2, radius * 0.35, 0, 0, radius);
  tireGrad.addColorStop(0, '#27272A');
  tireGrad.addColorStop(0.75, '#18181B');
  tireGrad.addColorStop(1, '#09090B');
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = tireGrad;
  ctx.fill();

  // Sidewall molding ring
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.76, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.save();
  ctx.rotate(spinAngle);

  // Sculpted tire tread lugs
  ctx.fillStyle = '#09090B';
  const lugCount = isMonster ? 16 : 14;
  const lugW = isMonster ? 4.2 : 2.6;
  const lugH = isMonster ? 3.2 : 2.1;
  for (let i = 0; i < lugCount; i++) {
    const a = (i / lugCount) * Math.PI * 2;
    const lx = Math.cos(a) * (radius - 0.5);
    const ly = Math.sin(a) * (radius - 0.5);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(a);
    ctx.fillRect(-lugH, -lugW * 0.5, lugH * 2, lugW);
    ctx.restore();
  }

  // Deep alloy / beadlock / steel rim dish
  const rimR = radius * (isMonster ? 0.48 : 0.59);
  const rimGrad = ctx.createRadialGradient(-rimR * 0.25, -rimR * 0.25, 1, 0, 0, rimR);
  if (rimStyle === 'beadlock') {
    rimGrad.addColorStop(0, '#475569');
    rimGrad.addColorStop(1, '#1E293B');
  } else {
    rimGrad.addColorStop(0, '#F8FAFC');
    rimGrad.addColorStop(0.65, '#CBD5E1');
    rimGrad.addColorStop(1, '#64748B');
  }
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.fillStyle = rimGrad;
  ctx.fill();
  ctx.lineWidth = rimStyle === 'beadlock' ? 2.4 : 1.6;
  ctx.strokeStyle = rimStyle === 'beadlock' ? accentColor : '#334155';
  ctx.stroke();

  // Cross-drilled steel brake rotor
  ctx.beginPath();
  ctx.arc(0, 0, rimR * 0.72, 0, Math.PI * 2);
  ctx.fillStyle = '#64748B';
  ctx.fill();

  // Painted brake caliper (glows hot orange-red when braking!)
  ctx.fillStyle = braking ? '#EF4444' : '#991B1B';
  ctx.beginPath();
  ctx.arc(0, 0, rimR * 0.68, -0.55, 0.45);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();

  // Alloy spokes
  ctx.strokeStyle = rimStyle === 'beadlock' ? '#94A3B8' : '#1E293B';
  ctx.lineWidth = rimStyle === 'spoke' ? 1.4 : 2.6;
  const spokes = rimStyle === 'spoke' ? 10 : 5;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (rimR - 1.5), Math.sin(a) * (rimR - 1.5));
    ctx.stroke();
  }

  // Beadlock perimeter bolts
  if (rimStyle === 'beadlock') {
    ctx.fillStyle = '#F8FAFC';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (rimR - 0.5), Math.sin(a) * (rimR - 0.5), 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Center lock hub & lug cap
  ctx.beginPath();
  ctx.arc(0, 0, rimR * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = accentColor;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#0F172A';
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function drawJeepBody(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  halfL: number,
  h: number,
  style: VehicleCustomStyle,
  input: InputState
) {
  const rx = spec.rearWheelOffsetX;
  const fx = spec.frontWheelOffsetX;
  const archR = spec.wheelRadius + 5;
  const wellY = 12;

  // Heavy tubular steel roll-cage + cross gusset
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-halfL + 16, -8);
  ctx.lineTo(-halfL + 26, -h - 10);
  ctx.lineTo(18, -h - 10);
  ctx.lineTo(30, -8);
  ctx.moveTo(-halfL + 26, -h - 10);
  ctx.lineTo(10, -8);
  ctx.stroke();

  // Angled Jeep windshield frame & sky reflection
  ctx.strokeStyle = '#93C5FD';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(19, -h - 8);
  ctx.lineTo(31, -18);
  ctx.stroke();

  if (style.hasRoofRack) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-halfL + 24, -h - 15, 44, 4.5);
    ctx.fillStyle = '#991B1B';
    roundRectPath(ctx, -halfL + 28, -h - 23, 15, 8, 2);
    ctx.fill();
    // Bright roof LED trail bar
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(14, -h - 16, 7, 5);
  }
  if (style.hasSpoiler) {
    ctx.fillStyle = style.accentColor;
    ctx.fillRect(-halfL - 4, -h + 2, 16, 4.5);
  }

  // Rear mounted full-size spare tire + alloy dish
  ctx.fillStyle = '#18181B';
  roundRectPath(ctx, -halfL - 12, -29, 13, 32, 4);
  ctx.fill();
  ctx.fillStyle = '#64748B';
  ctx.fillRect(-halfL - 13, -16, 4, 8);

  // Dark recessed wheel-well liners
  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.arc(rx, wellY, archR, Math.PI, 0);
  ctx.arc(fx, wellY, archR, Math.PI, 0);
  ctx.fill();

  // Metallic sculpted realistic Red Jeep 4x4 body with smooth curved arches
  ctx.fillStyle = makeBodyGradient(ctx, -24, 10, style.paintColor);
  ctx.beginPath();
  ctx.moveTo(-halfL + 6, 9);
  ctx.lineTo(-halfL + 5, -22);
  ctx.lineTo(-14, -22);
  ctx.lineTo(16, -20);
  ctx.lineTo(halfL - 7, -19);
  ctx.quadraticCurveTo(halfL + 2, -16, halfL, 8);
  ctx.lineTo(fx + archR - 2, 9);
  ctx.arc(fx, wellY, archR, -0.15, Math.PI + 0.15, true);
  ctx.lineTo(rx + archR - 2, 9);
  ctx.arc(rx, wellY, archR, -0.15, Math.PI + 0.15, true);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Hood bulge & specular metallic reflections
  ctx.fillStyle = 'rgba(255,255,255,0.26)';
  ctx.fillRect(16, -18, halfL - 25, 3);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(halfL - 18, -19, 6, 2.5); // hood latch

  // Realistic door seam, brushed chrome handle, hinge plates, mirror glass & hood vents
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.62)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-14, -21);
  ctx.lineTo(-14, 7);
  ctx.moveTo(18, -19);
  ctx.lineTo(18, 7);
  ctx.stroke();
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(-9, -14, 7.5, 2.8); // brushed door handle
  ctx.fillStyle = '#18181B';
  ctx.fillRect(15, -16, 4, 2.5); // hinge 1
  ctx.fillRect(15, -8, 4, 2.5); // hinge 2
  // Side mirror with reflective lens
  ctx.fillStyle = '#18181B';
  roundRectPath(ctx, 20, -24, 8, 5.5, 1.5);
  ctx.fill();
  ctx.fillStyle = '#93C5FD';
  ctx.fillRect(21.5, -23, 4.5, 3.2);
  // Sculpted hood louvers
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.fillRect(28, -19, 10, 2);
  ctx.fillRect(41, -19, 8, 2);

  // Matte-black flared 4x4 wheel arches & heavy rock-slider rail
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.arc(rx, wellY, archR + 1.5, Math.PI + 0.12, -0.12);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(fx, wellY, archR + 1.5, Math.PI + 0.12, -0.12);
  ctx.stroke();
  ctx.fillStyle = '#18181B';
  ctx.fillRect(rx + archR - 3, 5, fx - rx - archR * 2 + 6, 5);

  // Clean subtle body pinstripe
  ctx.fillStyle = style.accentColor;
  ctx.fillRect(-halfL + 10, -10, halfL * 1.72, 2.6);

  // Brushed aluminum skid plate + heavy steel off-road winch bumpers + classic Jeep front grill slats
  ctx.fillStyle = makeChromeGradient(ctx, 3, 12);
  ctx.beginPath();
  ctx.moveTo(halfL - 14, 7);
  ctx.lineTo(halfL + 3, 2);
  ctx.lineTo(halfL + 5, 6);
  ctx.lineTo(halfL - 10, 11);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = makeChromeGradient(ctx, 2, 10);
  roundRectPath(ctx, -halfL - 4, 2, 14, 7, 2);
  ctx.fill();
  roundRectPath(ctx, halfL - 7, 2, 16, 7, 2);
  ctx.fill();
  // Chrome exhaust pipe under rear
  ctx.fillStyle = makeChromeGradient(ctx, 5, 10);
  ctx.fillRect(-halfL - 6, 5.5, 9, 3.8);
  // Bullbar A-frame guard + winch spool
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(halfL + 2, 3);
  ctx.lineTo(halfL + 7, -8);
  ctx.lineTo(halfL + 1, -13);
  ctx.stroke();
  // Vertical slotted grille accent
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(halfL - 3, -15, 3.5, 14);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(halfL - 2.5, -13, 2, 2);
  ctx.fillRect(halfL - 2.5, -9, 2, 2);
  ctx.fillRect(halfL - 2.5, -5, 2, 2);

  drawHeadlightCluster(ctx, halfL - 1, -10, 4.5, 64);
  // Dual-tone rear taillight (red brake + amber turn blinker)
  ctx.fillStyle = input.brake ? '#FF3B30' : '#991B1B';
  ctx.fillRect(-halfL + 3, -17, 5, 5.5);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-halfL + 3, -11.5, 5, 2.8);
}

function drawScooterBody(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  halfL: number,
  h: number,
  style: VehicleCustomStyle,
  input: InputState
) {
  const s = spec.chassisLength / 78;
  ctx.save();
  ctx.scale(s, s);
  const bHalf = 39;

  // Rear CVT transmission housing & mudguard
  ctx.fillStyle = '#334155';
  roundRectPath(ctx, -bHalf + 11, -5, 19, 8, 3);
  ctx.fill();
  ctx.fillStyle = makeChromeGradient(ctx, -1, 7);
  roundRectPath(ctx, -bHalf + 3, 0, 24, 6.2, 3);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-bHalf + 1, 1.5, 3, 3.2);

  // Rear fender flap & front tire shroud
  ctx.fillStyle = '#18181B';
  ctx.beginPath();
  ctx.arc(-bHalf + 13, 3, 14, Math.PI * 1.05, Math.PI * 1.85);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#18181B';
  ctx.stroke();

  // Main sculpted Vespa-style steel body
  ctx.fillStyle = makeBodyGradient(ctx, -26, 6, style.paintColor);
  ctx.beginPath();
  ctx.moveTo(-bHalf + 4, -8);
  ctx.quadraticCurveTo(-bHalf + 10, -21, -6, -14);
  ctx.lineTo(14, -4);
  ctx.quadraticCurveTo(22, -2, 24, -22);
  ctx.quadraticCurveTo(bHalf - 2, -26, bHalf - 6, 2);
  ctx.lineTo(14, 6);
  ctx.lineTo(-14, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Gloss shoulder highlight + chrome side trim
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(-18, -14, 12, 2.2, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(25, -18, 8, 2.2);

  // Rubber floorboard mat & engine vents
  ctx.fillStyle = '#18181B';
  ctx.fillRect(-4, -3, 18, 4.2);
  ctx.fillStyle = 'rgba(15,23,42,0.5)';
  ctx.fillRect(-bHalf + 12, -12, 12, 2);
  ctx.fillRect(-bHalf + 12, -8, 10, 2);

  // Stitched tan leather seat
  ctx.fillStyle = '#5C2B12';
  roundRectPath(ctx, -bHalf + 11, -20, 27, 7, 4);
  ctx.fill();
  ctx.strokeStyle = '#9A5B32';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#D97706';
  ctx.fillRect(-bHalf + 14, -18, 21, 0.9);

  // Chrome steering column, mirror & round cowl
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(22, -22);
  ctx.lineTo(19, -31);
  ctx.stroke();
  // Mirror stalk + oval mirror
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(20, -32);
  ctx.lineTo(17, -40);
  ctx.stroke();
  ctx.fillStyle = '#E2E8F0';
  roundRectPath(ctx, 13.5, -43, 7, 4, 2);
  ctx.fill();

  ctx.fillStyle = makeBodyGradient(ctx, -37, -25, style.paintColor);
  ctx.beginPath();
  ctx.arc(22, -31, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  drawHeadlightCluster(ctx, 27, -31, 3.3, 46);
  ctx.fillStyle = style.accentColor;
  ctx.fillRect(-bHalf + 10, -10, 18, 3);
  // Dual-tone rear lamp (brake + amber blinker)
  ctx.fillStyle = input.brake ? '#FF3B30' : '#991B1B';
  ctx.fillRect(-bHalf + 2, -14, 4, 4.5);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-bHalf + 2, -9.5, 4, 2.5);
  ctx.restore();
  void halfL;
  void h;
}

function drawDirtBikeBody(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  halfL: number,
  h: number,
  style: VehicleCustomStyle,
  input: InputState
) {
  const s = spec.chassisLength / 86;
  ctx.save();
  ctx.scale(s, s);
  const bHalf = 43;

  // Rear aluminum swingarm + drive chain sprocket line
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-31, 1);
  ctx.lineTo(-4, 2);
  ctx.stroke();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-31, -2);
  ctx.lineTo(-7, -1);
  ctx.stroke();

  // Titanium FMF-style high-mount exhaust header & silencer
  ctx.strokeStyle = makeChromeGradient(ctx, -14, 4);
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(-bHalf + 4, -13);
  ctx.lineTo(-6, -2);
  ctx.lineTo(8, 2);
  ctx.stroke();
  ctx.fillStyle = '#334155';
  roundRectPath(ctx, -bHalf + 3, -15.5, 13, 5, 2);
  ctx.fill();

  // Single-cylinder liquid-cooled engine block & radiator shroud
  ctx.fillStyle = '#475569';
  roundRectPath(ctx, -9, -8, 19, 13, 3);
  ctx.fill();
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(-6, -6, 13, 2);
  ctx.fillRect(-6, -2, 13, 2);
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.arc(-2, 2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(-8, 4, 17, 2.5);

  // Motocross body plastics + side number plate
  ctx.fillStyle = makeBodyGradient(ctx, -25, -4, style.paintColor);
  ctx.beginPath();
  ctx.moveTo(-bHalf + 2, -17);
  ctx.quadraticCurveTo(-18, -14, -4, -14);
  ctx.lineTo(14, -24);
  ctx.quadraticCurveTo(26, -20, bHalf - 8, -10);
  ctx.lineTo(12, -5);
  ctx.lineTo(-14, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.ellipse(-20, -11, 8, 4, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // High front MX mudguard fender
  ctx.fillStyle = makeBodyGradient(ctx, -20, -12, style.paintColor);
  ctx.beginPath();
  ctx.moveTo(22, -16);
  ctx.quadraticCurveTo(34, -19, bHalf + 2, -12);
  ctx.lineTo(24, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gripper motocross seat
  ctx.fillStyle = '#18181B';
  ctx.fillRect(-19, -17, 23, 5);
  ctx.fillStyle = style.accentColor;
  ctx.fillRect(-16, -17, 8, 2);

  // Anodized USD fork tubes (clean sealed fork leg, no coil springs)
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(18, -28);
  ctx.lineTo(29, -11);
  ctx.stroke();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(29, -11);
  ctx.lineTo(bHalf - 6, 4);
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  roundRectPath(ctx, 19, -27, 8, 9, 2);
  ctx.fill();
  drawHeadlightCluster(ctx, 27, -23, 2.4, 44);

  ctx.fillStyle = input.brake ? '#FF3B30' : '#991B1B';
  ctx.fillRect(-bHalf + 2, -17, 5, 3.5);
  ctx.restore();
  void halfL;
  void h;
}

function drawSuperbikeBody(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  halfL: number,
  h: number,
  style: VehicleCustomStyle,
  input: InputState
) {
  const s = spec.chassisLength / 88;
  ctx.save();
  ctx.scale(s, s);
  const bHalf = 44;

  // Exposed perimeter aluminum twin-spar frame + crank cover
  ctx.fillStyle = makeChromeGradient(ctx, -16, 6);
  ctx.beginPath();
  ctx.moveTo(-22, -6);
  ctx.lineTo(6, -15);
  ctx.lineTo(22, -4);
  ctx.lineTo(4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(2, 1, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Aerodynamic superbike fairing & tail cowl
  ctx.fillStyle = makeBodyGradient(ctx, -26, 4, style.paintColor);
  ctx.beginPath();
  ctx.moveTo(-bHalf + 3, -18);
  ctx.lineTo(-14, -12);
  ctx.lineTo(6, -21);
  ctx.quadraticCurveTo(26, -26, bHalf + 3, -8);
  ctx.quadraticCurveTo(28, 3, 10, 4);
  ctx.lineTo(-12, -6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Front mudguard hugger + mirror pod
  ctx.fillStyle = '#18181B';
  ctx.beginPath();
  ctx.moveTo(22, -4);
  ctx.quadraticCurveTo(34, -8, 38, 1);
  ctx.lineTo(26, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, 22, -26, 6, 3.2, 1.5);
  ctx.fill();

  // Side ram-air fairing gill vents
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(14, -11);
  ctx.lineTo(22, -11);
  ctx.lineTo(19, -4);
  ctx.lineTo(12, -4);
  ctx.closePath();
  ctx.fill();

  // Smoked aerodynamic windscreen
  ctx.fillStyle = '#38BDF8';
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.moveTo(16, -23);
  ctx.quadraticCurveTo(26, -33, 32, -20);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Carbon fiber underslung exhaust canister
  ctx.fillStyle = '#18181B';
  ctx.beginPath();
  ctx.moveTo(-bHalf + 8, -9);
  ctx.lineTo(-8, 1);
  ctx.lineTo(-6, 5);
  ctx.lineTo(-bHalf + 10, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(-bHalf + 7, -9, 3, 5);

  ctx.fillStyle = style.accentColor;
  ctx.fillRect(6, -15, 22, 3.2);
  drawHeadlightCluster(ctx, bHalf - 1, -10, 2.8, 56);
  ctx.fillStyle = input.brake ? '#FF3B30' : '#991B1B';
  ctx.fillRect(-bHalf + 2, -18, 5, 3.5);
  ctx.restore();
  void halfL;
  void h;
}

function drawChopperBody(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  halfL: number,
  h: number,
  style: VehicleCustomStyle,
  input: InputState
) {
  const s = spec.chassisLength / 98;
  ctx.save();
  ctx.scale(s, s);
  const bHalf = 49;

  // Twin staggered chrome shotgun exhaust pipes
  ctx.strokeStyle = makeChromeGradient(ctx, -4, 6);
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(6, 2);
  ctx.lineTo(-bHalf + 4, 4);
  ctx.moveTo(8, -2);
  ctx.lineTo(-bHalf + 6, 0);
  ctx.stroke();

  // Finned V-Twin chrome & iron engine block + air cleaner
  ctx.fillStyle = '#1E293B';
  roundRectPath(ctx, -11, -12, 23, 16, 3);
  ctx.fill();
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(-9, -10, 19, 2.2);
  ctx.fillRect(-9, -6, 19, 2.2);
  ctx.fillRect(-9, -2, 19, 2.2);
  ctx.beginPath();
  ctx.arc(0, 1, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#94A3B8';
  ctx.beginPath();
  ctx.arc(3, -7, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Extended raked chrome front fork & steel fender
  ctx.strokeStyle = makeChromeGradient(ctx, -24, 4);
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(16, -24);
  ctx.lineTo(40, 4);
  ctx.stroke();
  ctx.fillStyle = style.paintColor;
  ctx.beginPath();
  ctx.arc(40, 4, 15, Math.PI * 1.15, Math.PI * 1.65);
  ctx.lineWidth = 3;
  ctx.strokeStyle = style.paintColor;
  ctx.stroke();

  // Ape-hanger handlebars + teardrop mirror
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(16, -24);
  ctx.lineTo(8, -34);
  ctx.stroke();
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(8, -34);
  ctx.lineTo(13, -40);
  ctx.stroke();
  ctx.fillStyle = '#E2E8F0';
  roundRectPath(ctx, 10, -42, 6.5, 3.5, 1.5);
  ctx.fill();
  drawHeadlightCluster(ctx, 24, -22, 4, 50);

  // Teardrop fuel tank with metallic badge & chrome filler cap
  ctx.fillStyle = makeBodyGradient(ctx, -26, -10, style.paintColor);
  ctx.beginPath();
  ctx.moveTo(-4, -14);
  ctx.quadraticCurveTo(8, -27, 21, -16);
  ctx.lineTo(14, -10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(6, -22, 5, 2.2);

  // Quilted leather cruiser seat + sissy bar
  ctx.fillStyle = '#18181B';
  roundRectPath(ctx, -27, -15, 23, 6, 3);
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-28, -12);
  ctx.lineTo(-32, -29);
  ctx.stroke();

  ctx.fillStyle = input.brake ? '#FF3B30' : '#991B1B';
  ctx.fillRect(-bHalf + 10, -12, 4, 4);
  ctx.restore();
  void halfL;
  void h;
}

function drawMiniBusBody(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  halfL: number,
  h: number,
  style: VehicleCustomStyle,
  input: InputState
) {
  const rx = spec.rearWheelOffsetX;
  const fx = spec.frontWheelOffsetX;
  const archR = spec.wheelRadius + 5;
  const wellY = 12;

  if (style.hasRoofRack) {
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-halfL + 22, -h - 9, halfL * 1.15, 8);
    ctx.fillStyle = '#9A6338';
    roundRectPath(ctx, -halfL + 28, -h - 17, 29, 8, 1.5);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.fillRect(-halfL + 33, -h - 17, 3, 8);
    ctx.fillRect(-halfL + 49, -h - 17, 3, 8);
  }

  // Rear chrome exhaust tip
  ctx.fillStyle = makeChromeGradient(ctx, 5, 11);
  roundRectPath(ctx, -halfL - 5, 4, 10, 4.5, 2);
  ctx.fill();

  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.arc(rx, wellY, archR, Math.PI, 0);
  ctx.arc(fx, wellY, archR, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = makeBodyGradient(ctx, -h, 10, style.paintColor);
  ctx.beginPath();
  ctx.moveTo(-halfL + 7, 9);
  ctx.quadraticCurveTo(-halfL + 2, -2, -halfL + 7, -h + 10);
  ctx.quadraticCurveTo(-halfL + 12, -h - 2, -halfL + 28, -h - 2);
  ctx.lineTo(halfL - 26, -h - 2);
  ctx.quadraticCurveTo(halfL - 7, -h - 2, halfL - 2, -h + 14);
  ctx.lineTo(halfL, 8);
  ctx.lineTo(fx + archR - 2, 9);
  ctx.arc(fx, wellY, archR, -0.15, Math.PI + 0.15, true);
  ctx.lineTo(rx + archR - 2, 9);
  ctx.arc(rx, wellY, archR, -0.15, Math.PI + 0.15, true);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const creamGrad = ctx.createLinearGradient(0, -h - 1, 0, -18);
  creamGrad.addColorStop(0, '#FFFBEB');
  creamGrad.addColorStop(1, '#E7DEC8');
  ctx.fillStyle = creamGrad;
  ctx.beginPath();
  ctx.moveTo(-halfL + 7, -18);
  ctx.lineTo(-halfL + 10, -h + 7);
  ctx.quadraticCurveTo(-halfL + 14, -h - 1, -halfL + 28, -h - 1);
  ctx.lineTo(halfL - 26, -h - 1);
  ctx.quadraticCurveTo(halfL - 8, -h - 1, halfL - 5, -18);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 4; i++) {
    const wx = -halfL + 17 + i * 30;
    drawGlassPanel(ctx, wx, -h + 5, 24, 21, 3.5);
  }

  // Sliding door seams, engine cooling louvers & handles
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, -17);
  ctx.lineTo(18, 6);
  ctx.moveTo(-17, -17);
  ctx.lineTo(-17, 6);
  ctx.stroke();
  ctx.fillStyle = 'rgba(15,23,42,0.45)';
  for (let v = 0; v < 4; v++) {
    ctx.fillRect(-halfL + 11, -15 + v * 3.5, 9, 1.5);
  }
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(23, -12, 7, 3);
  ctx.fillRect(-12, -12, 7, 3);

  // Side mirror arm + dual-glass wing mirror
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(halfL - 12, -25, 6, 7);
  ctx.fillStyle = '#93C5FD';
  ctx.fillRect(halfL - 11, -24, 2.5, 5);

  ctx.fillStyle = style.accentColor;
  ctx.fillRect(-halfL + 6, -19, halfL * 1.9, 4);

  // Rubber over-rider chrome bumpers
  ctx.fillStyle = makeChromeGradient(ctx, 2, 9);
  roundRectPath(ctx, -halfL - 4, 2, 14, 7, 2);
  ctx.fill();
  roundRectPath(ctx, halfL - 9, 2, 15, 7, 2);
  ctx.fill();
  ctx.fillStyle = '#18181B';
  ctx.fillRect(-halfL - 2, 3.5, 3, 4);
  ctx.fillRect(halfL + 2, 3.5, 3, 4);

  drawHeadlightCluster(ctx, halfL - 2, -8, 4.8, 60);
  // Amber front blinker + dual-tone rear lamp
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(halfL - 5, -16, 4.5, 3);
  ctx.fillStyle = input.brake ? '#FF3B30' : '#991B1B';
  ctx.fillRect(-halfL + 2, -15, 5, 5.5);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-halfL + 2, -9.5, 5, 2.8);
}

function drawMonsterTruckBody(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  halfL: number,
  h: number,
  style: VehicleCustomStyle,
  input: InputState,
  isMega: boolean
) {
  const rx = spec.rearWheelOffsetX;
  const fx = spec.frontWheelOffsetX;

  // Recessed dark undercarriage frame + side step bars (zero exposed suspension rods)
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-halfL + 16, 0, halfL * 1.55, 6);
  ctx.fillStyle = '#475569';
  roundRectPath(ctx, -18, 4, 42, 4, 1.5);
  ctx.fill();

  // Vertical chrome exhaust stack
  ctx.fillStyle = makeChromeGradient(ctx, -h - 16, -8);
  ctx.fillRect(-20, -h - 17, 5.5, 29);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-20, -h - 18, 6, 3.5);

  const archHalf = Math.round(spec.wheelRadius * 0.68);
  ctx.fillStyle = makeBodyGradient(ctx, -h - 7, 4, style.paintColor);
  ctx.beginPath();
  ctx.moveTo(-halfL + 5, 3);
  ctx.lineTo(-halfL + 5, -26);
  ctx.lineTo(-17, -26);
  ctx.quadraticCurveTo(-9, -h - 7, 5, -h - 7);
  ctx.lineTo(22, -h - 7);
  ctx.lineTo(36, -25);
  ctx.lineTo(halfL - 5, -22);
  ctx.quadraticCurveTo(halfL + 3, -17, halfL, 3);
  ctx.lineTo(fx + archHalf, 4);
  ctx.quadraticCurveTo(fx, -16, fx - archHalf, 4);
  ctx.lineTo(rx + archHalf, 4);
  ctx.quadraticCurveTo(rx, -16, -halfL + 5, 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Heavy flared fender arches & pickup bed panel seams
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-12, -25);
  ctx.lineTo(-12, 2);
  ctx.moveTo(28, -24);
  ctx.lineTo(28, 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(-halfL + 12, -24, halfL * 1.65, 2.8);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(18, -21, 7, 2.5);

  // Side mirror + cab glass
  drawGlassPanel(ctx, -7, -h + 1, 29, 20, 3.5);
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, 21, -h + 12, 6, 7, 1.5);
  ctx.fill();
  ctx.fillStyle = '#93C5FD';
  ctx.fillRect(21.5, -h + 13, 2, 5);

  // Supercharged V8 blower scoop
  ctx.fillStyle = makeChromeGradient(ctx, -33, -22);
  roundRectPath(ctx, 38, -32, 20, 9.5, 2);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.moveTo(41, -38);
  ctx.lineTo(62, -38);
  ctx.lineTo(58, -32);
  ctx.lineTo(41, -32);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-15, -h - 12, 6, 12);
  drawHeadlightCluster(ctx, -12, -h - 14, 4.2, 42);

  if (isMega) {
    ctx.strokeStyle = style.accentColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-halfL + 10, -26);
    ctx.lineTo(-12, -h - 9);
    ctx.lineTo(26, -h - 9);
    ctx.lineTo(halfL - 7, -22);
    ctx.stroke();
  }

  ctx.fillStyle = style.accentColor;
  ctx.fillRect(-halfL + 10, -14, halfL * 1.8, 5);

  // Heavy front skid bumper & rear tow hooks
  ctx.fillStyle = '#1E293B';
  roundRectPath(ctx, halfL - 5, -2, 11, 7, 2);
  ctx.fill();
  roundRectPath(ctx, -halfL - 3, -1, 10, 6, 2);
  ctx.fill();

  drawHeadlightCluster(ctx, halfL - 2, -12, 4.2, 68);
  ctx.fillStyle = input.brake ? '#FF3B30' : '#991B1B';
  ctx.fillRect(-halfL + 2, -21, 6, 5.5);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-halfL + 2, -15.5, 6, 2.8);
}

function drawSportCarBody(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  halfL: number,
  h: number,
  style: VehicleCustomStyle,
  input: InputState
) {
  const rx = spec.rearWheelOffsetX;
  const fx = spec.frontWheelOffsetX;
  const archR = spec.wheelRadius + 4.5;
  const wellY = 11;

  if (style.hasSpoiler) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-halfL + 5, -26, 5, 10);
    ctx.fillStyle = style.accentColor;
    ctx.beginPath();
    ctx.moveTo(-halfL - 7, -29);
    ctx.lineTo(-halfL + 17, -25);
    ctx.lineTo(-halfL + 14, -20);
    ctx.lineTo(-halfL - 5, -23);
    ctx.closePath();
    ctx.fill();
  }

  // Dual chrome exhaust tips
  ctx.fillStyle = makeChromeGradient(ctx, 2, 8);
  roundRectPath(ctx, -halfL - 3, 2, 9, 4.5, 2);
  ctx.fill();

  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.arc(rx, wellY, archR, Math.PI, 0);
  ctx.arc(fx, wellY, archR, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = makeBodyGradient(ctx, -h - 4, 8, style.paintColor);
  ctx.beginPath();
  ctx.moveTo(-halfL + 4, 7);
  ctx.lineTo(-halfL + 6, -17);
  ctx.lineTo(-34, -19);
  ctx.quadraticCurveTo(-14, -h - 4, 5, -h - 4);
  ctx.quadraticCurveTo(24, -h + 2, 38, -14);
  ctx.quadraticCurveTo(halfL - 5, -12, halfL, 5);
  ctx.lineTo(fx + archR - 2, 7);
  ctx.arc(fx, wellY, archR, -0.15, Math.PI + 0.15, true);
  ctx.lineTo(rx + archR - 2, 7);
  ctx.arc(rx, wellY, archR, -0.15, Math.PI + 0.15, true);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Body shoulder line, door seam, fuel cap & side scoop
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(-19, -18, 50, 2.5);
  ctx.strokeStyle = 'rgba(15,23,42,0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-16, -h + 15);
  ctx.lineTo(-16, 4);
  ctx.moveTo(22, -16);
  ctx.lineTo(22, 4);
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(-29, -14);
  ctx.lineTo(-17, -12);
  ctx.lineTo(-20, -2);
  ctx.lineTo(-29, -2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(-2, -12, 6, 2.2);

  drawGlassPanel(ctx, -22, -h, 44, 16, 4.5);
  // Aerodynamic wing mirror
  ctx.fillStyle = style.paintColor;
  roundRectPath(ctx, 18, -h + 10, 6.5, 4, 1.5);
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = style.accentColor;
  ctx.fillRect(-halfL + 17, -6, halfL * 1.65, 3.6);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(rx + archR, 4, fx - rx - archR * 2, 4.5);
  ctx.fillRect(halfL - 12, 4, 14, 3.5);

  drawHeadlightCluster(ctx, halfL - 2, -6, 3.6, 68);
  ctx.fillStyle = input.brake ? '#FF3B30' : '#991B1B';
  ctx.fillRect(-halfL + 3, -13, 6.5, 3.8);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-halfL + 3, -9.2, 6.5, 2.2);
}

function drawRallyBuggyBody(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  halfL: number,
  h: number,
  style: VehicleCustomStyle,
  input: InputState
) {
  const rx = spec.rearWheelOffsetX;
  const fx = spec.frontWheelOffsetX;
  const archR = spec.wheelRadius + 5;
  const wellY = 11;

  ctx.fillStyle = style.accentColor;
  ctx.beginPath();
  ctx.moveTo(-halfL - 6, -31);
  ctx.lineTo(-halfL + 17, -26);
  ctx.lineTo(-halfL + 14, -19);
  ctx.lineTo(-halfL - 4, -23);
  ctx.closePath();
  ctx.fill();

  // Rear chrome exhaust tip
  ctx.fillStyle = makeChromeGradient(ctx, 2, 8);
  roundRectPath(ctx, -halfL - 3, 1, 9, 4.5, 2);
  ctx.fill();

  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.arc(rx, wellY, archR, Math.PI, 0);
  ctx.arc(fx, wellY, archR, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = makeBodyGradient(ctx, -h - 3, 8, style.paintColor);
  ctx.beginPath();
  ctx.moveTo(-halfL + 5, 7);
  ctx.lineTo(-halfL + 7, -19);
  ctx.lineTo(-19, -h - 3);
  ctx.lineTo(17, -h - 3);
  ctx.lineTo(34, -17);
  ctx.quadraticCurveTo(halfL - 3, -14, halfL, 6);
  ctx.lineTo(fx + archR - 2, 7);
  ctx.arc(fx, wellY, archR, -0.15, Math.PI + 0.15, true);
  ctx.lineTo(rx + archR - 2, 7);
  ctx.arc(rx, wellY, archR, -0.15, Math.PI + 0.15, true);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Rally red mudflaps + door panel line + handle
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(-halfL + 2, 4, 5, 9);
  ctx.fillRect(17, 4, 5, 9);
  ctx.strokeStyle = 'rgba(15,23,42,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-14, -h + 15);
  ctx.lineTo(-14, 4);
  ctx.moveTo(20, -h + 15);
  ctx.lineTo(20, 4);
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(10, -13, 6, 2.5);

  drawGlassPanel(ctx, -16, -h + 2, 35, 17, 3.5);
  // Rally carbon wing mirror & roof scoop
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, 16, -h + 13, 5.5, 4.2, 1.5);
  ctx.fill();
  ctx.fillStyle = style.accentColor;
  ctx.fillRect(-2, -h - 7, 12, 4.5);
  ctx.fillRect(-halfL + 14, -7, halfL * 1.65, 4);

  // Front bash skid plate
  ctx.fillStyle = '#94A3B8';
  roundRectPath(ctx, halfL - 8, 4, 10, 4, 1.5);
  ctx.fill();

  drawHeadlightCluster(ctx, halfL - 2, -7, 4, 65);
  ctx.fillStyle = input.brake ? '#FF3B30' : '#991B1B';
  ctx.fillRect(-halfL + 2, -16, 6, 4);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-halfL + 2, -12, 6, 2.5);
}

function drawExpeditionSUVBody(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  halfL: number,
  h: number,
  style: VehicleCustomStyle,
  input: InputState
) {
  const rx = spec.rearWheelOffsetX;
  const fx = spec.frontWheelOffsetX;
  const archR = spec.wheelRadius + 5;
  const wellY = 12;

  if (style.hasRoofRack) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-halfL + 17, -h - 11, 64, 4.5);
    ctx.fillStyle = '#DC2626';
    roundRectPath(ctx, -halfL + 24, -h - 19, 17, 8, 2);
    ctx.fill();
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(-halfL + 46, -h - 17, 26, 6);
  }

  // Chrome rear exhaust tip
  ctx.fillStyle = makeChromeGradient(ctx, 3, 9);
  roundRectPath(ctx, -halfL - 2, 2, 9, 4.5, 2);
  ctx.fill();

  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.arc(rx, wellY, archR, Math.PI, 0);
  ctx.arc(fx, wellY, archR, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = makeBodyGradient(ctx, -h - 5, 8, style.paintColor);
  ctx.beginPath();
  ctx.moveTo(-halfL + 6, 7);
  ctx.lineTo(-halfL + 6, -24);
  ctx.lineTo(-halfL + 14, -h - 5);
  ctx.lineTo(22, -h - 5);
  ctx.lineTo(36, -19);
  ctx.lineTo(halfL - 5, -17);
  ctx.quadraticCurveTo(halfL + 2, -14, halfL, 7);
  ctx.lineTo(fx + archR - 2, 7);
  ctx.arc(fx, wellY, archR, -0.15, Math.PI + 0.15, true);
  ctx.lineTo(rx + archR - 2, 7);
  ctx.arc(rx, wellY, archR, -0.15, Math.PI + 0.15, true);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Rear door-mounted full-size spare tire with hub bolt cap
  ctx.fillStyle = '#18181B';
  roundRectPath(ctx, -halfL - 10, -26, 11, 26, 2.5);
  ctx.fill();
  ctx.fillStyle = '#475569';
  ctx.fillRect(-halfL - 6, -16, 4, 7);

  drawGlassPanel(ctx, -halfL + 19, -h, 28, 18, 3);
  drawGlassPanel(ctx, -12, -h, 30, 18, 3);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-14, -h);
  ctx.lineTo(-14, 5);
  ctx.moveTo(22, -h + 2);
  ctx.lineTo(22, 5);
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(24, -23, 7, 5.5);
  ctx.fillStyle = '#93C5FD';
  ctx.fillRect(24.5, -22, 2.5, 3.8);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(11, -15, 7, 2.6);
  ctx.fillRect(-23, -15, 7, 2.6);

  // Heavy steel bull bar + winch bumper
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(halfL - 5, 6);
  ctx.lineTo(halfL + 7, 6);
  ctx.lineTo(halfL + 5, -12);
  ctx.stroke();

  ctx.fillStyle = style.accentColor;
  ctx.fillRect(-halfL + 12, -8, halfL * 1.75, 4.5);

  drawHeadlightCluster(ctx, halfL - 2, -12, 4.2, 66);
  ctx.fillStyle = input.brake ? '#FF3B30' : '#991B1B';
  ctx.fillRect(-halfL + 3, -18, 5, 5);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-halfL + 3, -13, 5, 3);
}

function drawTractorBody(
  ctx: CanvasRenderingContext2D,
  spec: VehicleSpec,
  halfL: number,
  h: number,
  style: VehicleCustomStyle,
  input: InputState
) {
  const rx = spec.rearWheelOffsetX;

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-halfL + 12, 0, halfL * 1.75, 8.5);
  // Operator boarding step plate
  ctx.fillStyle = '#64748B';
  ctx.fillRect(-10, 8, 12, 3.5);

  // ROPS safety rollbar frame
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-40, -5);
  ctx.lineTo(-43, -h - 12);
  ctx.lineTo(-12, -h - 12);
  ctx.lineTo(-10, -14);
  ctx.stroke();

  // Vertical diesel exhaust stack with hinged rain flapper
  ctx.fillStyle = makeChromeGradient(ctx, -h - 16, -14);
  ctx.fillRect(17, -h - 18, 6, 28);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(16, -h - 20, 8, 3.5);

  // Cast-iron diesel engine & radiator louvres
  ctx.fillStyle = '#334155';
  roundRectPath(ctx, 2, -17, 41, 20, 2.5);
  ctx.fill();
  ctx.fillStyle = '#64748B';
  ctx.fillRect(7, -13, 29, 3.5);
  ctx.fillRect(7, -7, 29, 3.5);

  ctx.fillStyle = makeBodyGradient(ctx, -h + 5, 5, style.paintColor);
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(0, -34);
  ctx.lineTo(halfL - 12, -30);
  ctx.quadraticCurveTo(halfL, -27, halfL, -12);
  ctx.lineTo(5, -12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Heavy flared steel rear mudguard fender hugging rear tractor tire
  ctx.beginPath();
  ctx.arc(rx, 10, spec.wheelRadius + 6, Math.PI * 1.05, -0.25);
  ctx.lineWidth = 9;
  ctx.strokeStyle = adjustHex(style.paintColor, -15);
  ctx.stroke();

  // Front radiator grille + counterweight bumper
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(halfL - 6, -26, 5, 13);
  ctx.fillStyle = makeChromeGradient(ctx, -5, 8);
  roundRectPath(ctx, halfL - 4, -5, 12, 11, 2);
  ctx.fill();

  ctx.fillStyle = style.accentColor;
  ctx.fillRect(5, -26, halfL - 19, 4);
  drawHeadlightCluster(ctx, halfL - 1, -20, 4, 65);

  ctx.fillStyle = input.brake ? '#FF3B30' : '#991B1B';
  ctx.fillRect(-halfL + 5, -17, 6, 4.5);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-halfL + 5, -12.5, 6, 3);
  void h;
}



