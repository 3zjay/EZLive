'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Radio,
  Circle,
  Mic,
  MicOff,
  RotateCcw,
  Zap,
  Tv,
  Layers,
  Palette,
  Sliders,
  MoreHorizontal,
  Settings,
  Eye,
  EyeOff,
  Cloud,
  Download,
  LogIn,
  LogOut,
  MessageSquare,
  Scroll,
  ExternalLink,
  Camera,
  Maximize2,
  X,
  Check,
  MapPin,
  ChevronDown,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { RecordingState } from '@/services/recorder';
import { UserSessionProfile } from '@/services/firebase';
import { StreamDestinations } from '@/types/streamlabs';
import { APP_VERSION } from '@/constants/version';

export type PhoneStudioTab = 'scoreboard' | 'obs' | 'brand' | 'mixer' | 'chat' | 'ticker' | 'more';

function formatRecDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

interface PhoneTopBarProps {
  compact?: boolean;
  fps: number;
  isStreaming: boolean;
  isScoreboardConnected: boolean;
  scoreboardSyncUser?: string;
  micMuted: boolean;
  audioLevel: number;
  recordingState: RecordingState;
  relayStats?: { connected: boolean; mbSent: string; status: string };
  onToggleMicMute: () => void;
  onToggleRecording: () => void;
  onToggleStreaming: () => void;
  onOpenSettings: () => void;
  isHudHidden?: boolean;
  onToggleHudHidden?: () => void;
}

