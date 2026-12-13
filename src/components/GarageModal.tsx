import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CarFront,
  Check,
  CircleDollarSign,
  Cog,
  Disc,
  Fuel,
  Gauge,
  Lock,
  Map,
  Play,
  SlidersHorizontal,
  User,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AirSensitivity,
  CarSoundMode,
  DriverId,
  DrivingSettings,
  RimStyle,
  SaveData,
  StageId,
  UpgradeKey,
  VehicleCustomStyle,
  VehicleId,
} from '../game/types';
import {
  computeVehicleStats,
  DRIVER_ORDER,
  DRIVER_SPECS,
  getLevelTargetM,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  PAINT_SWATCHES,
  STAGE_CONFIGS,
  STAGE_ORDER,
  VEHICLE_ORDER,
  VEHICLE_SPECS,
} from '../game/vehicles';
import { drawVehicleWithDriver } from '../game/renderer';
import { createInitialCarState } from '../game/physics';
import { buildWorldStage } from '../game/terrain';

export type GarageTab = 'toolbox' | 'cars' | 'settings';

/* ---------------- REAL HUMAN DRIVER PORTRAIT ---------------- */

const DriverPortrait: React.FC<{ driver: (typeof DRIVER_SPECS)[DriverId] }> = ({ driver: d }) => (
  <svg viewBox="0 0 48 48" className="w-8 h-8 shrink-0" aria-hidden="true">
    <rect x="20" y="34" width="8" height="8" rx="2" fill="#DCAA82" />
    <path d="M12 45 Q24 38 36 45 L38 48 L10 48 Z" fill={d.suitColor} />
    <path d="M12 45 Q20 40 24 44 L24 48 L10 48 Z" fill={d.stripeColor} opacity="0.88" />
    <ellipse cx="14.5" cy="23.5" rx="2.3" ry="3.2" fill="#D99E73" stroke="#7C4720" strokeWidth="1" />
    <path
      d="M15 20 Q15 11 25 11 Q34 11 35 20 L35 26 Q34 34 25 35 Q16 34 15 26 Z"
      fill="#F1C29B"
      stroke="#7C4720"
      strokeWidth="1.2"
    />
    <ellipse
      cx="29"
      cy="25.5"
      rx="2.6"
      ry="1.5"
      fill={d.id === 'maya' || d.id === 'zara' || d.id === 'elena' ? '#F472B6' : '#D97706'}
      opacity="0.22"
    />
    <path d="M32 21 L37 24.5 L33.5 26.5" fill="#F1C29B" stroke="#8D5524" strokeWidth="1.1" strokeLinejoin="round" />
    <circle cx="33.8" cy="25.3" r="0.7" fill="#6B3E1B" />
    <path
      d="M15 20 Q16 10 26 11 Q34 11 33 17 Q26 16 17 22 Z"
      fill={
        d.id === 'zara'
          ? '#1E1B4B'
          : d.id === 'maya'
            ? '#7F1D1D'
            : d.id === 'elena'
              ? '#B45309'
              : '#3B1E08'
      }
    />
    {d.id === 'maya' && (
      <path d="M15 21 Q10 26 11 33" stroke="#7F1D1D" strokeWidth="3.5" fill="none" strokeLinecap="round" />
    )}
    <path d="M25.5 18.2 Q28.8 16.8 31.8 18.4" stroke="#3B1E08" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    <ellipse cx="29" cy="21" rx="2.7" ry="2.1" fill="#FFFFFF" stroke="#451A03" strokeWidth="0.8" />
    <path
      d="M26.5 19.9 Q29 18.4 31.6 20"
      stroke={d.id === 'maya' || d.id === 'zara' || d.id === 'elena' ? '#0F172A' : '#5C3216'}
      strokeWidth="1.2"
      fill="none"
    />
    <circle cx="29.6" cy="21" r="1.2" fill="#1E293B" />
    <circle cx="30" cy="20.6" r="0.4" fill="#FFFFFF" />
    <path d="M26.5 29 Q29.5 30.8 32.2 28.8" stroke="#8D4925" strokeWidth="1.3" fill="none" strokeLinecap="round" />
    {d.id === 'bill' && (
      <>
        <path d="M13 15 Q24 6 35 15 Z" fill="#8B4513" stroke="#3B1805" strokeWidth="1" />
        <path d="M9 15.5 Q24 19 39 14.5" stroke="#9A4E1A" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      </>
    )}
    {(d.id === 'maya' || d.id === 'zara') && (
      <path d="M15 16 Q25 9 36 15 L39 16.5 L26 15 Z" fill={d.helmetColor} />
    )}
    {d.id === 'vik' && (
      <>
        <rect x="14" y="13" width="21" height="3" rx="1" fill="#1E293B" />
        <rect x="24" y="11" width="9" height="5" rx="2" fill="#38BDF8" stroke="#F59E0B" strokeWidth="1.2" />
      </>
    )}
    {d.id === 'kabir' && (
      <>
        <rect x="15" y="14" width="20" height="3.2" fill="#EA580C" />
        <path d="M26 31 Q30 33 33.5 30" stroke="#1E293B" strokeWidth="1.4" fill="none" />
      </>
    )}
    {d.id === 'elena' && (
      <>
        <path d="M15 16 Q25 7 35 16 Z" fill="#1D4ED8" />
        <circle cx="25" cy="9" r="2.2" fill="#FACC15" />
        <path d="M26 31 Q29.5 33 32.5 30.5" stroke="#BE185D" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </>
    )}
  </svg>
);

/* ---------------- PHYSICAL GARAGE WORKSHOP CANVAS BAY ---------------- */

interface GarageBayCanvasProps {
  vehicleId: VehicleId;
  driverId: DriverId;
  save: SaveData;
  bounceSignal: number;
}

