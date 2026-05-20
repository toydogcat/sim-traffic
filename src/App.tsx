/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { Simulation } from './Simulation';
import { SimConfig, SimStats } from './types';
import { 
  Car, 
  Activity, 
  Gauge, 
  Zap, 
  RefreshCw, 
  Eye, 
  Compass, 
  ShieldCheck, 
  ShieldAlert, 
  Info, 
  Sparkles,
  Award,
  BookOpen
} from 'lucide-react';

const DEFAULT_CONFIG: SimConfig = {
  vehicleCount: 32,
  trackRadius: 100,
  targetSpeed: 25,       // v0
  safeTimeHeadway: 1.4,  // T
  maxAcceleration: 1.8,  // a_max
  comfortableBraking: 2.0, // b
  minimumGap: 3.0,       // s0
  carLength: 4.5,
  autoPerturbation: false,
};

const PRESETS = {
  aggressive: {
    name: '🔴 Aggressive Commuter',
    description: 'Drivers follow too closely and brake violently, creating heavy, persistent ghost jams.',
    config: {
      vehicleCount: 38,
      targetSpeed: 30,
      safeTimeHeadway: 0.7,
      maxAcceleration: 2.6,
      comfortableBraking: 2.8,
      minimumGap: 1.8,
    }
  },
  standard: {
    name: '🟡 Standard Driving',
    description: 'Average driver reactions. Flow is vulnerable to sudden braking shockwaves.',
    config: {
      vehicleCount: 32,
      targetSpeed: 24,
      safeTimeHeadway: 1.4,
      maxAcceleration: 1.8,
      comfortableBraking: 2.0,
      minimumGap: 3.0,
    }
  },
  autonomous: {
    name: '🟢 Smart AV / Stable Flow',
    description: 'Autonomous agents maintain spacious reactions, absorbing shockwaves and smoothing traffic.',
    config: {
      vehicleCount: 32,
      targetSpeed: 20,
      safeTimeHeadway: 2.2,
      maxAcceleration: 1.2,
      comfortableBraking: 1.5,
      minimumGap: 4.5,
    }
  }
};

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const simRef = useRef<Simulation | null>(null);

  // States
  const [activePreset, setActivePreset] = useState<'aggressive' | 'standard' | 'autonomous'>('standard');
  const [config, setConfig] = useState<SimConfig>(DEFAULT_CONFIG);
  const [stats, setStats] = useState<SimStats>({
    averageSpeed: 0,
    speedStdDev: 0,
    trafficStatus: 'Free Flow',
    maxSpeedReached: 0,
    minSpeedReached: 0,
    jamSeverity: 0
  });

  const [activeTab, setActiveTab] = useState<'simulation' | 'education'>('simulation');
  const [cameraMode, setCameraMode] = useState<'isometric' | 'chase' | 'overhead'>('isometric');

  // Load and mount Simulation on mount
  useEffect(() => {
    if (!containerRef.current) return;

    const sim = new Simulation(containerRef.current, config, (newStats) => {
      setStats(newStats);
    });
    
    simRef.current = sim;

    return () => {
      sim.destroy();
      simRef.current = null;
    };
  }, []);

  // Update parameters on the Three.js instance when React state changes
  const applyConfigUpdate = (newConfig: Partial<SimConfig>) => {
    const updated = { ...config, ...newConfig };
    setConfig(updated);
    if (simRef.current) {
      simRef.current.updateParameters(newConfig);
    }
  };

  const handleSelectPreset = (presetKey: 'aggressive' | 'standard' | 'autonomous') => {
    setActivePreset(presetKey);
    const preset = PRESETS[presetKey];
    applyConfigUpdate(preset.config);
  };

  const triggerPerturbation = () => {
    if (simRef.current) {
      simRef.current.triggerRandomPerturbation();
    }
  };

  const toggleAutoPerturbation = () => {
    const nextVal = !config.autoPerturbation;
    applyConfigUpdate({ autoPerturbation: nextVal });
  };

  const resetPositions = () => {
    if (simRef.current) {
      simRef.current.handleCoreReset();
    }
  };

  const handleCameraChange = (mode: 'isometric' | 'chase' | 'overhead') => {
    setCameraMode(mode);
    if (simRef.current) {
      simRef.current.setCameraViewMode(mode);
    }
  };

  return (
    <div id="app-root" className="min-h-screen bg-[#0a0a0b] text-[#d1d1d1] flex flex-col font-sans selection:bg-[#4cc9f0]/30 selection:text-[#4cc9f0]">
      
      {/* Sleek Top Banner Header */}
      <header id="app-header" className="border-b border-[#1f1f21] bg-[#0a0a0b]/90 backdrop-blur sticky top-0 z-50 px-4 py-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-tr from-[#f72585] to-[#4cc9f0] rounded-sm shadow-inner">
            <Car className="w-4 h-4 text-[#0a0a0b]" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-light text-white tracking-widest uppercase">
              PHANTOM TRAFFIC SIM
            </h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-[0.2em]">
              Microscopic IDM v2.48 Engine
            </p>
          </div>
        </div>

        {/* Tab Selection */}
        <div className="flex bg-[#111] border border-white/5 rounded p-1 text-xs">
          <button
            onClick={() => setActiveTab('simulation')}
            className={`px-3 py-1.5 rounded-sm font-mono uppercase tracking-wider transition flex items-center gap-1.5 ${
              activeTab === 'simulation' 
                ? 'bg-[#2a2a2c] text-[#4cc9f0] font-bold' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-[#4cc9f0]" />
            Simulation
          </button>
          <button
            onClick={() => setActiveTab('education')}
            className={`px-3 py-1.5 rounded-sm font-mono uppercase tracking-wider transition flex items-center gap-1.5 ${
              activeTab === 'education' 
                ? 'bg-[#2a2a2c] text-white font-bold' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            The Math
          </button>
        </div>
      </header>

      {/* Main Dual Column Layout */}
      {activeTab === 'simulation' ? (
        <div id="layout-grid" className="flex-1 grid grid-cols-1 xl:grid-cols-12 overflow-hidden bg-[#0a0a0b]">
          
          {/* Left Panel: Real-time Dashboards, Controls, Metrics */}
          <aside className="xl:col-span-4 border-r border-[#1f1f21] bg-[#111113]/80 p-4 sm:p-5 flex flex-col gap-6 overflow-y-auto max-h-[calc(100vh-65px)]">
            
            {/* Live Traffic Flow Status Indicator */}
            <div className="bg-[#18181a]/90 rounded border border-[#2c2c2e]/80 p-4">
              <span className="text-[9px] font-mono tracking-[0.15em] text-slate-500 uppercase">Traffic Flow State</span>
              <div className="mt-2.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="relative flex h-2 w-2">
                    <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                      stats.trafficStatus === 'Free Flow' ? 'bg-[#4cc9f0]' :
                      stats.trafficStatus === 'Slowing' ? 'bg-yellow-400' :
                      stats.trafficStatus === 'Stop-And-Go' ? 'bg-[#f72585]' : 'bg-[#e01b24]'
                    }`}></span>
                    <span className={`relative inline-flex rounded-full h-2 w-2 ${
                      stats.trafficStatus === 'Free Flow' ? 'bg-[#4cc9f0]' :
                      stats.trafficStatus === 'Slowing' ? 'bg-yellow-400' :
                      stats.trafficStatus === 'Stop-And-Go' ? 'bg-[#f72585]' : 'bg-[#e01b24]'
                    }`}></span>
                  </span>
                  <div>
                    <span className="text-base font-light tracking-wide text-white uppercase">
                      {stats.trafficStatus === 'Free Flow' && 'Free Flowing'}
                      {stats.trafficStatus === 'Slowing' && 'Slowing Density'}
                      {stats.trafficStatus === 'Stop-And-Go' && 'Stop-and-Go Waves'}
                      {stats.trafficStatus === 'Congested' && 'Gridlock Congestion'}
                    </span>
                    <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">
                      {stats.trafficStatus === 'Free Flow' && 'Cars are travelling smoothly at target speed.'}
                      {stats.trafficStatus === 'Slowing' && 'Mild densification is creating friction.'}
                      {stats.trafficStatus === 'Stop-And-Go' && 'Emergent shockwaves are propagating backwards.'}
                      {stats.trafficStatus === 'Congested' && 'Extreme density has fully choked vehicle flow.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Core Bento Grid Real-Time Metrics */}
            <div className="grid grid-cols-2 gap-3.5">
              
              {/* Avg Speed */}
              <div className="bg-[#141416] border border-[#242426] rounded p-4 flex flex-col justify-between">
                <div className="flex justify-between items-start text-slate-500">
                  <span className="text-[9px] font-mono uppercase tracking-wider">Mean Velocity</span>
                  <Gauge className="w-3.5 h-3.5 text-[#4cc9f0]" />
                </div>
                <div className="mt-3">
                  <span className="text-2xl font-mono tracking-tight text-[#4cc9f0] font-bold">{stats.averageSpeed}</span>
                  <span className="text-[10px] text-slate-500 font-mono uppercase ml-1.5">m/s</span>
                  {/* Progress equivalent bar helper */}
                  <div className="w-full bg-[#1e1e21] h-[3px] rounded-full mt-2.5 overflow-hidden">
                    <div 
                      className="bg-[#4cc9f0] h-full transition-all duration-300" 
                      style={{ width: `${Math.min(100, (stats.averageSpeed / config.targetSpeed) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Jam Severity index */}
              <div className="bg-[#141416] border border-[#242426] rounded p-4 flex flex-col justify-between">
                <div className="flex justify-between items-start text-slate-500">
                  <span className="text-[9px] font-mono uppercase tracking-wider">Stopped Density</span>
                  <ShieldAlert className="w-3.5 h-3.5 text-[#f72585] animate-pulse" />
                </div>
                <div className="mt-3">
                  <span className="text-2xl font-mono tracking-tight text-white font-bold">{stats.jamSeverity}</span>
                  <span className="text-[10px] text-slate-500 font-mono uppercase ml-1.5">%</span>
                  <div className="w-full bg-[#1e1e21] h-[3px] rounded-full mt-2.5 overflow-hidden">
                    <div 
                      className="bg-[#f72585] h-full transition-all duration-300" 
                      style={{ width: `${stats.jamSeverity}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Speed Variance / Wave intensity */}
              <div className="bg-[#141416] border border-[#242426] rounded p-4 flex flex-col justify-between col-span-2">
                <div className="flex justify-between items-center text-slate-500">
                  <span className="text-[9px] font-mono uppercase tracking-wider">Wave Amplitude / Dev</span>
                  <span className="text-[9px] bg-white/5 text-[#4cc9f0] font-mono border border-white/5 px-2 py-0.5 rounded-sm">
                    {stats.speedStdDev > 4 && 'PROPAGATING_SHOCKWAVE'}
                    {stats.speedStdDev <= 4 && stats.speedStdDev > 1 && 'FLOW_RIPPLE'}
                    {stats.speedStdDev <= 1 && 'STABLE_FLOW'}
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-mono tracking-tight text-white font-bold">{stats.speedStdDev}</span>
                  <span className="text-[10px] text-slate-500 font-mono uppercase">m/s deviation</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-2.5 leading-relaxed">
                  Higher deviation values indicate distinct localized gridlocked waves running backwards.
                </p>
              </div>
            </div>

            {/* Quick Presets Panel */}
            <div className="flex flex-col gap-2.5">
              <span className="text-[9px] font-mono tracking-[0.2em] text-slate-500 uppercase">Behavior Presets</span>
              <div className="grid grid-cols-1 gap-2.5">
                {(Object.keys(PRESETS) as Array<keyof typeof PRESETS>).map((key) => {
                  const preset = PRESETS[key];
                  const isActive = activePreset === key;
                  return (
                    <button
                      key={key}
                      onClick={() => handleSelectPreset(key)}
                      className={`text-left p-3.5 rounded border transition flex flex-col gap-1 ${
                        isActive 
                          ? 'bg-[#1e1e24] border-[#4cc9f0]/60 shadow-lg shadow-[#4cc9f0]/5' 
                          : 'bg-[#121214] border-[#222] hover:bg-[#1a1a1c] hover:border-[#333]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`font-mono text-xs uppercase ${isActive ? 'text-[#4cc9f0]' : 'text-white'}`}>
                          {preset.name}
                        </span>
                        {isActive && <Sparkles className="w-3 h-3 text-[#4cc9f0] animate-spin" />}
                      </div>
                      <p className="text-[10.5px] text-slate-400 font-sans leading-relaxed mt-1">{preset.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactions Action triggers */}
            <div className="flex flex-col gap-2.5">
              <span className="text-[9px] font-mono tracking-[0.2em] text-slate-500 uppercase">Interventions</span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={toggleAutoPerturbation}
                  className={`border font-mono uppercase text-[11px] font-bold py-3 px-2 rounded tracking-wider shadow-md transition active:scale-95 cursor-pointer text-center flex flex-col items-center justify-center gap-1 ${
                    config.autoPerturbation 
                      ? 'bg-[#f72585]/20 border-[#f72585] text-[#f72585] shadow-[#f72585]/10 font-bold' 
                      : 'bg-[#f72585]/10 border-[#f72585]/35 text-[#f72585] hover:bg-[#f72585]/20'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <Zap className={`w-3.5 h-3.5 ${config.autoPerturbation ? 'fill-[#f72585]' : ''}`} />
                  </div>
                  <span>Auto Jam: {config.autoPerturbation ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  onClick={resetPositions}
                  className="bg-[#4cc9f0]/10 border border-[#4cc9f0]/55 hover:bg-[#4cc9f0]/20 text-[#4cc9f0] font-mono uppercase text-[11px] font-bold py-3 px-2 rounded tracking-wider shadow-md transition active:scale-95 cursor-pointer text-center flex flex-col items-center justify-center gap-1"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5" />
                  </div>
                  <span>Reset Track</span>
                </button>
              </div>
              <div className="flex justify-between items-center px-1 mt-0.5 text-[10px] text-slate-500 font-mono">
                <span>Auto-triggers decelerations.</span>
                {!config.autoPerturbation && (
                  <button 
                    onClick={triggerPerturbation} 
                    className="text-slate-400 hover:text-[#f72585] underline cursor-pointer transition"
                  >
                    Trigger Single Brake
                  </button>
                )}
              </div>
            </div>

            {/* Custom Interactive Sliders Detail fine tuners */}
            <div className="bg-[#121214] border border-[#222] rounded p-4 flex flex-col gap-4">
              <div className="flex justify-between items-center border-b border-[#222] pb-2">
                <span className="text-[9px] font-mono tracking-[0.2em] text-slate-500 uppercase">Micro parameters</span>
                <span className="text-[9px] bg-white/5 text-slate-400 border border-white/5 px-2 py-0.5 rounded font-mono">IDM Core</span>
              </div>

              {/* Number of cars slider */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>VEHICLE_COUNT:</span>
                  <span className="text-[#4cc9f0] font-bold font-mono">{config.vehicleCount}</span>
                </div>
                <div className="relative flex items-center">
                  <input 
                    type="range" 
                    min={10} 
                    max={100} 
                    step={1}
                    value={config.vehicleCount}
                    onChange={(e) => applyConfigUpdate({ vehicleCount: parseInt(e.target.value) })}
                    className="h-1 w-full bg-black/60 rounded appearance-none cursor-pointer accent-[#4cc9f0]"
                  />
                </div>
              </div>

              {/* Safe Time Headway Slider */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>TIME_HEADWAY (T):</span>
                  <span className="text-[#4cc9f0] font-bold font-mono">{config.safeTimeHeadway}s</span>
                </div>
                <div className="relative flex items-center">
                  <input 
                    type="range" 
                    min={0.4} 
                    max={3.5} 
                    step={0.1}
                    value={config.safeTimeHeadway}
                    onChange={(e) => applyConfigUpdate({ safeTimeHeadway: parseFloat(e.target.value) })}
                    className="h-1 w-full bg-black/60 rounded appearance-none cursor-pointer accent-[#4cc9f0]"
                  />
                </div>
                <span className="text-[9px] text-slate-500 font-mono">Safe distance buffer coefficient. Under 1.1s is unstable.</span>
              </div>

              {/* Stopping gap Slider */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>STANDSTILL_GAP (s0):</span>
                  <span className="text-[#4cc9f0] font-bold font-mono">{config.minimumGap}m</span>
                </div>
                <div className="relative flex items-center">
                  <input 
                    type="range" 
                    min={1.0} 
                    max={8.0} 
                    step={0.2}
                    value={config.minimumGap}
                    onChange={(e) => applyConfigUpdate({ minimumGap: parseFloat(e.target.value) })}
                    className="h-1 w-full bg-black/60 rounded appearance-none cursor-pointer accent-[#4cc9f0]"
                  />
                </div>
              </div>

              {/* Target Speed Slider */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[11px] font-mono text-[#cccccd]">
                  <span>DESIRED_VELOCITY (v0):</span>
                  <span className="text-[#4cc9f0] font-bold font-mono">{config.targetSpeed} m/s</span>
                </div>
                <div className="relative flex items-center">
                  <input 
                    type="range" 
                    min={8} 
                    max={42} 
                    step={1}
                    value={config.targetSpeed}
                    onChange={(e) => applyConfigUpdate({ targetSpeed: parseInt(e.target.value) })}
                    className="h-1 w-full bg-black/60 rounded appearance-none cursor-pointer accent-[#4cc9f0]"
                  />
                </div>
              </div>
            </div>

          </aside>

          {/* Right Column: 3D Render Canvas */}
          <main className="xl:col-span-8 relative flex flex-col h-[65vh] xl:h-[calc(100vh-65px)] overflow-hidden">
            
            {/* Real-time Overlay with Actions */}
            <div className="absolute top-4 left-4 z-40 bg-[#121214]/90 border border-[#222] backdrop-blur rounded p-3.5 flex flex-col gap-3.5 max-w-[calc(100%-32px)] sm:max-w-xs shadow-2xl">
              
              {/* Camera selection widgets */}
              <div className="flex flex-col gap-2">
                <span className="text-[9px] uppercase tracking-[0.18em] text-slate-500 font-mono flex items-center gap-1.5">
                  <Eye className="w-3 h-3 text-[#4cc9f0]" />
                  Camera perspective
                </span>
                <div className="grid grid-cols-3 gap-1 bg-black/60 rounded p-1">
                  {(['isometric', 'chase', 'overhead'] as const).map((mode) => (
                    <button
                      key={mode}
                      onClick={() => handleCameraChange(mode)}
                      className={`text-[9px] py-1 px-1.5 rounded transition font-bold font-mono uppercase tracking-wider ${
                        cameraMode === mode 
                          ? 'bg-[#2a2a2c] text-[#4cc9f0]' 
                          : 'text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      {mode === 'isometric' && 'Overview'}
                      {mode === 'chase' && 'Chase'}
                      {mode === 'overhead' && 'Drone'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Chase helper overlay */}
              {cameraMode === 'chase' && (
                <div className="border-t border-[#222] pt-2 text-[9.5px] font-mono text-slate-400">
                  <p>🎥 Cinematic target lock active. Following the lead vehicle with fluid frame interpolation.</p>
                </div>
              )}
            </div>

            {/* instructions guidelines helper */}
            <div className="absolute bottom-4 left-4 z-40 bg-[#121214]/90 border border-[#222] backdrop-blur rounded p-4.5 max-w-[calc(100%-32px)] sm:max-w-md text-[10.5px] text-slate-400 font-sans shadow-2xl leading-relaxed">
              <span className="text-[#4cc9f0] font-bold font-mono tracking-wider flex items-center gap-1.5 mb-2 text-xs uppercase">
                <Info className="w-3.5 h-3.5 text-[#4cc9f0]" />
                Observational Roadmap
              </span>
              <ul className="space-y-1.5 list-disc pl-3 text-slate-400 text-[10.5px]">
                <li><strong className="text-white">Rotate & Orbit</strong>: Drag primary mouse canvas click, scroll to zoom.</li>
                <li><strong className="text-white">Spectral Status Codification</strong>: <span className="text-[#10b981]">Green</span> represents smooth flow cruise, <span className="text-yellow-400">Yellow/Orange</span> slowdown congestion, <span className="text-[#f72585]">Magenta/Red</span> stops.</li>
                <li><strong className="text-white">Retrograde Wave Direction</strong>: Observe that traffic blockages cascade backwards counter to car direction.</li>
              </ul>
            </div>

            {/* The 3D Canvas Hook */}
            <div ref={containerRef} className="w-full flex-1 relative bg-[#0a0a0b]" style={{ background: 'radial-gradient(circle at 50% 50%, #1a1a1c 0%, #0a0a0b 100%)' }}>
              {/* Loader placeholder while Three finishes initializing */}
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/15 pointer-events-none z-10">
                <span className="text-xs font-mono text-slate-500 animate-pulse">Initializing 3D Micro-Physics and Instanced Graphics mesh...</span>
              </div>
            </div>

          </main>
        </div>
      ) : (
        /* Educational Interactive Mathematics Panel */
        <article className="max-w-4xl mx-auto p-4 sm:p-8 flex flex-col gap-6 overflow-y-auto w-full leading-relaxed bg-[#0a0a0b]">
          
          <div className="text-center py-6 border-b border-[#222]">
            <h2 className="text-xl sm:text-2xl font-light tracking-widest text-white uppercase flex items-center justify-center gap-2">
              <Award className="w-5 h-5 text-[#4cc9f0]" />
              The Intelligent Driver Model (IDM) & Phantom Shockwaves
            </h2>
            <p className="text-xs text-slate-500 uppercase tracking-wider mt-1.5 max-w-xl mx-auto">
              How slight individual reactions aggregate into emergent macroscopic feedback waves.
            </p>
          </div>

          <section className="bg-[#121214] border border-[#222] rounded p-5 flex flex-col gap-3">
            <h3 className="text-sm font-bold text-[#4cc9f0] uppercase tracking-wider font-mono flex items-center gap-2">
              <span>●</span> The Microscopic Accel Equation
            </h3>
            <p className="text-xs sm:text-sm text-slate-400">
              In macroscopic simulation, each vehicle makes autonomous local decisions. 
              The most robust, realistic micro-equation for acceleration $a$ is the <strong className="text-slate-200">Intelligent Driver Model (IDM)</strong>:
            </p>
            <div className="p-4 bg-black/65 rounded flex justify-center text-center font-mono my-2 text-sm sm:text-base border border-[#222] text-[#4cc9f0]">
              {"$$a = a_{max} \\left[ 1 - \\left(\\frac{v}{v_0}\\right)^4 - \\left(\\frac{s^*(v, \\Delta v)}{s}\\right)^2 \\right]$$"}
            </div>
            <p className="text-xs sm:text-sm text-slate-400">
              Where the desired safety gap distance $s^*$ is calculated dynamically based on current speeds:
            </p>
            <div className="p-4 bg-black/65 rounded flex justify-center text-center font-mono my-2 text-sm sm:text-base border border-[#222] text-[#4cc9f0]">
              {"$$s^* = s_0 + v T + \\frac{v \\Delta v}{2\\sqrt{a_{max}b}}$$"}
            </div>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#121214] border border-[#222] rounded p-5 flex flex-col gap-2">
              <h4 className="text-xs font-bold text-white uppercase font-mono tracking-wider border-b border-[#222] pb-1.5 mb-1 text-[#4cc9f0]">Variable Legend</h4>
              <ul className="text-[11px] flex flex-col gap-2.5 text-slate-400 font-mono">
                <li><strong className="text-slate-200">v</strong>: Current velocity of the car (meters/second).</li>
                <li><strong className="text-slate-200">v0</strong>: Intended target speed when the road is fully empty.</li>
                <li><strong className="text-slate-200">s</strong>: Actual spatial gap length between target car bumpers.</li>
                <li><strong className="text-slate-200">Δv</strong>: Approaching speed difference {"(v_current - v_front)"}.</li>
                <li><strong className="text-slate-200">T</strong>: Safe Headway reaction gap (seconds).</li>
                <li><strong className="text-slate-200">s0</strong>: Absolute standstill min gap distance when fully stopped.</li>
              </ul>
            </div>

            <div className="bg-[#121214] border border-[#222] rounded p-5 flex flex-col gap-2">
              <h4 className="text-xs font-bold text-white uppercase font-mono tracking-wider border-b border-[#222] pb-1.5 mb-1 text-[#4cc9f0]">Why do Jams form?</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                If the safe headway reaction time <strong className="text-[#4cc9f0]">T</strong> is small, drivers follow closely. 
                When a lead car slows slightly, the follower must immediately decelerate heavily to avoid breaching $s^*$. 
                Because of delay dynamics, the follower slows down <strong className="text-[#f72585]">more than the lead car did</strong>.
              </p>
              <p className="text-xs text-slate-400 leading-relaxed mt-2.5">
                This amplification cascades backwards through the chain of vehicles, creating a fully stopped wave
                otherwise known as a <strong className="text-slate-250">"Phantom Traffic Jam"</strong> that remains alive for hours.
              </p>
            </div>
          </section>

          <section className="bg-[#121214]/60 border border-[#222] rounded p-5 flex flex-col gap-3">
            <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider font-mono">Stabilization (String Stability)</h3>
            <p className="text-xs sm:text-sm text-slate-400">
              Through the simulation controls, look at what happens when selecting the <strong className="text-[#4cc9f0]">"Smart AV Preset"</strong>:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 my-2 text-[10.5px]">
              <div className="p-3 bg-black/50 rounded border border-[#222] text-slate-400 leading-relaxed">
                <strong className="text-[#4cc9f0] block mb-1 uppercase tracking-wider font-mono">Spacious Headway</strong>
                Increasing safe reaction T to 2.2s guarantees plenty of room is kept. Slight deceleration from ahead is absorbed gracefully without requiring panic brakes.
              </div>
              <div className="p-3 bg-black/50 rounded border border-[#222] text-slate-400 leading-relaxed">
                <strong className="text-[#4cc9f0] block mb-1 uppercase tracking-wider font-mono">Mild Comfort Braking</strong>
                Gentle, balanced comfortably-metered decel profile stabilizes dynamic ripples before they expand.
              </div>
              <div className="p-3 bg-black/50 rounded border border-[#222] text-slate-450 leading-relaxed">
                <strong className="text-[#4cc9f0] block mb-1 uppercase tracking-wider font-mono">Wave Absorption</strong>
                This mathematically shifts traffic flow to the unstable-damped regime, meaning initial speed gaps are smoothed and vanish entirely!
              </div>
            </div>
            <div className="mt-2 text-center">
              <button 
                onClick={() => {
                  setActiveTab('simulation');
                  handleSelectPreset('autonomous');
                }} 
                className="bg-[#4cc9f0]/10 border border-[#4cc9f0]/50 hover:bg-[#4cc9f0]/20 text-[#4cc9f0] font-mono uppercase tracking-wider text-xs py-2 px-4 rounded transition cursor-pointer"
              >
                🚀 Apply Smooth Flow Preset to test live
              </button>
            </div>
          </section>

        </article>
      )}

      {/* Humble Elegant footer */}
      <footer id="app-footer" className="mt-auto border-t border-[#1f1f21] bg-slate-950/40 text-center py-4 text-[11px] text-slate-500 font-mono">
        <div>3D Phantom Traffic Jam micro-simulator using standard WebGL Three.js & Intelligent Driver Model dynamics.</div>
        <div>All calculations are evaluated frame-synchronous along circular wrapping track.</div>
      </footer>

    </div>
  );
}
