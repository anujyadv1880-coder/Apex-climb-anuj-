import React from 'react';
import { Fuel, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { StuntCallout } from '../game/types';

export interface HudSnapshot {
  level: number;
  targetDistanceM: number;
  distanceM: number;
  bestDistanceM: number;
  coinsRun: number;
  totalCoins: number;
  fuel: number;
  maxFuel: number;
  rpm: number;
  speedKmh: number;
  secretsFound: number;
  totalSecrets: number;
  gasPressed: boolean;
  brakePressed: boolean;
  regionLabel: string;
}

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  swapPedals?: boolean;
  callout: StuntCallout | null;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onGasChange: (active: boolean) => void;
  onBrakeChange: (active: boolean) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  swapPedals = false,
  callout,
  onToggleMute,
  onPause,
  onRestart,
  onGasChange,
  onBrakeChange,
}) => {
  const fuelPct = Math.max(0, Math.min(100, (hud.fuel / Math.max(1, hud.maxFuel)) * 100));
  const lowFuel = fuelPct <= 24;
  const levelPct = Math.max(
    0,
    Math.min(100, (hud.distanceM / Math.max(1, hud.targetDistanceM)) * 100)
  );
  const rpmDeg = -115 + Math.min(1, Math.max(0, hud.rpm)) * 230;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 @5xl:p-5">
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left Cluster: Fuel Gauge + Level Progress + Coins */}
        <div
          className="pointer-events-auto flex flex-col gap-1 @5xl:gap-2 px-2.5 py-1.5 @5xl:px-3.5 @5xl:py-2.5 rounded-xl border border-stone-700/85 shadow-lg min-w-0 max-w-[58%] @xl:max-w-none @xl:min-w-[232px] @5xl:min-w-[248px]"
          style={{ backgroundColor: 'rgba(18, 17, 15, 0.88)' }}
        >
          {/* Fuel Bar */}
          <div className="flex items-center gap-2 @5xl:gap-2.5">
            <div
              className={`w-6 h-6 @5xl:w-7 @5xl:h-7 rounded-lg flex items-center justify-center shrink-0 ${
                lowFuel ? 'bg-red-600 text-white animate-pulse' : 'bg-red-600/20 text-red-400'
              }`}
            >
              <Fuel className="w-3.5 h-3.5 @5xl:w-4 @5xl:h-4" />
            </div>
            <div className="flex-1 min-w-[100px]">
              <div className="flex items-center justify-between text-[10px] @5xl:text-[11px] font-semibold tracking-wider uppercase mb-0.5 @5xl:mb-1">
                <span className={lowFuel ? 'text-red-400' : 'text-stone-300'}>
                  {lowFuel ? 'LOW FUEL' : 'FUEL'}
                </span>
                <span className="font-mono-num text-stone-200">{Math.round(fuelPct)}%</span>
              </div>
              <div className="h-2 @5xl:h-2.5 w-full rounded-full bg-stone-800 overflow-hidden border border-stone-700">
                <div
                  className={`h-full transition-colors ${
                    lowFuel ? 'bg-red-500' : fuelPct < 45 ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${fuelPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Level Target Progress Bar */}
          <div>
            <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-stone-400 mb-0.5">
              <span className="truncate">LVL {hud.level} · {hud.regionLabel}</span>
              <span className="font-mono-num text-stone-300 shrink-0">
                {hud.distanceM} / {hud.targetDistanceM}m
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-stone-800 overflow-hidden">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${levelPct}%` }}
              />
            </div>
          </div>

          {/* Distance / Coins / Secrets Row */}
          <div className="flex items-baseline justify-between gap-2.5 @5xl:gap-4 pt-1 border-t border-stone-800">
            <div>
              <span className="text-[9px] @5xl:text-[10px] uppercase tracking-wider text-stone-400 block">
                Distance
              </span>
              <span
                className="text-lg @5xl:text-2xl font-extrabold font-mono-num text-stone-50"
                data-testid="hud-distance"
              >
                {hud.distanceM}m
              </span>
            </div>

            <div className="text-right">
              <span className="text-[9px] @5xl:text-[10px] uppercase tracking-wider text-stone-400 block">
                Coins
              </span>
              <span
                className="text-base @5xl:text-xl font-bold font-mono-num text-amber-400"
                data-testid="hud-coins"
              >
                +{hud.coinsRun.toLocaleString()}
              </span>
            </div>

            <div className="text-right">
              <span className="text-[9px] @5xl:text-[10px] uppercase tracking-wider text-stone-400 block">
                Secrets
              </span>
              <span className="text-sm font-bold font-mono-num text-sky-400">
                {hud.secretsFound}/{hud.totalSecrets}
              </span>
            </div>
          </div>
        </div>

        {/* Top-Right Cluster: Compact Analog RPM Tachometer + Utility Buttons */}
        <div className="pointer-events-auto flex flex-col-reverse items-end @xl:flex-row @xl:items-center gap-1.5 @5xl:gap-3 shrink-0">
          {/* Compact Speed Pill */}
          <div
            className="flex @xl:hidden items-baseline gap-1 px-2.5 py-1 rounded-lg border border-stone-700/85 shadow-md"
            style={{ backgroundColor: 'rgba(18, 17, 15, 0.88)' }}
          >
            <span className="text-sm font-extrabold font-mono-num text-stone-100 leading-none">
              {hud.speedKmh}
            </span>
            <span className="text-[9px] font-semibold text-stone-400">KM/H</span>
          </div>

          {/* Analog Tachometer + Speed */}
          <div
            className="hidden @xl:flex items-center gap-2 @5xl:gap-2.5 px-2.5 py-1 @5xl:px-3 @5xl:py-1.5 rounded-xl border border-stone-700/85 shadow-lg"
            style={{ backgroundColor: 'rgba(18, 17, 15, 0.88)' }}
          >
            <svg viewBox="0 0 64 64" className="w-10 h-10 @5xl:w-12 @5xl:h-12 shrink-0" aria-hidden="true">
              <circle cx="32" cy="32" r="28" fill="#18181B" stroke="#44403C" strokeWidth="2.5" />
              <path
                d="M 13 46 A 22 22 0 1 1 51 46"
                fill="none"
                stroke="#44403C"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <path
                d="M 46 17 A 22 22 0 0 1 51 46"
                fill="none"
                stroke="#EF4444"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <g transform={`translate(32 32) rotate(${rpmDeg})`}>
                <line
                  x1="0"
                  y1="4"
                  x2="0"
                  y2="-21"
                  stroke="#F59E0B"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <circle cx="0" cy="0" r="3.5" fill="#F8FAFC" />
              </g>
            </svg>
            <div className="min-w-[54px]">
              <div className="text-xl font-extrabold font-mono-num text-stone-100 leading-none">
                {hud.speedKmh}
              </div>
              <div className="text-[10px] font-semibold tracking-wider text-stone-400 mt-0.5">
                KM/H
              </div>
            </div>
          </div>

          {/* Utility Icon Buttons */}
          <div className="flex items-center gap-1 @5xl:gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute Audio [M]' : 'Mute Audio [M]'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-9 h-9 @5xl:w-11 @5xl:h-11 rounded-xl border border-stone-700/90 text-stone-200 hover:border-amber-400 hover:text-amber-300 flex items-center justify-center shadow-md cursor-pointer"
              style={{ backgroundColor: 'rgba(20, 18, 16, 0.88)' }}
            >
              {muted ? <VolumeX className="w-4 h-4 @5xl:w-5 @5xl:h-5" /> : <Volume2 className="w-4 h-4 @5xl:w-5 @5xl:h-5" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart Run [R]"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-9 h-9 @5xl:w-11 @5xl:h-11 rounded-xl border border-stone-700/90 text-stone-200 hover:border-amber-400 hover:text-amber-300 flex items-center justify-center shadow-md cursor-pointer"
              style={{ backgroundColor: 'rgba(20, 18, 16, 0.88)' }}
            >
              <RotateCcw className="w-4 h-4 @5xl:w-5 @5xl:h-5" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause Game [P]"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-9 h-9 @5xl:w-11 @5xl:h-11 rounded-xl border border-stone-700/90 text-stone-200 hover:border-amber-400 hover:text-amber-300 flex items-center justify-center shadow-md cursor-pointer"
              style={{ backgroundColor: 'rgba(20, 18, 16, 0.88)' }}
            >
              <Pause className="w-4 h-4 @5xl:w-5 @5xl:h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Transient Stunt / Secret Area Callout */}
      {callout && (
        <div className="fixed top-14 @5xl:top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none text-center">
          <div
            className="px-4 py-1.5 @5xl:px-5 @5xl:py-2 rounded-xl border border-amber-400/70 shadow-2xl"
            style={{ backgroundColor: 'rgba(15, 14, 12, 0.9)' }}
          >
            <div
              className="font-display text-xl @5xl:text-3xl font-extrabold tracking-wide leading-none"
              style={{ color: callout.color }}
            >
              {callout.title}
            </div>
            <div className="text-xs font-mono-num font-bold text-stone-200 mt-1">
              {callout.subtitle}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Ergonomic Thumb-Zone Touch Pedals */}
      <div
        className={`flex items-end justify-between gap-4 pb-0.5 @5xl:pb-1 ${
          swapPedals ? 'flex-row-reverse' : ''
        }`}
      >
        <button
          type="button"
          tabIndex={-1}
          aria-label="Brake and Reverse Pedal"
          data-testid="pedal-brake"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            onBrakeChange(true);
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            onBrakeChange(false);
          }}
          onPointerCancel={() => onBrakeChange(false)}
          onLostPointerCapture={() => onBrakeChange(false)}
          className={`pedal-surface pointer-events-auto relative w-24 h-20 @xl:w-28 @xl:h-20 @5xl:w-32 @5xl:h-28 rounded-2xl border-2 flex flex-col items-center justify-center transition-transform duration-75 shadow-2xl cursor-pointer ${
            hud.brakePressed
              ? 'translate-y-1.5 scale-[0.95] border-red-400 text-red-300'
              : 'border-stone-500 text-stone-200 hover:border-stone-400'
          }`}
          style={{
            background: hud.brakePressed
              ? 'linear-gradient(180deg, #451A1A 0%, #271212 100%)'
              : 'linear-gradient(180deg, #3F3F46 0%, #18181B 100%)',
          }}
        >
          <div className="w-14 @5xl:w-16 flex flex-col gap-1 mb-1 opacity-70 pointer-events-none">
            <div className="h-1 rounded-full bg-stone-950 border-b border-stone-500/40" />
            <div className="h-1 rounded-full bg-stone-950 border-b border-stone-500/40" />
            <div className="h-1 rounded-full bg-stone-950 border-b border-stone-500/40" />
          </div>
          <span className="font-display text-base @5xl:text-lg font-extrabold tracking-wider pointer-events-none">
            BRAKE
          </span>
          <span className="text-[10px] font-mono-num text-stone-400 pointer-events-none">
            A / ←
          </span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Gas Throttle Pedal"
          data-testid="pedal-gas"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            onGasChange(true);
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            onGasChange(false);
          }}
          onPointerCancel={() => onGasChange(false)}
          onLostPointerCapture={() => onGasChange(false)}
          className={`pedal-surface pointer-events-auto relative w-24 h-22 @xl:w-28 @xl:h-24 @5xl:w-32 @5xl:h-32 rounded-2xl border-2 flex flex-col items-center justify-center transition-transform duration-75 shadow-2xl cursor-pointer ${
            hud.gasPressed
              ? 'translate-y-1.5 scale-[0.95] border-amber-400 text-amber-300'
              : 'border-stone-500 text-stone-100 hover:border-amber-400/70'
          }`}
          style={{
            background: hud.gasPressed
              ? 'linear-gradient(180deg, #4A3210 0%, #241908 100%)'
              : 'linear-gradient(180deg, #3F3F46 0%, #18181B 100%)',
          }}
        >
          <div className="w-16 flex flex-col gap-1.5 mb-1.5 opacity-75 pointer-events-none">
            <div className="h-1 rounded-full bg-stone-950 border-b border-stone-500/40" />
            <div className="h-1 rounded-full bg-stone-950 border-b border-stone-500/40" />
            <div className="h-1 rounded-full bg-stone-950 border-b border-stone-500/40" />
            <div className="h-1 rounded-full bg-stone-950 border-b border-stone-500/40" />
          </div>
          <span className="font-display text-xl font-extrabold tracking-wider pointer-events-none">
            GAS
          </span>
          <span className="text-[10px] font-mono-num text-stone-400 pointer-events-none">
            D / →
          </span>
        </button>
      </div>
    </div>
  );
};