const GarageBayCanvas: React.FC<GarageBayCanvasProps> = ({
  vehicleId,
  driverId,
  save,
  bounceSignal,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spec = VEHICLE_SPECS[vehicleId];
  const driverSpec = DRIVER_SPECS[driverId];
  const upgrades = save.upgrades[vehicleId];
  const style = save.styles[vehicleId];
  const stats = computeVehicleStats(vehicleId, upgrades);

  const dropVelRef = useRef(0);
  const dropOffsetRef = useRef(-14);
  const suspensionTravel = stats.suspensionTravel;

  useEffect(() => {
    dropOffsetRef.current = -12;
    dropVelRef.current = 0;
  }, [bounceSignal, vehicleId]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const world = buildWorldStage('countryside', 200, 1);
    const car = createInitialCarState(world, spec, computeVehicleStats(vehicleId, upgrades), 80);

    let viewW = 460;
    let viewH = 265;
    let dpr = 1;
    let bgCanvas: HTMLCanvasElement | null = null;

    const rebuildStaticBay = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = wrap.getBoundingClientRect();
      viewW = Math.max(200, Math.round(rect.width || wrap.clientWidth || 460));
      viewH = Math.max(140, Math.round(rect.height || wrap.clientHeight || 265));
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);

      const off = document.createElement('canvas');
      off.width = Math.round(viewW * dpr);
      off.height = Math.round(viewH * dpr);
      const bg = off.getContext('2d');
      if (!bg) return;

      bg.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = viewW;
      const h = viewH;
      const floorY = Math.round(h * 0.79);
      const propScale = Math.max(0.62, Math.min(1.18, Math.min(w / 420, h / 250)));

      // 1. Workshop Back Wall
      const wallGrad = bg.createLinearGradient(0, 0, 0, floorY);
      wallGrad.addColorStop(0, '#1E1B18');
      wallGrad.addColorStop(0.6, '#2D2723');
      wallGrad.addColorStop(1, '#26211D');
      bg.fillStyle = wallGrad;
      bg.fillRect(0, 0, w, floorY);

      bg.fillStyle = 'rgba(255, 255, 255, 0.025)';
      for (let rx = 0; rx < w; rx += 18) {
        bg.fillRect(rx, 0, 6, floorY * 0.72);
      }

      // Lower brick shop wainscoting
      const brickY = Math.round(floorY * 0.7);
      bg.fillStyle = '#3B2820';
      bg.fillRect(0, brickY, w, floorY - brickY);
      bg.strokeStyle = 'rgba(15, 10, 8, 0.45)';
      bg.lineWidth = 1;
      const brickRowH = Math.max(10, Math.round((floorY - brickY) / 4));
      for (let row = 0; row < 4; row++) {
        const y = brickY + row * brickRowH;
        bg.beginPath();
        bg.moveTo(0, y);
        bg.lineTo(w, y);
        bg.stroke();
        const offset = (row % 2) * 14;
        for (let bx = offset; bx < w; bx += 28) {
          bg.beginPath();
          bg.moveTo(bx, y);
          bg.lineTo(bx, Math.min(floorY, y + brickRowH));
          bg.stroke();
        }
      }

      bg.fillStyle = '#44403C';
      bg.fillRect(0, brickY - 4, w, 5);

      // 2. Wall Tool Pegboard (wrenches, screwdrivers, ratchet)
      const pegW = Math.round(112 * propScale);
      const pegH = Math.round(74 * propScale);
      const pegX = Math.max(12, Math.round(w * 0.035));
      const pegY = Math.max(32, Math.round(h * 0.14));
      bg.fillStyle = '#18181B';
      bg.fillRect(pegX, pegY, pegW, pegH);
      bg.strokeStyle = '#57534E';
      bg.lineWidth = 2;
      bg.strokeRect(pegX, pegY, pegW, pegH);

      bg.fillStyle = '#3F3F46';
      for (let px = pegX + 7; px < pegX + pegW - 5; px += Math.max(7, Math.round(9 * propScale))) {
        for (let py = pegY + 7; py < pegY + pegH - 5; py += Math.max(7, Math.round(9 * propScale))) {
          bg.fillRect(px, py, 2, 2);
        }
      }

      for (let i = 0; i < 4; i++) {
        const wx = pegX + (14 + i * 14) * propScale;
        const wLen = (34 - i * 4) * propScale;
        bg.strokeStyle = '#CBD5E1';
        bg.lineWidth = Math.max(2, 2.8 * propScale);
        bg.beginPath();
        bg.moveTo(wx, pegY + 12 * propScale);
        bg.lineTo(wx, pegY + 12 * propScale + wLen);
        bg.stroke();
        bg.fillStyle = '#CBD5E1';
        bg.beginPath();
        bg.arc(wx, pegY + 12 * propScale, 3.8 * propScale, 0, Math.PI * 2);
        bg.arc(wx, pegY + 12 * propScale + wLen, 3.4 * propScale, 0, Math.PI * 2);
        bg.fill();
      }

      for (let i = 0; i < 3; i++) {
        const sx = pegX + (74 + i * 11) * propScale;
        bg.fillStyle = i % 2 === 0 ? '#DC2626' : '#F59E0B';
        bg.fillRect(sx - 2.5 * propScale, pegY + 12 * propScale, 5 * propScale, 13 * propScale);
        bg.fillStyle = '#E2E8F0';
        bg.fillRect(sx - 1, pegY + 25 * propScale, 2, 22 * propScale);
      }

      // 3. Red Mechanic Rolling Tool Chest
      const chestW = Math.round(78 * propScale);
      const chestH = Math.round(80 * propScale);
      const chestX = w - chestW - Math.max(10, Math.round(w * 0.03));
      const chestY = floorY - chestH;
      bg.fillStyle = '#B91C1C';
      bg.fillRect(chestX, chestY, chestW, chestH);
      bg.strokeStyle = '#450A0A';
      bg.lineWidth = 2;
      bg.strokeRect(chestX, chestY, chestW, chestH);
      bg.fillStyle = '#991B1B';
      bg.fillRect(chestX + 4, chestY + 4, chestW - 8, Math.round(13 * propScale));
      const drawerStep = Math.round(14 * propScale);
      for (let d = 0; d < 4; d++) {
        const dy = chestY + Math.round(20 * propScale) + d * drawerStep;
        if (dy + 10 < floorY) {
          bg.fillStyle = '#DC2626';
          bg.fillRect(chestX + 5, dy, chestW - 10, Math.max(7, drawerStep - 3));
          bg.fillStyle = '#E2E8F0';
          bg.fillRect(chestX + 14, dy + 3, Math.max(12, chestW - 28), 2.5);
        }
      }
      bg.fillStyle = '#09090B';
      bg.beginPath();
      bg.arc(chestX + 12, floorY - 2, 4, 0, Math.PI * 2);
      bg.arc(chestX + chestW - 12, floorY - 2, 4, 0, Math.PI * 2);
      bg.fill();

      // 4. Stacked Spare Tires
      const tireStackX = Math.max(24, Math.round(w * 0.08));
      const tireW = Math.round(38 * propScale);
      const tireH = Math.round(11 * propScale);
      for (let st = 0; st < 3; st++) {
        const ty = floorY - tireH - st * (tireH + 1);
        bg.fillStyle = '#18181B';
        bg.strokeStyle = '#3F3F46';
        bg.lineWidth = 1.5;
        bg.beginPath();
        bg.roundRect?.(tireStackX - tireW / 2, ty, tireW, tireH, 4);
        if (!bg.roundRect) bg.rect(tireStackX - tireW / 2, ty, tireW, tireH);
        bg.fill();
        bg.stroke();
      }

      // 5. Garage Concrete Floor & Yellow Service Bay Markings
      const floorGrad = bg.createLinearGradient(0, floorY, 0, h);
      floorGrad.addColorStop(0, '#3F3F46');
      floorGrad.addColorStop(0.3, '#27272A');
      floorGrad.addColorStop(1, '#18181B');
      bg.fillStyle = floorGrad;
      bg.fillRect(0, floorY, w, h - floorY);

      bg.fillStyle = '#F59E0B';
      bg.fillRect(18, floorY + 2, w - 36, 3);
      bg.fillStyle = '#09090B';
      for (let hx = 24; hx < w - 42; hx += 26) {
        bg.fillRect(hx, floorY + 2, 10, 3);
      }

      // 6. Overhead Shop Lamps + Warm Garage Light Cones
      const lampPositions = [w * 0.34, w * 0.68];
      for (const lx of lampPositions) {
        bg.strokeStyle = '#52525B';
        bg.lineWidth = 2;
        bg.beginPath();
        bg.moveTo(lx, 0);
        bg.lineTo(lx, 18);
        bg.stroke();

        const cone = bg.createRadialGradient(lx, 24, 6, lx, h * 0.55, Math.max(w, h) * 0.55);
        cone.addColorStop(0, 'rgba(254, 243, 199, 0.24)');
        cone.addColorStop(0.55, 'rgba(245, 158, 11, 0.08)');
        cone.addColorStop(1, 'rgba(245, 158, 11, 0)');
        bg.fillStyle = cone;
        bg.beginPath();
        bg.moveTo(lx - 18, 22);
        bg.lineTo(lx + 18, 22);
        bg.lineTo(lx + w * 0.35, h);
        bg.lineTo(lx - w * 0.35, h);
        bg.closePath();
        bg.fill();

        bg.fillStyle = '#27272A';
        bg.beginPath();
        bg.moveTo(lx - 20, 22);
        bg.lineTo(lx - 9, 13);
        bg.lineTo(lx + 9, 13);
        bg.lineTo(lx + 20, 22);
        bg.closePath();
        bg.fill();
        bg.fillStyle = '#FEF08A';
        bg.fillRect(lx - 12, 22, 24, 3);
      }

      bgCanvas = off;
    };

    rebuildStaticBay();
    const ro = new ResizeObserver(rebuildStaticBay);
    ro.observe(wrap);

    let rafId = 0;
    let lastT = performance.now();

    const renderBay = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;
      const tSec = now * 0.001;

      const acc = -dropOffsetRef.current * 190 - dropVelRef.current * 14;
      dropVelRef.current += acc * dt;
      dropOffsetRef.current += dropVelRef.current * dt;

      const w = viewW;
      const h = viewH;
      const floorY = Math.round(h * 0.79);

      const fitW = (w * 0.66) / Math.max(125, spec.chassisLength + spec.wheelRadius * 2.2);
      const fitH = (h * 0.5) / Math.max(85, spec.chassisHeight + spec.wheelRadius * 2 + spec.headOffsetY + 24);
      const previewScale = Math.max(0.62, Math.min(1.55, fitW, fitH));
      const wheelRestExt = Math.max(4, suspensionTravel - 2.5);
      const floorWorldY = (floorY + 10) / previewScale;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (bgCanvas) {
        ctx.drawImage(bgCanvas, 0, 0, w, h);
      }

      const idleBreath = Math.sin(tSec * 2.3) * 0.55;
      car.x = (w * 0.49) / previewScale;
      car.y = floorWorldY - wheelRestExt - spec.wheelRadius + dropOffsetRef.current + idleBreath;
      car.angle = dropOffsetRef.current * 0.008;
      car.frontWheel.worldX = car.x + spec.frontWheelOffsetX;
      car.frontWheel.worldY = car.y + wheelRestExt;
      car.rearWheel.worldX = car.x + spec.rearWheelOffsetX;
      car.rearWheel.worldY = car.y + wheelRestExt;
      car.frontWheel.onGround = true;
      car.rearWheel.onGround = true;
      car.headX = car.x + spec.driverSeatX;
      car.headY = car.y + spec.driverSeatY - spec.headOffsetY + idleBreath * 0.35;

      const rearTireScreenX = car.rearWheel.worldX * previewScale;
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(rearTireScreenX - spec.wheelRadius * previewScale - 12, floorY + 10);
      ctx.lineTo(rearTireScreenX - spec.wheelRadius * previewScale - 2, floorY + 10);
      ctx.lineTo(rearTireScreenX - spec.wheelRadius * previewScale - 2, floorY + 2);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.scale(previewScale, previewScale);
      drawVehicleWithDriver(ctx, car, spec, driverSpec, style, { gas: false, brake: false }, tSec);
      ctx.restore();

      rafId = requestAnimationFrame(renderBay);
    };

    rafId = requestAnimationFrame(renderBay);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [driverSpec, spec, style, suspensionTravel, upgrades, vehicleId]);

  return (
    <div ref={wrapRef} className="w-full h-full relative">
      <canvas
        ref={canvasRef}
        data-testid="garage-bay-canvas"
        className="block w-full h-full"
      />
    </div>
  );
};

