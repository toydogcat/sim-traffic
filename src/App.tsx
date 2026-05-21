/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { KaTeXBlock } from './KaTeXBlock';
import { translations } from './i18n';
import type { Lang } from './i18n';
import { Simulation } from './Simulation';
import type { SimConfig, SimStats } from './types';
import { 
  Car, 
  Activity, 
  Gauge, 
  Zap, 
  RefreshCw, 
  Eye, 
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

const PRESET_CONFIGS = {
  aggressive: {
    vehicleCount: 38, targetSpeed: 30, safeTimeHeadway: 0.7,
    maxAcceleration: 2.6, comfortableBraking: 2.8, minimumGap: 1.8,
  },
  standard: {
    vehicleCount: 32, targetSpeed: 24, safeTimeHeadway: 1.4,
    maxAcceleration: 1.8, comfortableBraking: 2.0, minimumGap: 3.0,
  },
  autonomous: {
    vehicleCount: 32, targetSpeed: 20, safeTimeHeadway: 2.2,
    maxAcceleration: 1.2, comfortableBraking: 1.5, minimumGap: 4.5,
  }
};

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const simRef = useRef<Simulation | null>(null);

  // States
  const [lang, setLang] = useState<Lang>('en');
  const t = translations[lang];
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
  const [showControls, setShowControls] = useState(false);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    applyConfigUpdate(PRESET_CONFIGS[presetKey]);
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
              {t.appTitle}
            </h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-[0.2em]">
              {t.appSubtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Language Toggle */}
          <button
            onClick={() => setLang(lang === 'en' ? 'zh' : 'en')}
            className="px-3 py-1.5 rounded border border-[#4cc9f0]/40 text-[#4cc9f0] font-mono text-xs uppercase tracking-wider hover:bg-[#4cc9f0]/10 transition"
          >
            {t.langToggle}
          </button>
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
            {t.tabSimulation}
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
            {t.tabMath}
          </button>
          </div>
        </div>
      </header>

      {/* Main Dual Column Layout */}
      {activeTab === 'simulation' ? (
        <div id="layout-grid" className="flex-1 flex flex-col xl:grid xl:grid-cols-12 overflow-hidden bg-[#0a0a0b] relative">
          
          {/* Mobile Toggle Button for Controls */}
          <button 
            onClick={() => setShowControls(!showControls)}
            className="xl:hidden fixed bottom-6 right-6 z-[60] p-4 bg-[#4cc9f0] text-[#0a0a0b] rounded-full shadow-2xl flex items-center justify-center transition active:scale-90"
          >
            {showControls ? <Activity className="w-6 h-6" /> : <Gauge className="w-6 h-6" />}
          </button>

          {/* Left Panel: Real-time Dashboards, Controls, Metrics */}
          <aside className={`
            xl:col-span-4 border-r border-[#1f1f21] bg-[#111113]/95 xl:bg-[#111113]/80 p-4 sm:p-5 flex flex-col gap-6 overflow-y-auto 
            fixed inset-0 z-50 transition-transform duration-300 xl:relative xl:translate-x-0 xl:z-auto xl:max-h-[calc(100vh-65px)]
            ${showControls ? 'translate-x-0' : '-translate-x-full xl:translate-x-0'}
          `}>
            {/* Mobile Header for Panel */}
            <div className="flex xl:hidden items-center justify-between border-b border-[#222] pb-4 mb-2">
              <span className="text-white font-mono uppercase tracking-widest text-sm">{t.tabSimulation}</span>
              <button onClick={() => setShowControls(false)} className="p-2 text-slate-400">
                <RefreshCw className="w-5 h-5 rotate-45" />
              </button>
            </div>
            
            {/* Live Traffic Flow Status Indicator */}
            <div className="bg-[#18181a]/90 rounded border border-[#2c2c2e]/80 p-4">
              <span className="text-[9px] font-mono tracking-[0.15em] text-slate-500 uppercase">{t.flowState}</span>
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
                      {stats.trafficStatus === 'Free Flow' && t.freeFlowing}
                      {stats.trafficStatus === 'Slowing' && t.slowingDensity}
                      {stats.trafficStatus === 'Stop-And-Go' && t.stopAndGo}
                      {stats.trafficStatus === 'Congested' && t.gridlock}
                    </span>
                    <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">
                      {stats.trafficStatus === 'Free Flow' && t.freeFlowDesc}
                      {stats.trafficStatus === 'Slowing' && t.slowingDesc}
                      {stats.trafficStatus === 'Stop-And-Go' && t.stopAndGoDesc}
                      {stats.trafficStatus === 'Congested' && t.congestionDesc}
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
                  <span className="text-[9px] font-mono uppercase tracking-wider">{t.meanVelocity}</span>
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
                  <span className="text-[9px] font-mono uppercase tracking-wider">{t.stoppedDensity}</span>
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
                  <span className="text-[9px] font-mono uppercase tracking-wider">{t.waveAmplitude}</span>
                  <span className="text-[9px] bg-white/5 text-[#4cc9f0] font-mono border border-white/5 px-2 py-0.5 rounded-sm">
                    {stats.speedStdDev > 4 && t.propagating}
                    {stats.speedStdDev <= 4 && stats.speedStdDev > 1 && t.ripple}
                    {stats.speedStdDev <= 1 && t.stable}
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-mono tracking-tight text-white font-bold">{stats.speedStdDev}</span>
                  <span className="text-[10px] text-slate-500 font-mono uppercase">{t.deviation}</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-2.5 leading-relaxed">
                  {t.deviationDesc}
                </p>
              </div>
            </div>

            {/* Quick Presets Panel */}
            <div className="flex flex-col gap-2.5">
              <span className="text-[9px] font-mono tracking-[0.2em] text-slate-500 uppercase">{t.behaviorPresets}</span>
              <div className="grid grid-cols-1 gap-2.5">
                {(['aggressive', 'standard', 'autonomous'] as const).map((key) => {
                  const names = { aggressive: t.presetAggressive, standard: t.presetStandard, autonomous: t.presetAutonomous };
                  const descs = { aggressive: t.presetAggressiveDesc, standard: t.presetStandardDesc, autonomous: t.presetAutonomousDesc };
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
                          {names[key]}
                        </span>
                        {isActive && <Sparkles className="w-3 h-3 text-[#4cc9f0] animate-spin" />}
                      </div>
                      <p className="text-[10.5px] text-slate-400 font-sans leading-relaxed mt-1">{descs[key]}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactions Action triggers */}
            <div className="flex flex-col gap-2.5">
              <span className="text-[9px] font-mono tracking-[0.2em] text-slate-500 uppercase">{t.interventions}</span>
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
                  <span>{t.autoJam}: {config.autoPerturbation ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  onClick={resetPositions}
                  className="bg-[#4cc9f0]/10 border border-[#4cc9f0]/55 hover:bg-[#4cc9f0]/20 text-[#4cc9f0] font-mono uppercase text-[11px] font-bold py-3 px-2 rounded tracking-wider shadow-md transition active:scale-95 cursor-pointer text-center flex flex-col items-center justify-center gap-1"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5" />
                  </div>
                  <span>{t.resetTrack}</span>
                </button>
              </div>
              <div className="flex justify-between items-center px-1 mt-0.5 text-[10px] text-slate-500 font-mono">
                <span>{t.autoTriggers}</span>
                {!config.autoPerturbation && (
                  <button 
                    onClick={triggerPerturbation} 
                    className="text-slate-400 hover:text-[#f72585] underline cursor-pointer transition"
                  >
                    {t.triggerSingle}
                  </button>
                )}
              </div>
            </div>

            {/* Custom Interactive Sliders Detail fine tuners */}
            <div className="bg-[#121214] border border-[#222] rounded p-4 flex flex-col gap-4">
              <div className="flex justify-between items-center border-b border-[#222] pb-2">
                <span className="text-[9px] font-mono tracking-[0.2em] text-slate-500 uppercase">{t.microParams}</span>
                <span className="text-[9px] bg-white/5 text-slate-400 border border-white/5 px-2 py-0.5 rounded font-mono">IDM Core</span>
              </div>

              {/* Number of cars slider */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>{t.vehicleCount}</span>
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
                  <span>{t.timeHeadway}</span>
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
                <span className="text-[9px] text-slate-500 font-mono">{t.headwayHint}</span>
              </div>

              {/* Stopping gap Slider */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>{t.standstillGap}</span>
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
                  <span>{t.desiredVelocity}</span>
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
          <main className="xl:col-span-8 relative flex flex-col flex-1 h-full overflow-hidden">
            
            {/* Real-time Overlay with Actions */}
            <div className="absolute top-4 left-4 z-40 bg-[#121214]/90 border border-[#222] backdrop-blur rounded p-2.5 sm:p-3.5 flex flex-col gap-2.5 sm:gap-3.5 max-w-[calc(100%-32px)] sm:max-w-xs shadow-2xl">
              
              {/* Camera selection widgets */}
              <div className="flex flex-col gap-2">
                <span className="text-[9px] uppercase tracking-[0.18em] text-slate-500 font-mono flex items-center gap-1.5">
                  <Eye className="w-3 h-3 text-[#4cc9f0]" />
                  {t.cameraPerspective}
                </span>
                <div className="grid grid-cols-3 gap-1 bg-black/60 rounded p-1">
                  {(['isometric', 'chase', 'overhead'] as const).map((mode) => (
                    <button
                      key={mode}
                      onClick={() => {
                        handleCameraChange(mode);
                        // On mobile, maybe we want to close controls if they switch camera? 
                        // But these aren't the controls, these are overlays.
                      }}
                      className={`text-[9px] py-1.5 px-1 rounded transition font-bold font-mono uppercase tracking-wider ${
                        cameraMode === mode 
                          ? 'bg-[#2a2a2c] text-[#4cc9f0]' 
                          : 'text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      {mode === 'isometric' && t.overview}
                      {mode === 'chase' && t.chase}
                      {mode === 'overhead' && t.drone}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Chase helper overlay */}
              {cameraMode === 'chase' && (
                <div className="border-t border-[#222] pt-2 text-[9.5px] font-mono text-slate-400 hidden sm:block">
                  <p>{t.chaseHint}</p>
                </div>
              )}
            </div>

            {/* instructions guidelines helper */}
            <div className="absolute bottom-4 left-4 z-40 bg-[#121214]/90 border border-[#222] backdrop-blur rounded p-3 sm:p-4.5 max-w-[calc(100%-80px)] sm:max-w-md text-[9px] sm:text-[10.5px] text-slate-400 font-sans shadow-2xl leading-relaxed">
              <span className="text-[#4cc9f0] font-bold font-mono tracking-wider flex items-center gap-1.5 mb-1 sm:mb-2 text-[10px] sm:text-xs uppercase">
                <Info className="w-3.5 h-3.5 text-[#4cc9f0]" />
                {t.observationalRoadmap}
              </span>
              <ul className="space-y-1 list-disc pl-3 text-slate-400">
                <li><strong className="text-white">{t.rotateTip}</strong></li>
                <li className="hidden sm:list-item"><strong className="text-white">{t.spectralTip}</strong>: <span className="text-[#10b981]">{t.colorGreen}</span>{t.spectralTipDesc}</li>
                <li><strong className="text-white">{t.retrograde}</strong></li>
              </ul>
            </div>

            {/* The 3D Canvas Hook */}
            <div ref={containerRef} className="w-full h-full relative bg-[#0a0a0b]" style={{ background: 'radial-gradient(circle at 50% 50%, #1a1a1c 0%, #0a0a0b 100%)' }}>
              {/* Loader placeholder while Three finishes initializing */}
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/15 pointer-events-none z-10">
                <span className="text-[10px] font-mono text-slate-500 animate-pulse text-center px-6">{t.loading}</span>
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
              {t.eduTitle}
            </h2>
            <p className="text-xs text-slate-500 uppercase tracking-wider mt-1.5 max-w-xl mx-auto">
              {t.eduSubtitle}
            </p>
          </div>

          <section className="bg-[#121214] border border-[#222] rounded p-5 flex flex-col gap-3">
            <h3 className="text-sm font-bold text-[#4cc9f0] uppercase tracking-wider font-mono flex items-center gap-2">
              <span>●</span> {t.equationTitle}
            </h3>
            <p className="text-xs sm:text-sm text-slate-400">
              {t.equationIntro}<strong className="text-slate-200">{t.equationIDM}</strong>{t.equationEnd}
            </p>
            <div className="p-4 bg-black/65 rounded flex justify-center my-2 border border-[#222] text-[#4cc9f0] overflow-x-auto">
              <KaTeXBlock
                math="a = a_{\max} \left[ 1 - \left(\frac{v}{v_0}\right)^4 - \left(\frac{s^*(v,\,\Delta v)}{s}\right)^2 \right]"
                className="katex-display-override"
              />
            </div>
            <p className="text-xs sm:text-sm text-slate-400">
              {t.sStarDesc}
            </p>
            <div className="p-4 bg-black/65 rounded flex justify-center my-2 border border-[#222] text-[#4cc9f0] overflow-x-auto">
              <KaTeXBlock
                math="s^* = s_0 + v\,T + \frac{v\,\Delta v}{2\sqrt{a_{\max}\,b}}"
                className="katex-display-override"
              />
            </div>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#121214] border border-[#222] rounded p-5 flex flex-col gap-2">
              <h4 className="text-xs font-bold text-white uppercase font-mono tracking-wider border-b border-[#222] pb-1.5 mb-1 text-[#4cc9f0]">{t.variableLegend}</h4>
              <ul className="text-[11px] flex flex-col gap-2.5 text-slate-400 font-mono">
                <li><strong className="text-slate-200">v</strong>: {t.varV}</li>
                <li><strong className="text-slate-200">v0</strong>: {t.varV0}</li>
                <li><strong className="text-slate-200">s</strong>: {t.varS}</li>
                <li><strong className="text-slate-200">Δv</strong>: {t.varDv}</li>
                <li><strong className="text-slate-200">T</strong>: {t.varT}</li>
                <li><strong className="text-slate-200">s0</strong>: {t.varS0}</li>
              </ul>
            </div>

            <div className="bg-[#121214] border border-[#222] rounded p-5 flex flex-col gap-2">
              <h4 className="text-xs font-bold text-white uppercase font-mono tracking-wider border-b border-[#222] pb-1.5 mb-1 text-[#4cc9f0]">{t.whyJams}</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                {t.whyJamsDesc1}<strong className="text-[#4cc9f0]">T</strong>{t.whyJamsDesc2}<strong className="text-[#f72585]">{t.whyJamsHighlight}</strong>{t.whyJamsDesc3}
              </p>
              <p className="text-xs text-slate-400 leading-relaxed mt-2.5">
                {t.whyJamsDesc4}<strong className="text-slate-200">{t.phantomJam}</strong>{t.whyJamsEnd}
              </p>
            </div>
          </section>

          <section className="bg-[#121214]/60 border border-[#222] rounded p-5 flex flex-col gap-3">
            <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider font-mono">{t.stabilization}</h3>
            <p className="text-xs sm:text-sm text-slate-400">
              {t.stabilizationDesc}<strong className="text-[#4cc9f0]">{t.smartAV}</strong>:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 my-2 text-[10.5px]">
              <div className="p-3 bg-black/50 rounded border border-[#222] text-slate-400 leading-relaxed">
                <strong className="text-[#4cc9f0] block mb-1 uppercase tracking-wider font-mono">{t.spaciousHeadway}</strong>
                {t.spaciousHeadwayDesc}
              </div>
              <div className="p-3 bg-black/50 rounded border border-[#222] text-slate-400 leading-relaxed">
                <strong className="text-[#4cc9f0] block mb-1 uppercase tracking-wider font-mono">{t.mildBraking}</strong>
                {t.mildBrakingDesc}
              </div>
              <div className="p-3 bg-black/50 rounded border border-[#222] text-slate-450 leading-relaxed">
                <strong className="text-[#4cc9f0] block mb-1 uppercase tracking-wider font-mono">{t.waveAbsorption}</strong>
                {t.waveAbsorptionDesc}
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
                {t.applyPreset}
              </button>
            </div>
          </section>

        </article>
      )}

      {/* Humble Elegant footer */}
      <footer id="app-footer" className="mt-auto border-t border-[#1f1f21] bg-slate-950/40 text-center py-4 text-[11px] text-slate-500 font-mono">
        <div>{t.footerLine1}</div>
        <div>{t.footerLine2}</div>
        <div className="mt-2 flex justify-center gap-4 opacity-70">
          <span id="busuanzi_container_site_uv" style={{ display: 'none' }}>
            {t.visitorCount}: <span id="busuanzi_value_site_uv"></span>
          </span>
          <span id="busuanzi_container_site_pv" style={{ display: 'none' }}>
            {t.pageViews}: <span id="busuanzi_value_site_pv"></span>
          </span>
        </div>
      </footer>

    </div>
  );
}
