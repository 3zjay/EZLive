'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  PanelLeft,
  PanelLeftClose,
  ChevronDown,
  Mic,
  MicOff,
  Circle,
  Radio,
  Settings,
  Zap,
  Download,
  LogIn,
  LogOut,
  Check,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { RecordingState } from '@/services/recorder';
import { StreamDestinations } from '@/types/streamlabs';

function formatRecDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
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

interface CamoTopBarProps {
  compactPhone?: boolean;
  isWideStudio: boolean;
  isInspectorOpen: boolean;
  onToggleInspector: () => void;
  fps: number;
  activeSceneName: string;
  activeSceneId: string;
  isStreaming: boolean;
  relayStats?: { connected: boolean; mbSent: string; status: string };
  isScoreboardConnected: boolean;
  scoreboardSyncUser?: string;
  micMuted: boolean;
  audioLevel: number;
  recordingState: RecordingState;
  destinations: StreamDestinations;
  assignedCourt: string;
  courtOptions: string[];
  onUpdateAssignedCourt: (court: string) => void;
  user: User | null;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  onToggleMicMute: () => void;
  onToggleRecording: () => void;
  onDownloadRecording: () => void;
  onToggleStreaming: () => void;
  onTriggerInstantReplay: () => void;
  onOpenPlatforms: () => void;
  onOpenSettings: () => void;
}

