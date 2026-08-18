'use client';

import React, { useState } from 'react';
import { useWarehouse } from '@/context/WarehouseContext';
import {
  Activity,
  AlertOctagon,
  FastForward,
  Flame,
  HelpCircle,
  Package,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';

export function Header() {
  const {
    state,
    toggleSimulation,
    setSimulationSpeed,
    tickSimulation,
    resetWarehouse,
    soundEnabled,
    setSoundEnabled,
    injectScarcityDemo,
    injectDamagedDemo,
    injectVipRushDemo,
  } = useWarehouse();

  const [showDemoMenu, setShowDemoMenu] = useState(false);

  const simulation = state?.simulation;
  const isRunning = simulation?.isRunning ?? false;
  const currentSpeed = simulation?.speed ?? 1;

  const latestLog = state?.eventLogs?.[0];

  const formattedSimTime = simulation?.simulatedTime
    ? new Date(simulation.simulatedTime).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      })
    : '10:00:00 AM';

  const formattedDate = simulation?.simulatedTime
    ? new Date(simulation.simulatedTime).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Aug 18, 2026';

  return (
    <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800 text-slate-100">
      {/* Top Main Command Bar */}
      <div className="px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        {/* Left: Brand and Live Status */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/25">
              <Package className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
                FlowDock
              </span>
              <span className="text-[10px] font-mono ml-2 px-1.5 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 uppercase tracking-wider font-semibold">
                Ops Command v2.4
              </span>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-2 pl-4 border-l border-slate-800 text-xs">
            <div
              className={`w-2 h-2 rounded-full ${
                isRunning ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'
              }`}
            />
            <span className="font-medium text-slate-300">
              {isRunning ? 'Simulation Running' : 'Simulation Paused'}
            </span>
          </div>
        </div>

        {/* Center: Simulation Clock Controls */}
        <div className="flex items-center gap-2.5 bg-slate-900/90 border border-slate-800 p-1.5 rounded-xl shadow-inner">
          {/* Simulated Time Readout */}
          <div className="px-3 py-1 bg-slate-950 rounded-lg border border-slate-800/80 flex items-center gap-2 font-mono">
            <span className="text-xs text-slate-400">{formattedDate}</span>
            <span className="text-xs font-bold text-cyan-300">{formattedSimTime}</span>
          </div>

          {/* Play / Pause Toggle */}
          <button
            onClick={toggleSimulation}
            className={`p-1.5 rounded-lg font-medium text-xs transition flex items-center gap-1.5 ${
              isRunning
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-900/30'
            }`}
            title={isRunning ? 'Pause Simulation Clock' : 'Start Simulation Clock'}
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isRunning ? 'Pause' : 'Play'}</span>
          </button>

          {/* Speed Presets */}
          <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-xs font-mono">
            {[1, 2, 5, 10].map((spd) => (
              <button
                key={spd}
                onClick={() => setSimulationSpeed(spd)}
                className={`px-2 py-0.5 rounded transition ${
                  currentSpeed === spd
                    ? 'bg-indigo-600 text-white font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>

          {/* Step +5m / +15m Buttons */}
          <button
            onClick={() => tickSimulation(5)}
            className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs rounded-lg transition flex items-center gap-1"
            title="Advance warehouse clock by 5 simulated minutes"
          >
            <FastForward className="w-3 h-3 text-indigo-400" />
            +5m
          </button>
          <button
            onClick={() => tickSimulation(15)}
            className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs rounded-lg transition hidden md:flex items-center gap-1"
            title="Advance warehouse clock by 15 simulated minutes"
          >
            <FastForward className="w-3 h-3 text-indigo-400" />
            +15m
          </button>

          {/* Reset button */}
          <button
            onClick={resetWarehouse}
            className="p-1.5 text-slate-400 hover:text-rose-300 hover:bg-slate-800 rounded-lg transition"
            title="Reset to fresh seed parameters"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Demo Scenarios Menu & Sound Toggle */}
        <div className="flex items-center gap-2.5">
          {/* Demo Scenarios Quick Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowDemoMenu(!showDemoMenu)}
              className="px-3 py-1.5 text-xs font-bold rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white transition flex items-center gap-1.5 shadow-md shadow-indigo-900/30"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Demo Scenarios</span>
            </button>

            {showDemoMenu && (
              <div className="absolute right-0 mt-2 w-72 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="px-2 py-1 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Live Decision Engine Demos
                </div>

                <button
                  onClick={() => {
                    injectScarcityDemo();
                    setShowDemoMenu(false);
                  }}
                  className="w-full text-left p-2 rounded-lg hover:bg-slate-800 text-xs transition flex items-start gap-2.5 text-slate-200"
                >
                  <div className="p-1.5 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 mt-0.5">
                    <Flame className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="font-bold text-white">1. Scarcity Contention Battle</div>
                    <div className="text-[11px] text-slate-400">
                      3 orders fight for 6x NEMA steppers. Triggers starvation guard & 70% partial rule.
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    injectDamagedDemo();
                    setShowDemoMenu(false);
                  }}
                  className="w-full text-left p-2 rounded-lg hover:bg-slate-800 text-xs transition flex items-start gap-2.5 text-slate-200"
                >
                  <div className="p-1.5 rounded-md bg-rose-500/10 text-rose-400 border border-rose-500/20 mt-0.5">
                    <AlertOctagon className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="font-bold text-white">2. Damaged Item QC Cascade</div>
                    <div className="text-[11px] text-slate-400">
                      Quarantines valve batch in QC & ripples cascading re-allocation across 3 downstream orders.
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    injectVipRushDemo();
                    setShowDemoMenu(false);
                  }}
                  className="w-full text-left p-2 rounded-lg hover:bg-slate-800 text-xs transition flex items-start gap-2.5 text-slate-200"
                >
                  <div className="p-1.5 rounded-md bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 mt-0.5">
                    <Zap className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="font-bold text-white">3. VIP Rush Order (45m SLA)</div>
                    <div className="text-[11px] text-slate-400">
                      Ingests $9,500 rush order to demonstrate dynamic formula scoring & urgency escalation.
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* Sound Toggle */}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`p-2 rounded-xl border transition ${
              soundEnabled
                ? 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-700'
                : 'bg-slate-900/50 border-slate-800 text-slate-500'
            }`}
            title={soundEnabled ? 'Mute Alert Sound Effects' : 'Enable Alert Sound Effects'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-cyan-400" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Decision Engine Live Ticker Banner */}
      {latestLog && (
        <div className="px-6 py-1.5 bg-slate-900/80 border-t border-slate-800/80 flex items-center justify-between text-xs overflow-hidden gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex items-center gap-1 font-bold text-indigo-400 flex-shrink-0">
              <Activity className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
              Latest System Reasoning:
            </span>
            <span className="font-semibold text-slate-200 truncate">{latestLog.title}:</span>
            <span className="text-slate-400 truncate hidden sm:inline">{latestLog.decisionReason}</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 flex-shrink-0">
            {latestLog.simulatedTime} • Actor: {latestLog.actor}
          </div>
        </div>
      )}
    </header>
  );
}