/* ---------------- PHYSICAL GARAGE WORKSHOP MODAL ---------------- */

interface GarageWorkshopProps {
  save: SaveData;
  initialTab: GarageTab;
  onClose: () => void;
  onUpgrade: (key: UpgradeKey) => void;
  onUpdateStyle: (patch: Partial<VehicleCustomStyle>) => void;
  onSelectOrUnlockVehicle: (id: VehicleId) => void;
  onSelectOrUnlockDriver: (id: DriverId) => void;
  onUpdateSettings: (patch: Partial<DrivingSettings>) => void;
  onToggleMute: () => void;
  onOpenMapStore: () => void;
  onDriveNow: () => void;
}

const UPGRADE_META: Array<{
  key: UpgradeKey;
  label: string;
  tool: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    key: 'engine',
    label: 'Engine Block',
    tool: 'Torque Wrench',
    desc: 'Top speed & throttle punch',
    icon: <Gauge className="w-3.5 h-3.5 text-amber-400 shrink-0" />,
  },
  {
    key: 'gearbox',
    label: 'Climb Gearbox',
    tool: 'Gear Ratchet',
    desc: 'Low-end steep hill climb pull',
    icon: <Cog className="w-3.5 h-3.5 text-amber-400 shrink-0" />,
  },
  {
    key: 'suspension',
    label: 'Coil Suspension',
    tool: 'Spring Caliper',
    desc: 'Smooth bump absorb & rebound',
    icon: <Wrench className="w-3.5 h-3.5 text-amber-400 shrink-0" />,
  },
  {
    key: 'brakes',
    label: 'Disc Brakes',
    tool: 'Brake Bleeder',
    desc: 'Downhill bite & mid-air hold',
    icon: <Disc className="w-3.5 h-3.5 text-amber-400 shrink-0" />,
  },
  {
    key: 'tires',
    label: 'All-Terrain Tires',
    tool: 'Impact Gun',
    desc: 'Deep grip on mud, sand & ice',
    icon: <CarFront className="w-3.5 h-3.5 text-amber-400 shrink-0" />,
  },
  {
    key: 'fuel',
    label: 'Fuel Cell Tank',
    tool: 'Pressure Gauge',
    desc: 'Larger tank & slower drain',
    icon: <Fuel className="w-3.5 h-3.5 text-amber-400 shrink-0" />,
  },
];