export const PhoneTopBar: React.FC<PhoneTopBarProps> = ({
  compact = false,
  fps,
  isStreaming,
  isScoreboardConnected,
  scoreboardSyncUser,
  micMuted,
  audioLevel,
  recordingState,
  relayStats,
  onToggleMicMute,
  onToggleRecording,
  onToggleStreaming,
  onOpenSettings,
  onToggleHudHidden,
}) => {
  return (
    <header
      className={`w-full shrink-0 bg-[#080605]/95 border-b border-[#2a1e14] z-50 relative select-none ${
        compact ? 'min-h-[40px]' : 'min-h-[50px]'
      } pt-[env(safe-area-inset-top)] pl-[calc(0.5rem+env(safe-area-inset-left))] pr-[calc(0.5rem+env(safe-area-inset-right))] py-1 flex items-center justify-between gap-1.5`}
    >
      {/* Left: Brand Logo + Sync Dot + Status */}
      <div className="flex items-center gap-1.5 min-w-0">
        <Link href="/" className="shrink-0 flex items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/hoop-culture-logo2.png"
            alt="Hoop Culture"
            className={`${compact ? 'w-6 h-6' : 'w-7 h-7'} object-contain`}
          />
        </Link>

        <button
          type="button"
          onClick={onOpenSettings}
          className={`flex items-center gap-1 px-2 py-1 rounded-full border text-[10px] font-bold min-h-[30px] max-w-[130px] ${
            isScoreboardConnected
              ? 'bg-emerald-950/70 border-emerald-600/50 text-emerald-300'
              : 'bg-amber-950/60 border-amber-600/40 text-amber-300'
          }`}
          title="Scoreboard Pairing Status"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              isScoreboardConnected ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
          <span className="truncate font-mono">
            {isScoreboardConnected
              ? scoreboardSyncUser
                ? scoreboardSyncUser.split('@')[0]
                : 'Synced'
              : 'Pair'}
          </span>
        </button>

        {compact && (
          <span
            className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider shrink-0 ${
              isStreaming ? 'bg-rose-600 text-white' : 'bg-[#1a130e] text-[#ff6b1a] border border-[#2a1e14]'
            }`}
          >
            {isStreaming ? 'ON AIR' : `${fps} FPS`}
          </span>
        )}
      </div>

      {/* Right: Landscape Clean HUD toggle OR Portrait Mic/REC/GO LIVE */}
      {compact ? (
        <div className="flex items-center gap-1.5 shrink-0">
          {recordingState.isRecording && (
            <span className="px-1.5 py-0.5 rounded bg-rose-950/80 border border-rose-700 text-rose-300 text-[10px] font-mono font-bold">
              ● {formatRecDuration(recordingState.durationSeconds)}
            </span>
          )}
          {onToggleHudHidden && (
            <button
              type="button"
              onClick={onToggleHudHidden}
              className="min-w-[36px] min-h-[30px] px-2 rounded-lg bg-[#140f0c] border border-[#2a1e14] text-slate-200 flex items-center gap-1 text-[10px] font-bold active:scale-95"
              title="Clean Viewfinder (Hide HUD)"
            >
              <EyeOff size={13} />
              <span>HUD</span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleMicMute}
            className={`w-10 h-10 rounded-xl border flex flex-col items-center justify-center active:scale-95 transition ${
              micMuted
                ? 'bg-rose-950/90 border-rose-500 text-rose-300'
                : 'bg-[#140f0c] border-emerald-500/40 text-emerald-300'
            }`}
            aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
          >
            {micMuted ? <MicOff size={16} /> : <Mic size={16} />}
            {!micMuted && (
              <div className="w-5 h-1 mt-0.5 bg-black rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-75"
                  style={{ width: `${Math.min(100, audioLevel)}%` }}
                />
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleRecording}
            className={`h-10 px-2.5 rounded-xl border flex items-center gap-1 text-[11px] font-black active:scale-95 transition ${
              recordingState.isRecording
                ? 'bg-rose-600 border-rose-400 text-white'
                : 'bg-[#140f0c] border-[#2a1e14] text-slate-200'
            }`}
            aria-label={recordingState.isRecording ? 'Stop recording' : 'Start recording'}
          >
            <Circle
              size={11}
              className={recordingState.isRecording ? 'fill-white text-white' : 'fill-rose-500 text-rose-500'}
            />
            <span className="font-mono">
              {recordingState.isRecording ? formatRecDuration(recordingState.durationSeconds) : 'REC'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleStreaming}
            className={`h-10 px-3 rounded-xl text-[11px] font-black uppercase tracking-wide flex items-center gap-1 shadow-lg active:scale-95 transition ${
              isStreaming
                ? 'bg-rose-600 text-white animate-pulse'
                : 'bg-gradient-to-r from-[#ff6b1a] to-[#e8430a] text-white'
            }`}
          >
            <Radio size={13} />
            <span>
              {isStreaming
                ? relayStats && parseFloat(relayStats.mbSent) > 0
                  ? `${relayStats.mbSent}M`
                  : 'END'
                : 'LIVE'}
            </span>
          </button>
        </div>
      )}
    </header>
  );
};

interface PhonePortraitCameraStripProps {
  hasCamera: boolean;
  zoom: number;
  proCamOpen: boolean;
  showRotateTip: boolean;
  onDismissRotateTip: () => void;
  onSetZoom: (z: number) => void;
  onToggleProCam: () => void;
  onFlipCamera: () => void;
  onTriggerInstantReplay: () => void;
  onToggleFullscreen: () => void;
}

export const PhonePortraitCameraStrip: React.FC<PhonePortraitCameraStripProps> = ({
  hasCamera,
  zoom,
  proCamOpen,
  showRotateTip,
  onDismissRotateTip,
  onSetZoom,
  onToggleProCam,
  onFlipCamera,
  onTriggerInstantReplay,
  onToggleFullscreen,
}) => {
  return (
    <div className="w-full shrink-0 bg-[#0d0907] border-b border-[#2a1e14] select-none">
      {showRotateTip && hasCamera && (
        <div className="px-2.5 py-1 bg-amber-950/70 border-b border-amber-700/40 flex items-center justify-between gap-2 text-[10px] text-amber-200 font-semibold">
          <span>Rotate phone sideways for full-court 16:9 viewfinder</span>
          <button
            type="button"
            onClick={onDismissRotateTip}
            className="p-0.5 text-amber-300 hover:text-white"
            aria-label="Dismiss rotation tip"
          >
            <X size={13} />
          </button>
        </div>
      )}

      <div className="px-2 py-1.5 flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar">
        <div className="flex items-center bg-black border border-[#2a1e14] rounded-lg p-0.5 shrink-0">
          {[1, 2, 3, 5].map((z) => {
            const isActive = Math.abs((zoom || 1) - z) < 0.25;
            return (
              <button
                key={z}
                type="button"
                onClick={() => onSetZoom(z)}
                className={`min-w-[34px] min-h-[30px] px-1.5 rounded-md text-[11px] font-black transition ${
                  isActive ? 'bg-[#e8430a] text-white' : 'text-slate-300'
                }`}
              >
                {z}x
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleProCam}
            className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 active:scale-95 ${
              proCamOpen
                ? 'bg-[#e8430a] border-[#ff6b1a] text-white'
                : 'bg-[#140f0c] border-sky-500/40 text-sky-300'
            }`}
          >
            <Camera size={13} />
            <span>Cam</span>
          </button>

          {hasCamera && (
            <button
              type="button"
              onClick={onFlipCamera}
              className="min-h-[34px] min-w-[34px] px-2 rounded-lg bg-[#140f0c] border border-[#ff6b1a]/40 text-[#ff6b1a] flex items-center justify-center active:scale-95"
              aria-label="Flip camera"
            >
              <RotateCcw size={14} />
            </button>
          )}

          <button
            type="button"
            onClick={onTriggerInstantReplay}
            className="min-h-[34px] px-2 rounded-lg bg-amber-950/80 border border-amber-500/40 text-amber-300 flex items-center gap-1 text-[11px] font-bold active:scale-95"
            aria-label="10s Instant Replay"
          >
            <Zap size={13} />
            <span>10s</span>
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="min-h-[34px] min-w-[34px] px-2 rounded-lg bg-[#140f0c] border border-[#2a1e14] text-slate-300 flex items-center justify-center active:scale-95"
            aria-label="Fullscreen preview"
          >
            <Maximize2 size={13} />
          </button>
        </div>
      </div>
    </div>
  );
};

interface PhonePortraitBottomTabsProps {
  activeTab: PhoneStudioTab;
  onSelectTab: (tab: PhoneStudioTab) => void;
}

export const PhonePortraitBottomTabs: React.FC<PhonePortraitBottomTabsProps> = ({
  activeTab,
  onSelectTab,
}) => {
  const tabs: { id: PhoneStudioTab; label: string; icon: React.ReactNode; activeClass: string }[] = [
    { id: 'scoreboard', label: 'Scores', icon: <Tv size={18} />, activeClass: 'text-[#ff6b1a]' },
    { id: 'obs', label: 'OBS', icon: <Layers size={18} />, activeClass: 'text-emerald-400' },
    { id: 'brand', label: 'Brand', icon: <Palette size={18} />, activeClass: 'text-purple-400' },
    { id: 'mixer', label: 'Audio', icon: <Sliders size={18} />, activeClass: 'text-sky-400' },
    { id: 'more', label: 'More', icon: <MoreHorizontal size={18} />, activeClass: 'text-amber-400' },
  ];

  const isMoreActive = activeTab === 'more' || activeTab === 'chat' || activeTab === 'ticker';

  return (
    <nav
      aria-label="Studio Mobile Navigation"
      className="w-full shrink-0 bg-[#080605] border-t border-[#2a1e14] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] flex items-stretch justify-around z-40 select-none"
    >
      {tabs.map((tab) => {
        const active = tab.id === 'more' ? isMoreActive : activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className={`flex-1 min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition active:scale-95 ${
              active ? tab.activeClass : 'text-slate-400'
            }`}
          >
            <div
              className={`px-3 py-1 rounded-full transition ${
                active ? 'bg-white/10' : 'bg-transparent'
              }`}
            >
              {tab.icon}
            </div>
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

interface PhoneLandscapeRightRailProps {
  hasCamera: boolean;
  isStreaming: boolean;
  micMuted: boolean;
  zoom: number;
  proCamOpen?: boolean;
  recordingState: RecordingState;
  isSheetOpen: boolean;
  onToggleStreaming: () => void;
  onToggleRecording: () => void;
  onCycleZoom: () => void;
  onToggleProCam?: () => void;
  onFlipCamera: () => void;
  onToggleMicMute: () => void;
  onTriggerInstantReplay?: () => void;
  onToggleSheet: () => void;
  onOpenSettings: () => void;
}

export const PhoneLandscapeRightRail: React.FC<PhoneLandscapeRightRailProps> = ({
  hasCamera,
  isStreaming,
  micMuted,
  zoom,
  proCamOpen = false,
  recordingState,
  isSheetOpen,
  onToggleStreaming,
  onToggleRecording,
  onCycleZoom,
  onToggleProCam,
  onFlipCamera,
  onToggleMicMute,
  onTriggerInstantReplay,
  onToggleSheet,
  onOpenSettings,
}) => {
  return (
    <aside
      aria-label="Landscape Broadcast Thumb Controls"
      className="shrink-0 h-full bg-[#080605]/95 border-l border-[#2a1e14] pl-1.5 pr-[calc(6px+env(safe-area-inset-right))] pt-[calc(6px+env(safe-area-inset-top))] pb-[calc(6px+env(safe-area-inset-bottom))] flex flex-col justify-center overflow-y-auto no-scrollbar z-40 select-none"
      style={{ width: 'calc(84px + env(safe-area-inset-right))' }}
    >
      <div className="w-[72px] flex flex-col items-stretch gap-1.5 shrink-0">
        {/* Primary LIVE / END Button */}
        <button
          type="button"
          onClick={onToggleStreaming}
          className={`w-full h-11 rounded-xl flex items-center justify-center gap-1 text-[10px] font-black uppercase shadow-lg active:scale-95 transition ${
            isStreaming
              ? 'bg-rose-600 text-white animate-pulse'
              : 'bg-gradient-to-b from-[#ff6b1a] to-[#e8430a] text-white'
          }`}
        >
          <Radio size={14} />
          <span>{isStreaming ? 'END' : 'LIVE'}</span>
        </button>

        {/* Compact 2-Column Controls Grid (~156px total height — fits even iPhone SE landscape) */}
        <div className="grid grid-cols-2 gap-1 w-full">
          <button
            type="button"
            onClick={onToggleRecording}
            className={`h-9 rounded-lg border flex flex-col items-center justify-center gap-0.5 text-[8px] font-bold active:scale-95 transition ${
              recordingState.isRecording
                ? 'bg-rose-600 border-rose-400 text-white'
                : 'bg-[#140f0c] border-[#2a1e14] text-slate-200'
            }`}
            aria-label={recordingState.isRecording ? 'Stop recording' : 'Start recording'}
          >
            <Circle
              size={10}
              className={recordingState.isRecording ? 'fill-white text-white' : 'fill-rose-500 text-rose-500'}
            />
            <span className="font-mono leading-none">
              {recordingState.isRecording ? formatRecDuration(recordingState.durationSeconds) : 'REC'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMicMute}
            className={`h-9 rounded-lg border flex items-center justify-center active:scale-95 ${
              micMuted
                ? 'bg-rose-950/90 border-rose-500 text-rose-300'
                : 'bg-[#140f0c] border-emerald-500/40 text-emerald-300'
            }`}
            aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
          >
            {micMuted ? <MicOff size={14} /> : <Mic size={14} />}
          </button>

          <button
            type="button"
            onClick={onCycleZoom}
            className="h-9 rounded-lg bg-[#140f0c] border border-[#2a1e14] text-amber-300 text-[10px] font-black font-mono flex items-center justify-center active:scale-95"
            title="Cycle Zoom (1x / 2x / 3x / 5x)"
          >
            {zoom >= 4.5 ? '5x' : zoom >= 2.5 ? '3x' : zoom >= 1.5 ? '2x' : '1x'}
          </button>

          {onToggleProCam && (
            <button
              type="button"
              onClick={onToggleProCam}
              className={`h-9 rounded-lg border flex items-center justify-center active:scale-95 ${
                proCamOpen
                  ? 'bg-[#e8430a] border-[#ff6b1a] text-white'
                  : 'bg-[#140f0c] border-sky-500/40 text-sky-300'
              }`}
              aria-label="Pro Camera Controls"
              title="Pro Camera Controls"
            >
              <Camera size={14} />
            </button>
          )}

          {hasCamera && (
            <button
              type="button"
              onClick={onFlipCamera}
              className="h-9 rounded-lg bg-[#140f0c] border border-[#ff6b1a]/40 text-[#ff6b1a] flex items-center justify-center active:scale-95"
              aria-label="Flip camera"
              title="Flip camera"
            >
              <RotateCcw size={14} />
            </button>
          )}

          {onTriggerInstantReplay && (
            <button
              type="button"
              onClick={onTriggerInstantReplay}
              className="h-9 rounded-lg bg-amber-950/70 border border-amber-500/40 text-amber-300 flex items-center justify-center active:scale-95"
              aria-label="10s Instant Replay"
              title="10s Instant Replay"
            >
              <Zap size={14} />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSheet}
            className={`h-9 rounded-lg border flex flex-col items-center justify-center text-[8px] font-bold active:scale-95 ${
              isSheetOpen
                ? 'bg-[#e8430a]/25 border-[#ff6b1a] text-[#ff6b1a]'
                : 'bg-[#140f0c] border-[#2a1e14] text-slate-200'
            }`}
            aria-label="Open Studio Tools"
          >
            <Tv size={12} />
            <span className="leading-none mt-0.5">Tools</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="h-9 rounded-lg bg-[#140f0c] border border-[#2a1e14] text-slate-300 flex items-center justify-center active:scale-95"
            aria-label="Studio settings"
          >
            <Settings size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
};

interface PhoneLandscapeFloatingHudProps {
  fps: number;
  isStreaming: boolean;
  isScoreboardConnected: boolean;
  activeSceneName: string;
  scenes: { id: string; name: string }[];
  activeSceneId: string;
  onSelectScene: (id: string) => void;
  onOpenSettings: () => void;
  onHideHud: () => void;
}

function getShortSceneLabel(name: string, id: string): string {
  if (name.includes('Stadium') || name.includes('Scripps') || id.includes('scripps')) return 'Stadium Pill';
  if (name.includes('Scorebug 2') || id.includes('nba2')) return 'Scorebug 2';
  if (name.includes('Lower Third')) return 'Lower Third';
  if (name.includes('Classic')) return 'Classic NBA';
  if (name.includes('NBC')) return 'NBC Pro';
  if (name.includes('Court') || name.includes('Camera')) return 'Court Only';
  if (name.includes('—')) return name.split('—')[1].trim().replace(/Overlay/gi, '').trim();
  return name;
}

export const PhoneLandscapeFloatingHud: React.FC<PhoneLandscapeFloatingHudProps> = ({
  fps,
  isStreaming,
  isScoreboardConnected,
  activeSceneName,
  scenes,
  activeSceneId,
  onSelectScene,
  onOpenSettings,
  onHideHud,
}) => {
  const [sceneMenuOpen, setSceneMenuOpen] = useState(false);

  return (
    <>
      {/* Top-Left Floating Pill: Brand + Live/FPS + 1-Tap Scene Switcher */}
      <div className="fixed top-[calc(0.4rem+env(safe-area-inset-top))] left-[calc(0.5rem+env(safe-area-inset-left))] z-40 flex flex-col items-start gap-1 select-none">
        <div className="flex items-center gap-1 bg-black/65 border border-white/15 rounded-full px-1.5 py-1 shadow-lg">
          <Link href="/" className="shrink-0 flex items-center pl-0.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hoop-culture-logo2.png" alt="Hoop Culture" className="w-5 h-5 object-contain" />
          </Link>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider text-white"
            title="Scoreboard Pairing Status"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isStreaming
                  ? 'bg-rose-500 animate-pulse'
                  : isScoreboardConnected
                    ? 'bg-emerald-400'
                    : 'bg-amber-400'
              }`}
            />
            <span>{isStreaming ? 'ON AIR' : `${fps} FPS`}</span>
          </button>

          <span className="h-3 w-px bg-white/15" />

          <button
            type="button"
            onClick={() => setSceneMenuOpen((v) => !v)}
            className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e8430a]/90 text-white text-[10px] font-bold active:scale-95"
          >
            <span className="max-w-[96px] truncate">{getShortSceneLabel(activeSceneName, activeSceneId)}</span>
            <ChevronDown size={11} className={sceneMenuOpen ? 'rotate-180 transition' : 'transition'} />
          </button>
        </div>

        {sceneMenuOpen && (
          <div className="bg-[#0e0a08]/95 border border-[#3a2818] rounded-xl p-1.5 shadow-2xl flex flex-col gap-1 min-w-[160px] max-h-[60dvh] overflow-y-auto">
            {scenes.map((sc) => {
              const active = sc.id === activeSceneId;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    onSelectScene(sc.id);
                    setSceneMenuOpen(false);
                  }}
                  className={`min-h-[34px] px-2.5 rounded-lg text-left text-[11px] font-bold flex items-center justify-between gap-2 transition ${
                    active ? 'bg-[#e8430a] text-white' : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <span className="truncate">{getShortSceneLabel(sc.name, sc.id)}</span>
                  {active && <Check size={12} />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Top-Right Floating Clean Viewfinder Button (clears Right Rail + Dynamic Island) */}
      <button
        type="button"
        onClick={onHideHud}
        className="fixed top-[calc(0.4rem+env(safe-area-inset-top))] z-40 px-2.5 py-1.5 rounded-full bg-black/65 border border-white/15 text-slate-100 text-[10px] font-bold flex items-center gap-1 shadow-lg active:scale-95"
        style={{ right: 'calc(92px + env(safe-area-inset-right))' }}
        title="Clean Viewfinder (Hide HUD)"
      >
        <EyeOff size={12} />
        <span>HUD</span>
      </button>
    </>
  );
};

interface PhoneHudRestorePillProps {
  isStreaming: boolean;
  onShowHud: () => void;
}

export const PhoneHudRestorePill: React.FC<PhoneHudRestorePillProps> = ({ isStreaming, onShowHud }) => (
  <button
    type="button"
    onClick={onShowHud}
    className="fixed top-[calc(0.5rem+env(safe-area-inset-top))] right-[calc(0.5rem+env(safe-area-inset-right))] z-50 px-3 py-2 rounded-full bg-black/70 border border-white/25 text-white text-xs font-bold flex items-center gap-1.5 shadow-xl active:scale-95"
  >
    {isStreaming && <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />}
    <Eye size={14} />
    <span>Show HUD</span>
  </button>
);

interface PhoneMorePanelProps {
  user: User | null;
  profile: UserSessionProfile | null;
  assignedCourt: string;
  courtOptions: string[];
  destinations: StreamDestinations;
  scoreboardSyncUser?: string;
  recordingState: RecordingState;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  onUpdateAssignedCourt: (court: string) => void;
  onOpenPlatforms: () => void;
  onOpenSettings: () => void;
  onOpenTab: (tab: PhoneStudioTab) => void;
  onDownloadRecording: () => void;
  onTriggerInstantReplay: () => void;
}

export const PhoneMorePanel: React.FC<PhoneMorePanelProps> = ({
  user,
  assignedCourt,
  courtOptions,
  destinations,
  scoreboardSyncUser,
  recordingState,
  onOpenAuthModal,
  onSignOut,
  onUpdateAssignedCourt,
  onOpenPlatforms,
  onOpenSettings,
  onOpenTab,
  onDownloadRecording,
  onTriggerInstantReplay,
}) => {
  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3 bg-[#100d0a] text-slate-200 select-none">
      {/* Commissioner Account Card */}
      <div className="rounded-xl bg-[#18120e] border border-[#2a1e14] p-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {user?.photoURL ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.photoURL} alt={user.displayName || 'Commissioner'} className="w-9 h-9 rounded-full border border-[#ff6b1a] shrink-0" />
          ) : (
            <div className="w-9 h-9 rounded-full bg-[#e8430a] text-white flex items-center justify-center font-black text-sm shrink-0">
              {(user?.displayName || user?.email || 'HC')[0].toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-black text-white truncate">
              {user ? user.displayName || 'Commissioner' : 'Not Signed In'}
            </div>
            <div className="text-[10px] text-slate-400 font-mono truncate">
              {user?.email || 'Sign in to sync your league & room'}
            </div>
          </div>
        </div>
        {user ? (
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[38px] px-3 rounded-lg bg-[#2a1e14] hover:bg-rose-900/60 border border-[#3a2818] text-rose-300 text-xs font-bold flex items-center gap-1 shrink-0"
          >
            <LogOut size={13} />
            <span>Out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="min-h-[38px] px-3 rounded-lg bg-[#e8430a] text-white text-xs font-bold flex items-center gap-1 shrink-0"
          >
            <LogIn size={13} />
            <span>Sign In</span>
          </button>
        )}
      </div>

      {/* Quick Actions Grid */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onOpenPlatforms}
          className="min-h-[48px] px-3 rounded-xl bg-[#18120e] border border-[#2a1e14] flex items-center gap-2 text-left active:scale-95"
        >
          <Cloud size={16} className="text-sky-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white">Platforms</div>
            <div className="text-[10px] text-slate-400 truncate">
              {destinations.facebook.pageName || (destinations.youtube.streamKey ? 'YT Ready' : 'FB / YT / RTMP')}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="min-h-[48px] px-3 rounded-xl bg-[#18120e] border border-[#2a1e14] flex items-center gap-2 text-left active:scale-95"
        >
          <Settings size={16} className="text-[#ff6b1a] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white">Settings</div>
            <div className="text-[10px] text-slate-400 truncate">Camera & Sync</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenTab('chat')}
          className="min-h-[44px] px-3 rounded-xl bg-[#18120e] border border-[#2a1e14] flex items-center gap-2 text-xs font-bold text-slate-200 active:scale-95"
        >
          <MessageSquare size={15} className="text-sky-400" />
          <span>Live Chat</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenTab('ticker')}
          className="min-h-[44px] px-3 rounded-xl bg-[#18120e] border border-[#2a1e14] flex items-center gap-2 text-xs font-bold text-slate-200 active:scale-95"
        >
          <Scroll size={15} className="text-amber-400" />
          <span>Ticker / Banners</span>
        </button>
      </div>

      {/* Instant Replay + Recording Download */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onTriggerInstantReplay}
          className="flex-1 min-h-[44px] rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95"
        >
          <Zap size={14} />
          <span>10s Replay</span>
        </button>
        {!recordingState.isRecording && recordingState.recordedBytes > 0 && (
          <button
            type="button"
            onClick={onDownloadRecording}
            className="flex-1 min-h-[44px] rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95"
          >
            <Download size={14} />
            <span>Save MP4</span>
          </button>
        )}
      </div>

      {/* Court Selector */}
      <div className="rounded-xl bg-[#18120e] border border-[#2a1e14] p-3 space-y-2">
        <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1">
          <MapPin size={12} className="text-[#ff6b1a]" />
          <span>Assigned Court</span>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {courtOptions.map((court) => {
            const selected = assignedCourt === court;
            return (
              <button
                key={court}
                type="button"
                onClick={() => onUpdateAssignedCourt(court)}
                className={`min-h-[40px] px-3 rounded-lg text-left text-xs font-bold flex items-center justify-between border transition ${
                  selected
                    ? 'bg-[#e8430a]/20 border-[#ff6b1a] text-[#ff6b1a]'
                    : 'bg-[#100d0a] border-[#2a1e14] text-slate-300'
                }`}
              >
                <span className="truncate">{court}</span>
                {selected && <Check size={14} />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hoop Culture Suite Switcher */}
      <div className="rounded-xl bg-[#18120e] border border-[#2a1e14] p-3 space-y-2">
        <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
          Hoop Culture Suite • v{APP_VERSION}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <a
            href="https://engine.hoopculture.ca"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-3 rounded-lg bg-[#100d0a] border border-[#3a2818] text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <span>Engine</span>
            <ExternalLink size={12} className="text-slate-400" />
          </a>
          <a
            href={`https://scoreboard.hoopculture.ca/control${scoreboardSyncUser ? `?user=${encodeURIComponent(scoreboardSyncUser)}` : ''}`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-3 rounded-lg bg-[#100d0a] border border-[#3a2818] text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <span>Scoreboard</span>
            <ExternalLink size={12} className="text-slate-400" />
          </a>
        </div>
      </div>
    </div>
  );
};