export const CamoTopBar: React.FC<CamoTopBarProps> = ({
  compactPhone = false,
  isWideStudio,
  isInspectorOpen,
  onToggleInspector,
  fps,
  activeSceneName,
  activeSceneId,
  isStreaming,
  relayStats,
  isScoreboardConnected,
  scoreboardSyncUser,
  micMuted,
  audioLevel,
  recordingState,
  destinations,
  assignedCourt,
  courtOptions,
  onUpdateAssignedCourt,
  user,
  onOpenAuthModal,
  onSignOut,
  onToggleMicMute,
  onToggleRecording,
  onDownloadRecording,
  onToggleStreaming,
  onTriggerInstantReplay,
  onOpenPlatforms,
  onOpenSettings,
}) => {
  const [courtMenuOpen, setCourtMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const hasFb = Boolean(destinations.facebook.pageName || destinations.facebook.enabled);
  const hasYt = Boolean(destinations.youtube.streamKey || destinations.youtube.enabled);

  return (
    <header
      className="w-full shrink-0 bg-[#0d0b0a]/95 border-b border-white/10 z-50 relative select-none"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingLeft: 'calc(0.625rem + env(safe-area-inset-left))',
        paddingRight: 'calc(0.625rem + env(safe-area-inset-right))',
      }}
    >
      <div className={`${compactPhone ? 'h-12' : 'h-12'} flex items-center justify-between gap-2`}>
        {/* LEFT ZONE: Inspector Toggle + Brand + Court + Sync Pill */}
        <div className="flex items-center gap-2 min-w-0">
          {isWideStudio && (
            <button
              type="button"
              onClick={onToggleInspector}
              className={`w-8 h-8 rounded-lg border flex items-center justify-center transition shrink-0 ${
                isInspectorOpen
                  ? 'bg-white/10 border-white/15 text-white'
                  : 'bg-[#171514] border-white/10 text-slate-400 hover:text-white'
              }`}
              title={isInspectorOpen ? 'Collapse Camo Inspector' : 'Expand Camo Inspector'}
              aria-label={isInspectorOpen ? 'Collapse Inspector' : 'Expand Inspector'}
            >
              {isInspectorOpen ? <PanelLeftClose size={16} /> : <PanelLeft size={16} />}
            </button>
          )}

          <Link href="/" className="flex items-center gap-2 shrink-0 group">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/hoop-culture-logo2.png"
              alt="Hoop Culture"
              className="w-7 h-7 object-contain"
            />
            {!compactPhone && (
              <span className="hidden sm:inline text-xs font-extrabold tracking-tight text-white">
                Hoop Culture <span className="text-slate-400 font-semibold">Studio</span>
              </span>
            )}
          </Link>

          {/* Court Switcher Pill */}
          {!compactPhone && (
            <div className="relative hidden sm:block shrink-0">
              <button
                type="button"
                onClick={() => {
                  setCourtMenuOpen((v) => !v);
                  setAccountMenuOpen(false);
                }}
                className="h-7 px-2.5 rounded-full bg-[#171514] hover:bg-[#221f1d] border border-white/10 text-[11px] font-semibold text-slate-200 flex items-center gap-1 transition"
              >
                <span className="max-w-[92px] truncate">{assignedCourt.split('—')[0].trim()}</span>
                <ChevronDown size={12} className={`text-slate-400 transition ${courtMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {courtMenuOpen && (
                <div className="absolute top-9 left-0 w-64 bg-[#171514] border border-white/15 rounded-xl shadow-2xl py-1 z-50">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-white/10">
                    Active Court
                  </div>
                  {courtOptions.map((court) => {
                    const active = assignedCourt === court;
                    return (
                      <button
                        key={court}
                        type="button"
                        onClick={() => {
                          onUpdateAssignedCourt(court);
                          setCourtMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left text-xs font-medium flex items-center justify-between transition ${
                          active ? 'text-[#ff6b1a] bg-[#e8430a]/10' : 'text-slate-200 hover:bg-white/5'
                        }`}
                      >
                        <span className="truncate">{court}</span>
                        {active && <Check size={13} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Minimal Scoreboard Sync Pill */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="h-7 px-2.5 rounded-full bg-[#171514] hover:bg-[#221f1d] border border-white/10 flex items-center gap-1.5 text-[10px] font-semibold text-slate-200 transition max-w-[130px] sm:max-w-[160px]"
            title="Scoreboard Pairing Settings"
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
                : 'Pair Score'}
            </span>
          </button>
        </div>

        {/* CENTER ZONE: Calm Live Status Capsule (Tablet & Desktop) */}
        <div className="hidden md:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenPlatforms}
            className="h-7 px-3 rounded-full bg-[#171514] hover:bg-[#221f1d] border border-white/10 flex items-center gap-2 text-[11px] font-semibold transition"
            title="Connected Platforms & Broadcast Status"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isStreaming ? 'bg-rose-500 animate-pulse' : 'bg-slate-500'
              }`}
            />
            <span className={isStreaming ? 'text-rose-400 font-bold' : 'text-slate-200'}>
              {isStreaming ? 'ON AIR' : getShortSceneLabel(activeSceneName, activeSceneId)}
            </span>
            <span className="text-white/20">•</span>
            <span className="font-mono text-[10px] text-slate-400">{fps} FPS</span>
            {(hasFb || hasYt) && (
              <>
                <span className="text-white/20">•</span>
                <span className="flex items-center gap-1">
                  {hasFb && (
                    <span className="w-4 h-4 rounded bg-[#1877F2] text-white text-[9px] font-black flex items-center justify-center">
                      f
                    </span>
                  )}
                  {hasYt && (
                    <span className="w-4 h-4 rounded bg-[#ff0000] text-white text-[8px] font-black flex items-center justify-center">
                      ▶
                    </span>
                  )}
                </span>
              </>
            )}
          </button>
        </div>

        {/* RIGHT ZONE: Mic + Replay + REC + GO LIVE + Settings + Account */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Mic Mute Toggle with micro-level bar */}
          <button
            type="button"
            onClick={onToggleMicMute}
            className={`h-9 ${compactPhone ? 'w-9' : 'px-2.5 gap-1.5'} rounded-full border flex items-center justify-center transition active:scale-95 ${
              micMuted
                ? 'bg-rose-950/80 border-rose-500/60 text-rose-300'
                : 'bg-[#171514] hover:bg-[#221f1d] border-white/10 text-emerald-400'
            }`}
            title={micMuted ? 'Unmute Mic' : 'Mute Mic'}
            aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
          >
            {micMuted ? <MicOff size={15} /> : <Mic size={15} />}
            {!compactPhone && !micMuted && (
              <div className="w-7 h-1 bg-black/70 rounded-full overflow-hidden hidden sm:block">
                <div
                  className={`h-full rounded-full transition-all duration-75 ${
                    audioLevel > 80 ? 'bg-rose-500' : audioLevel > 50 ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${Math.min(100, audioLevel)}%` }}
                />
              </div>
            )}
          </button>

          {/* 10s Instant Replay (Tablet/Fold/Desktop) */}
          {!compactPhone && (
            <button
              type="button"
              onClick={onTriggerInstantReplay}
              className="hidden sm:flex h-9 px-2.5 rounded-full bg-[#171514] hover:bg-[#221f1d] border border-white/10 text-amber-300 items-center gap-1 text-[11px] font-semibold transition active:scale-95"
              title="Trigger 10-Second Instant Replay"
            >
              <Zap size={13} />
              <span className="hidden lg:inline">Replay</span>
            </button>
          )}

          {/* Save MP4 if recorded clip ready */}
          {!compactPhone && !recordingState.isRecording && recordingState.recordedBytes > 0 && (
            <button
              type="button"
              onClick={onDownloadRecording}
              className="hidden sm:flex h-9 px-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white items-center gap-1 text-[11px] font-bold transition active:scale-95"
              title="Download Local MP4 Recording"
            >
              <Download size={13} />
              <span className="hidden md:inline">MP4</span>
            </button>
          )}

          {/* REC Button */}
          <button
            type="button"
            onClick={onToggleRecording}
            className={`h-9 px-2.5 sm:px-3 rounded-full border flex items-center gap-1.5 text-[11px] font-bold transition active:scale-95 ${
              recordingState.isRecording
                ? 'bg-rose-600 border-rose-400 text-white'
                : 'bg-[#171514] hover:bg-[#221f1d] border-white/10 text-slate-200'
            }`}
            title={recordingState.isRecording ? 'Stop Recording' : 'Start Local Recording'}
          >
            <Circle
              size={10}
              className={recordingState.isRecording ? 'fill-white text-white' : 'fill-rose-500 text-rose-500'}
            />
            <span className="font-mono">
              {recordingState.isRecording ? formatRecDuration(recordingState.durationSeconds) : 'REC'}
            </span>
          </button>

          {/* Primary GO LIVE Pill */}
          <button
            type="button"
            onClick={onToggleStreaming}
            className={`h-9 px-3 sm:px-4 rounded-full text-[11px] font-black uppercase tracking-wide flex items-center gap-1.5 shadow-lg transition active:scale-95 whitespace-nowrap ${
              isStreaming
                ? 'bg-rose-600 hover:bg-rose-500 text-white animate-pulse'
                : 'bg-[#e8430a] hover:bg-[#ff5a1f] text-white'
            }`}
          >
            <Radio size={13} />
            <span>
              {isStreaming
                ? relayStats && parseFloat(relayStats.mbSent) > 0
                  ? `${relayStats.mbSent}M`
                  : 'END'
                : compactPhone
                  ? 'LIVE'
                  : 'Go Live'}
            </span>
          </button>

          {/* Settings Gear (Tablet/Fold/Desktop) */}
          {!compactPhone && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="hidden sm:flex w-9 h-9 rounded-full bg-[#171514] hover:bg-[#221f1d] border border-white/10 text-slate-300 hover:text-white items-center justify-center transition"
              title="Studio Settings"
              aria-label="Studio Settings"
            >
              <Settings size={15} />
            </button>
          )}

          {/* Account Avatar Menu (Wide Desktop/iPad Landscape) */}
          {!compactPhone && (
            <div className="relative hidden lg:block">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen((v) => !v);
                    setCourtMenuOpen(false);
                  }}
                  className="w-9 h-9 rounded-full bg-[#171514] border border-white/15 overflow-hidden flex items-center justify-center text-xs font-bold text-white hover:border-[#e8430a] transition"
                  title={user.email || 'Account'}
                >
                  {user.photoURL ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={user.photoURL} alt={user.displayName || 'Commissioner'} className="w-full h-full object-cover" />
                  ) : (
                    <span>{(user.displayName || user.email || 'C')[0].toUpperCase()}</span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="h-9 px-3 rounded-full bg-white/10 hover:bg-white/15 text-white text-[11px] font-bold flex items-center gap-1 transition"
                >
                  <LogIn size={13} />
                  <span>Sign In</span>
                </button>
              )}

              {accountMenuOpen && user && (
                <div className="absolute top-11 right-0 w-60 bg-[#171514] border border-white/15 rounded-xl shadow-2xl p-2 z-50 space-y-1">
                  <div className="px-2 py-1.5 border-b border-white/10">
                    <div className="text-xs font-bold text-white truncate">{user.displayName || 'Commissioner'}</div>
                    <div className="text-[10px] font-mono text-slate-400 truncate">{user.email}</div>
                  </div>
                  <a
                    href="https://engine.hoopculture.ca"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block px-2 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-white/10 font-medium"
                  >
                    Commissioner Engine ↗
                  </a>
                  <a
                    href={`https://scoreboard.hoopculture.ca/control${scoreboardSyncUser ? `?user=${encodeURIComponent(scoreboardSyncUser)}` : ''}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block px-2 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-white/10 font-medium"
                  >
                    Scoreboard Control ↗
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full px-2 py-1.5 rounded-lg text-xs text-rose-300 hover:bg-rose-950/60 font-semibold flex items-center gap-1.5"
                  >
                    <LogOut size={12} />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