const RIM_OPTIONS: Array<{ id: RimStyle; label: string }> = [
  { id: 'steel', label: 'Steel' },
  { id: 'alloy', label: 'Alloy' },
  { id: 'spoke', label: 'Spoke' },
  { id: 'beadlock', label: 'Beadlock' },
];

const AIR_MODES: Array<{ id: AirSensitivity; label: string; desc: string }> = [
  { id: 'smooth', label: 'Smooth', desc: 'Gentle tilt' },
  { id: 'normal', label: 'Normal', desc: 'Balanced' },
  { id: 'pro', label: 'Pro', desc: 'Fast flips' },
];

const CAR_SOUND_MODES: Array<{ id: CarSoundMode; label: string; desc: string }> = [
  { id: 'balanced', label: 'Balanced', desc: 'Real stock tone' },
  { id: 'sport', label: 'Sport', desc: 'Higher rev pitch' },
  { id: 'heavy', label: 'Heavy', desc: 'Deep bass rumble' },
];

export const GarageWorkshop: React.FC<GarageWorkshopProps> = ({
  save,
  initialTab,
  onClose,
  onUpgrade,
  onUpdateStyle,
  onSelectOrUnlockVehicle,
  onSelectOrUnlockDriver,
  onUpdateSettings,
  onToggleMute,
  onOpenMapStore,
  onDriveNow,
}) => {
  const [tab, setTab] = useState<GarageTab>(initialTab);
  const [previewVehicleId, setPreviewVehicleId] = useState<VehicleId>(save.selectedVehicle);
  const [bounceSignal, setBounceSignal] = useState(0);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setPreviewVehicleId(save.selectedVehicle);
  }, [save.selectedVehicle]);

  const showcaseVehicleId = tab === 'cars' ? previewVehicleId : save.selectedVehicle;
  const spec = VEHICLE_SPECS[showcaseVehicleId];
  const driverSpec = DRIVER_SPECS[save.selectedDriver];
  const upgrades = save.upgrades[showcaseVehicleId];
  const style = save.styles[showcaseVehicleId];
  const stats = computeVehicleStats(showcaseVehicleId, upgrades);
  const activeStage = STAGE_CONFIGS[save.selectedStage];

  const showcaseUnlocked = save.unlockedVehicles.includes(showcaseVehicleId);
  const canAffordShowcase = save.coins >= spec.unlockCost;

  const triggerUpgrade = (key: UpgradeKey) => {
    onUpgrade(key);
    setBounceSignal((c) => c + 1);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col bg-stone-950 text-stone-100"
      role="dialog"
      aria-modal="true"
      aria-label="Mechanic Garage Workshop"
      data-testid="garage-workshop"
    >
      {/* Top Workshop Overhead Bar */}
      <header className="flex flex-wrap @xl:flex-nowrap items-center justify-between gap-1.5 @xl:gap-2 px-2.5 py-1.5 @5xl:px-4 @5xl:py-2 border-b border-stone-800 bg-stone-900 shrink-0">
        <div className="flex items-center gap-1.5 @xl:gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Exit Garage"
            className="h-8 @5xl:h-9 px-2 @5xl:px-2.5 rounded-lg border border-stone-700 hover:border-amber-400 bg-stone-800 text-stone-200 flex items-center gap-1 text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <div className="min-w-0 shrink-0">
            <h2 className="font-display text-base @5xl:text-lg font-extrabold tracking-wide text-stone-50 leading-none whitespace-nowrap">
              GARAGE <span className="hidden @5xl:inline">WORKSHOP</span>
            </h2>
            <p className="text-[10px] text-stone-400 truncate hidden @5xl:block">
              {spec.name} parked in Bay 01 · Stage: {activeStage.name}
            </p>
          </div>
        </div>

        {/* 3 Requested Garage Menu Tabs + Maps */}
        <nav
          className="order-3 @xl:order-2 w-full @xl:w-auto flex items-center justify-between @xl:justify-center gap-1 @xl:gap-1.5 overflow-x-auto"
          aria-label="Garage Sections"
        >
          <button
            type="button"
            onClick={() => setTab('toolbox')}
            data-testid="garage-tab-toolbox"
            className={`flex-1 @xl:flex-none justify-center h-8 @5xl:h-9 px-2 @3xl:px-3.5 rounded-lg border text-xs font-bold flex items-center gap-1 @xl:gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              tab === 'toolbox'
                ? 'border-amber-400 bg-amber-500 text-stone-950'
                : 'border-stone-700 bg-stone-800 text-stone-200 hover:border-stone-500'
            }`}
          >
            <Wrench className="w-3.5 h-3.5 shrink-0" />
            <span>Tool Box</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('cars')}
            data-testid="garage-tab-cars"
            className={`flex-1 @xl:flex-none justify-center h-8 @5xl:h-9 px-2 @3xl:px-3.5 rounded-lg border text-xs font-bold flex items-center gap-1 @xl:gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              tab === 'cars'
                ? 'border-amber-400 bg-amber-500 text-stone-950'
                : 'border-stone-700 bg-stone-800 text-stone-200 hover:border-stone-500'
            }`}
          >
            <CarFront className="w-3.5 h-3.5 shrink-0" />
            <span>Buy Cars</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('settings')}
            data-testid="garage-tab-settings"
            className={`flex-1 @xl:flex-none justify-center h-8 @5xl:h-9 px-2 @3xl:px-3.5 rounded-lg border text-xs font-bold flex items-center gap-1 @xl:gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              tab === 'settings'
                ? 'border-amber-400 bg-amber-500 text-stone-950'
                : 'border-stone-700 bg-stone-800 text-stone-200 hover:border-stone-500'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={onOpenMapStore}
            aria-label="Open Maps"
            className="flex h-8 @5xl:h-9 px-2 @5xl:px-2.5 rounded-lg border border-stone-700 bg-stone-800 text-stone-200 hover:border-amber-400 text-xs font-semibold items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Map className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Maps</span>
          </button>
        </nav>

        {/* Right Wallet & Drive Action */}
        <div className="order-2 @xl:order-3 flex items-center gap-1.5 @xl:gap-2 shrink-0">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-950 border border-stone-800">
            <CircleDollarSign className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4 text-amber-400 shrink-0" />
            <span
              className="text-xs @5xl:text-sm font-bold font-mono-num text-amber-400"
              data-testid="garage-coins"
            >
              {save.coins.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={onDriveNow}
            className="h-8 @5xl:h-9 px-3 @5xl:px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-sm @5xl:text-base font-extrabold tracking-wide flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>DRIVE</span>
          </button>
        </div>
      </header>

      {/* Main Physical Workshop Interior Split: Top/Left Bay Scene | Bottom/Right Workbench */}
      <div className="flex-1 min-h-0 flex flex-col @xl:grid @xl:grid-cols-12 overflow-hidden">
        {/* Illuminated Mechanic Garage Bay with Parked Car & Hanging Tools */}
        <section
          aria-label="Parked Vehicle Bay"
          className="h-44 @xl:h-auto @xl:col-span-5 flex flex-col border-b @xl:border-b-0 @xl:border-r border-stone-800 bg-stone-950 min-h-0 shrink-0"
        >
          <div className="relative flex-1 min-h-0 overflow-hidden">
            <GarageBayCanvas
              vehicleId={showcaseVehicleId}
              driverId={save.selectedDriver}
              save={save}
              bounceSignal={bounceSignal}
            />

            {/* Clean Workshop Bay Overlay Caption */}
            <div className="absolute top-2 left-2.5 right-2.5 flex items-center justify-between pointer-events-none">
              <div className="px-2 py-0.5 rounded bg-stone-950/80 border border-stone-700/80 text-[10px] font-mono-num uppercase text-amber-300 font-bold">
                {spec.category} · {spec.name}
              </div>
              {!showcaseUnlocked && (
                <div className="px-2 py-0.5 rounded bg-amber-500 text-stone-950 text-[10px] font-mono-num font-extrabold">
                  LOCKED · {spec.unlockCost.toLocaleString()}
                </div>
              )}
            </div>
          </div>

          {tab === 'cars' && !showcaseUnlocked && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-t border-stone-800 bg-stone-950 shrink-0">
              <span className="text-[11px] text-stone-300 truncate">{spec.tagline}</span>
              <button
                type="button"
                disabled={!canAffordShowcase}
                onClick={() => {
                  onSelectOrUnlockVehicle(showcaseVehicleId);
                  setBounceSignal((c) => c + 1);
                }}
                className={`px-3 py-1 rounded-lg font-mono-num text-xs font-extrabold shrink-0 whitespace-nowrap ${
                  canAffordShowcase
                    ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 cursor-pointer'
                    : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                }`}
              >
                BUY · {spec.unlockCost.toLocaleString()}
              </button>
            </div>
          )}

          {/* Live Vehicle Telemetry Strip Under Parked Car */}
          <div className="grid grid-cols-4 border-t border-stone-800 bg-stone-900/95 divide-x divide-stone-800 shrink-0">
            <div className="px-2 py-1 text-center">
              <div className="text-[9px] uppercase text-stone-400 font-semibold">Top Speed</div>
              <div className="text-xs @5xl:text-sm font-bold font-mono-num text-stone-100">
                {Math.round(stats.topSpeed)}
              </div>
            </div>
            <div className="px-2 py-1 text-center">
              <div className="text-[9px] uppercase text-stone-400 font-semibold">Torque</div>
              <div className="text-xs @5xl:text-sm font-bold font-mono-num text-amber-400">
                {Math.round(stats.engineTorque)}
              </div>
            </div>
            <div className="px-2 py-1 text-center">
              <div className="text-[9px] uppercase text-stone-400 font-semibold">Grip</div>
              <div className="text-xs @5xl:text-sm font-bold font-mono-num text-emerald-400">
                {stats.tireGrip.toFixed(2)}x
              </div>
            </div>
            <div className="px-2 py-1 text-center">
              <div className="text-[9px] uppercase text-stone-400 font-semibold">Fuel Tank</div>
              <div className="text-xs @5xl:text-sm font-bold font-mono-num text-sky-400">
                {Math.round(stats.fuelCapacity)}
              </div>
            </div>
          </div>
        </section>

        {/* Right: Active Workbench Controls (Tool Box / Buy Cars / Driving Settings) */}
        <section className="flex-1 @xl:col-span-7 overflow-y-auto p-2.5 @5xl:p-4 bg-stone-900/60 min-h-0">
          {tab === 'toolbox' && (
            <div className="flex flex-col gap-2 @5xl:gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm @5xl:text-lg font-extrabold tracking-wide text-stone-50">
                    MECHANIC TOOL BOX UPGRADES
                  </h3>
                  <p className="text-[10px] @5xl:text-xs text-stone-400">
                    Tune your parked {spec.name} with workshop parts
                  </p>
                </div>
                <span className="text-[11px] font-mono-num text-amber-300 font-semibold shrink-0">
                  Driver: {driverSpec.name}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 @5xl:gap-2">
                {UPGRADE_META.map((item) => {
                  const level = upgrades[item.key] || 1;
                  const isMax = level >= MAX_UPGRADE_LEVEL;
                  const cost = getUpgradeCost(item.key, level);
                  const canAfford = !isMax && save.coins >= cost;

                  return (
                    <div
                      key={item.key}
                      className="p-2 @5xl:p-2.5 rounded-xl border border-stone-800 bg-stone-950/75 flex flex-col justify-between gap-1.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {item.icon}
                            <span className="font-display text-xs @5xl:text-base font-bold text-stone-100 truncate">
                              {item.label}
                            </span>
                          </div>
                          <span className="text-[10px] @5xl:text-[11px] font-mono-num text-amber-400 font-bold shrink-0">
                            LV {level}/{MAX_UPGRADE_LEVEL}
                          </span>
                        </div>
                        <p className="text-[10px] text-stone-400 truncate mt-0.5 hidden @5xl:block">
                          {item.tool} · {item.desc}
                        </p>
                        <div className="flex gap-[1.5px] mt-1.5">
                          {Array.from({ length: MAX_UPGRADE_LEVEL }, (_, idx) => (
                            <div
                              key={idx}
                              className={`flex-1 h-1 @5xl:h-1.5 rounded-[1px] ${
                                idx < level ? 'bg-amber-400' : 'bg-stone-800'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isMax || !canAfford}
                        onClick={() => triggerUpgrade(item.key)}
                        data-testid={`upgrade-${item.key}`}
                        className={`w-full min-h-[28px] @5xl:min-h-[32px] px-2 py-0.5 rounded-lg font-mono-num text-[10px] @5xl:text-[11px] font-bold transition-colors ${
                          isMax
                            ? 'bg-stone-800 text-stone-500 cursor-default'
                            : canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 cursor-pointer'
                              : 'bg-stone-800 text-stone-500 border border-stone-700 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'MAXED OUT' : `UPGRADE · ${cost.toLocaleString()} COINS`}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Paint, Rim & Body Shop Strip */}
              <div className="p-2 @5xl:p-2.5 rounded-xl border border-stone-800 bg-stone-950/75 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mr-1">
                    Paint
                  </span>
                  {PAINT_SWATCHES.map((sw) => {
                    const active = style.paintColor === sw.hex;
                    return (
                      <button
                        key={sw.hex}
                        type="button"
                        aria-label={`Paint ${sw.name}`}
                        onClick={() => onUpdateStyle({ paintColor: sw.hex, accentColor: sw.accent })}
                        className={`w-5 h-5 @5xl:w-6 @5xl:h-6 rounded-md border-2 flex items-center justify-center cursor-pointer ${
                          active ? 'border-white scale-105' : 'border-stone-700'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      >
                        {active && <Check className="w-3 h-3 text-white" />}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {RIM_OPTIONS.map((rim) => (
                    <button
                      key={rim.id}
                      type="button"
                      onClick={() => onUpdateStyle({ rimStyle: rim.id })}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer ${
                        style.rimStyle === rim.id
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                          : 'border-stone-700 bg-stone-800 text-stone-300'
                      }`}
                    >
                      {rim.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => onUpdateStyle({ hasRoofRack: !style.hasRoofRack })}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer ${
                      style.hasRoofRack
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                        : 'border-stone-700 bg-stone-800 text-stone-300'
                    }`}
                  >
                    Roof Rack
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateStyle({ hasSpoiler: !style.hasSpoiler })}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer ${
                      style.hasSpoiler
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                        : 'border-stone-700 bg-stone-800 text-stone-300'
                    }`}
                  >
                    Rear Wing
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'cars' && (
            <div className="flex flex-col gap-2.5">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="font-display text-sm @5xl:text-lg font-extrabold tracking-wide text-stone-50">
                    BUY NEW CAR &amp; RIGS ({save.unlockedVehicles.length}/{VEHICLE_ORDER.length})
                  </h3>
                  <span className="text-[10px] text-stone-400">
                    Tap any car to park &amp; inspect in garage
                  </span>
                </div>
                <div className="grid grid-cols-2 @xl:grid-cols-3 gap-1.5">
                  {VEHICLE_ORDER.map((id) => {
                    const v = VEHICLE_SPECS[id];
                    const unlocked = save.unlockedVehicles.includes(id);
                    const equipped = id === save.selectedVehicle;
                    const previewing = id === showcaseVehicleId;
                    const canAfford = save.coins >= v.unlockCost;
                    return (
                      <button
                        key={id}
                        type="button"
                        data-testid={`vehicle-${id}`}
                        onClick={() => {
                          setPreviewVehicleId(id);
                          setBounceSignal((c) => c + 1);
                          if (unlocked || canAfford) {
                            onSelectOrUnlockVehicle(id);
                          }
                        }}
                        className={`p-1.5 @5xl:p-2 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-1 ${
                          equipped
                            ? 'border-amber-400 bg-amber-500/15 text-white'
                            : previewing
                              ? 'border-sky-400 bg-sky-500/15 text-white'
                              : unlocked
                                ? 'border-stone-700 bg-stone-800/80 text-stone-200 hover:border-stone-500'
                                : canAfford
                                  ? 'border-amber-600/70 bg-stone-950/80 text-stone-200 hover:border-amber-400'
                                  : 'border-stone-800 bg-stone-950/75 text-stone-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-bold truncate">{v.name}</span>
                          {!unlocked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
                        </div>
                        <div className="flex items-center justify-between text-[9px] @5xl:text-[10px] font-mono-num pt-0.5 border-t border-stone-800/80">
                          <span className="uppercase text-stone-400">{v.category}</span>
                          <span
                            className={
                              equipped
                                ? 'text-emerald-300 font-bold'
                                : unlocked
                                  ? 'text-stone-300'
                                  : canAfford
                                    ? 'text-amber-300 font-bold'
                                    : 'text-stone-500'
                            }
                          >
                            {equipped
                              ? 'EQUIPPED'
                              : unlocked
                                ? 'SELECT'
                                : `${v.unlockCost.toLocaleString()}`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Drivers Bay */}
              <div className="pt-2 border-t border-stone-800">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">
                  <User className="w-3 h-3 text-amber-400" />
                  <span>
                    Drivers ({save.unlockedDrivers.length}/{DRIVER_ORDER.length} Unlocked)
                  </span>
                </div>
                <div className="grid grid-cols-2 @xl:grid-cols-3 gap-1.5">
                  {DRIVER_ORDER.map((dId) => {
                    const d = DRIVER_SPECS[dId];
                    const unlocked = save.unlockedDrivers.includes(dId);
                    const selected = save.selectedDriver === dId;
                    const canAfford = save.coins >= d.unlockCost;
                    return (
                      <button
                        key={dId}
                        type="button"
                        disabled={!unlocked && !canAfford}
                        onClick={() => {
                          onSelectOrUnlockDriver(dId);
                          setBounceSignal((c) => c + 1);
                        }}
                        data-testid={`driver-${dId}`}
                        className={`p-1.5 @5xl:p-2 rounded-xl border flex items-center justify-between gap-1.5 text-left transition-colors ${
                          selected
                            ? 'border-amber-400 bg-amber-500/15 text-white'
                            : unlocked
                              ? 'border-stone-700 bg-stone-800/75 text-stone-200 hover:border-stone-500 cursor-pointer'
                              : canAfford
                                ? 'border-amber-600/70 bg-stone-950/75 text-stone-200 hover:border-amber-400 cursor-pointer'
                                : 'border-stone-800 bg-stone-950/75 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <DriverPortrait driver={d} />
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold truncate">{d.name}</div>
                            <div className="text-[9px] text-stone-400 truncate">{d.title}</div>
                          </div>
                        </div>
                        <span
                          className={`text-[9px] font-bold font-mono-num shrink-0 ${
                            selected
                              ? 'text-emerald-300'
                              : unlocked
                                ? 'text-stone-300'
                                : canAfford
                                  ? 'text-amber-300'
                                  : 'text-stone-500'
                          }`}
                        >
                          {selected ? 'ON' : unlocked ? 'USE' : d.unlockCost.toLocaleString()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <div className="flex flex-col gap-2 @5xl:gap-2.5">
              <div>
                <h3 className="font-display text-sm @5xl:text-lg font-extrabold tracking-wide text-stone-50">
                  DRIVING &amp; AUDIO SETTINGS
                </h3>
                <p className="text-[10px] @5xl:text-xs text-stone-400">
                  Adjust music mix, quieter vehicle engine sound, pedals, and air control
                </p>
              </div>

              {/* Music & Vehicle Sound Mix */}
              <div className="grid grid-cols-1 @xl:grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl border border-stone-800 bg-stone-950/75 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-stone-200">Music Volume</span>
                    <span className="font-mono-num text-amber-400 font-bold">
                      {Math.round(save.settings.musicVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(save.settings.musicVolume * 100)}
                    aria-label="Music Volume"
                    onChange={(e) =>
                      onUpdateSettings({ musicVolume: Number(e.target.value) / 100 })
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                <div className="p-2.5 rounded-xl border border-stone-800 bg-stone-950/75 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-stone-200">Vehicle Engine &amp; SFX</span>
                    <span className="font-mono-num text-amber-400 font-bold">
                      {Math.round(save.settings.vehicleVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(save.settings.vehicleVolume * 100)}
                    aria-label="Vehicle Engine Volume"
                    onChange={(e) =>
                      onUpdateSettings({ vehicleVolume: Number(e.target.value) / 100 })
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* Driving Control Options */}
              <div className="grid grid-cols-1 @xl:grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl border border-stone-800 bg-stone-950/75 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-stone-100">Pedal Layout</div>
                    <div className="text-[10px] text-stone-400">
                      {save.settings.swapPedals ? 'Gas Left / Brake Right' : 'Brake Left / Gas Right'}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="setting-swap-pedals"
                    onClick={() => onUpdateSettings({ swapPedals: !save.settings.swapPedals })}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap ${
                      save.settings.swapPedals
                        ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                        : 'border-stone-700 bg-stone-800 text-stone-200'
                    }`}
                  >
                    {save.settings.swapPedals ? 'Swapped' : 'Standard'}
                  </button>
                </div>

                <div className="p-2.5 rounded-xl border border-stone-800 bg-stone-950/75 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-stone-100">Camera Shake &amp; Audio</div>
                    <div className="text-[10px] text-stone-400">
                      Impact jolt &amp; master mute
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="setting-camera-shake"
                      onClick={() => onUpdateSettings({ cameraShake: !save.settings.cameraShake })}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap ${
                        save.settings.cameraShake
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                          : 'border-stone-700 bg-stone-800 text-stone-400'
                      }`}
                    >
                      Shake {save.settings.cameraShake ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={onToggleMute}
                      aria-label={save.muted ? 'Unmute Audio' : 'Mute Audio'}
                      className={`p-1.5 rounded-lg border cursor-pointer ${
                        save.muted
                          ? 'border-red-500/60 bg-red-500/20 text-red-300'
                          : 'border-stone-700 bg-stone-800 text-stone-200'
                      }`}
                    >
                      {save.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Air Pitch Control & Engine Sound Tone */}
              <div className="grid grid-cols-1 @xl:grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl border border-stone-800 bg-stone-950/75">
                  <div className="text-xs font-bold text-stone-100 mb-1.5">
                    Mid-Air Tilt Sensitivity
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {AIR_MODES.map((m) => {
                      const active = save.settings.airControl === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          data-testid={`setting-air-${m.id}`}
                          onClick={() => onUpdateSettings({ airControl: m.id })}
                          className={`px-2 py-1.5 rounded-lg border text-left cursor-pointer transition-colors ${
                            active
                              ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                              : 'border-stone-700 bg-stone-800 text-stone-300 hover:border-stone-500'
                          }`}
                        >
                          <div className="text-xs font-bold">{m.label}</div>
                          <div className="text-[10px] text-stone-400 truncate">{m.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-stone-800 bg-stone-950/75">
                  <div className="text-xs font-bold text-stone-100 mb-1.5">
                    Vehicle Engine Tone
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {CAR_SOUND_MODES.map((m) => {
                      const active = save.settings.carSoundMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          data-testid={`setting-sound-${m.id}`}
                          onClick={() => onUpdateSettings({ carSoundMode: m.id })}
                          className={`px-2 py-1.5 rounded-lg border text-left cursor-pointer transition-colors ${
                            active
                              ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                              : 'border-stone-700 bg-stone-800 text-stone-300 hover:border-stone-500'
                          }`}
                        >
                          <div className="text-xs font-bold">{m.label}</div>
                          <div className="text-[10px] text-stone-400 truncate">{m.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

/* ---------------- MAP STORE DIALOG ---------------- */

interface MapStoreModalProps {
  save: SaveData;
  onClose: () => void;
  onSelectOrUnlockStage: (id: StageId) => void;
  onDriveNow: () => void;
}

export const MapStoreModal: React.FC<MapStoreModalProps> = ({
  save,
  onClose,
  onSelectOrUnlockStage,
  onDriveNow,
}) => {
  const activeStage = STAGE_CONFIGS[save.selectedStage];
  const activeLvl = save.globalLevel || 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 @5xl:p-4 bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-label="Map Store"
    >
      <div className="w-full max-w-5xl max-h-[96%] flex flex-col rounded-2xl border border-stone-700 bg-stone-900 text-stone-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-stone-800 bg-stone-950/85 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
              <Map className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg @5xl:text-2xl font-extrabold tracking-wide text-stone-50 leading-none truncate">
                EXPEDITION MAPS
              </h2>
              <p className="text-[10px] @5xl:text-[11px] text-stone-400 truncate mt-0.5">
                Unlock Global Regions &amp; Day/Night Biomes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-stone-900 border border-stone-800">
              <CircleDollarSign className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-sm @5xl:text-base font-bold font-mono-num text-amber-400">
                {save.coins.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Map Store"
              className="w-8 h-8 rounded-xl border border-stone-700 hover:border-stone-500 bg-stone-800 text-stone-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-2 @5xl:p-3.5">
          <div className="grid grid-cols-1 @xl:grid-cols-2 @3xl:grid-cols-3 gap-2 @5xl:gap-2.5">
            {STAGE_ORDER.map((sId) => {
              const st = STAGE_CONFIGS[sId];
              const unlocked = save.unlockedStages.includes(sId);
              const selected = save.selectedStage === sId;
              const lvl = save.globalLevel || 1;
              const target = getLevelTargetM(sId, lvl);
              const canAfford = save.coins >= st.unlockCost;
              return (
                <div
                  key={sId}
                  className={`p-2 @5xl:p-2.5 rounded-xl border flex flex-col justify-between gap-1.5 @5xl:gap-2 ${
                    selected
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-stone-800 bg-stone-950/75'
                  }`}
                >
                  <div>
                    <div
                      className="h-9 @5xl:h-11 rounded-lg mb-1.5 @5xl:mb-2 border border-stone-800 relative overflow-hidden"
                      style={{
                        background: `linear-gradient(180deg, ${st.skyTop} 0%, ${st.skyHorizon} 62%, ${st.surfaceTop} 63%, ${st.soilTop} 100%)`,
                      }}
                    >
                      <span className="absolute top-1 left-1.5 text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-black/65 text-amber-300 font-bold">
                        {st.country} · {st.biome}
                      </span>
                      <span className="absolute top-1 right-1.5 text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-black/65 text-stone-200">
                        {st.timeOfDay}
                      </span>
                    </div>
                    <div className="font-display text-base @5xl:text-lg font-bold text-stone-100 leading-tight truncate">
                      {st.name}
                    </div>
                    <div className="text-[11px] font-semibold text-amber-400 truncate">
                      {st.region}
                    </div>
                    <div className="mt-1 text-[10px] font-mono-num text-stone-300">
                      Lvl {lvl} · Goal {target}m · Best {save.bestDistances[sId]}m
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onSelectOrUnlockStage(sId)}
                    data-testid={`map-${sId}`}
                    className={`min-h-[34px] @5xl:min-h-[36px] w-full rounded-xl text-xs font-bold font-mono-num ${
                      selected
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500'
                        : unlocked
                          ? 'bg-stone-800 hover:bg-stone-700 text-stone-100 cursor-pointer'
                          : canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 cursor-pointer'
                            : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                    }`}
                  >
                    {selected
                      ? 'SELECTED'
                      : unlocked
                        ? 'SELECT MAP'
                        : `UNLOCK · ${st.unlockCost.toLocaleString()}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-3 py-1.5 border-t border-stone-800 bg-stone-950/85 flex items-center justify-between gap-2 shrink-0">
          <div className="text-[11px] @5xl:text-xs text-stone-300 font-mono-num truncate">
            Selected: <strong className="text-stone-100">{activeStage.name}</strong> (
            {activeStage.country} · Unified Level {activeLvl})
          </div>
          <button
            type="button"
            onClick={onDriveNow}
            className="min-h-[34px] @5xl:min-h-[40px] px-4 @5xl:px-5 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-base @5xl:text-lg font-extrabold tracking-wide flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>DRIVE NOW</span>
          </button>
        </div>
      </div>
    </div>
  );
};
