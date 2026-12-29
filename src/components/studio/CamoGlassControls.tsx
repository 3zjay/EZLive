'use client';

import React from 'react';
import Link from 'next/link';
import {
  Video,
  Mic,
  Layers,
  SlidersHorizontal,
  LayoutGrid,
  Radio,
  Monitor,
  Settings,
  Maximize2,
  Palette,
  Zap,
  Cloud,
  MapPin,
  Activity,
  ExternalLink,
  LogIn,
  LogOut,
  Download,
  UserPlus,
  Check,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { RecordingState } from '@/services/recorder';
import { StreamDestinations } from '@/types/streamlabs';

export type CamoPanelTab = 'camera' | 'audio' | 'layers' | 'adjust' | 'scenes';

const GLASS_SURFACE =
  'bg-white/[0.11] hover:bg-white/[0.17] backdrop-blur-2xl border border-white/[0.18] shadow-[0_8px_28px_rgba(0,0,0,0.45)]';

function formatRecDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

interface CamoActionButtonsProps {
  layout: 'portrait-top' | 'landscape-float';
  isStreaming: boolean;
  isScoreboardConnected: boolean;
  recordingState: RecordingState;
  relayStats?: { connected: boolean; mbSent: string; status: string };
  isPopoverOpen: boolean;
  isScoreboardActive: boolean;
  onToggleRecording: () => void;
  onToggleStreaming: () => void;
  onOpenScoreboardTab: () => void;
  onTogglePopover: () => void;
}

export const CamoActionButtons: React.FC<CamoActionButtonsProps> = ({
  layout,
  isStreaming,
  isScoreboardConnected,
  recordingState,
  relayStats,
  isPopoverOpen,
  isScoreboardActive,
  onToggleRecording,
  onToggleStreaming,
  onOpenScoreboardTab,
  onTogglePopover,
}) => {
  const recordBtn = (
    <button
      type="button"
      onClick={onToggleRecording}
      className={`relative h-11 rounded-full flex items-center justify-center transition active:scale-95 ${
        recordingState.isRecording
          ? 'px-3 gap-1.5 bg-rose-600/90 border border-rose-400/70 text-white shadow-[0_8px_28px_rgba(225,29,72,0.45)]'
          : `w-11 text-white ${GLASS_SURFACE}`
      }`}
      title={recordingState.isRecording ? 'Stop Recording' : 'Record Local MP4'}
      aria-label={recordingState.isRecording ? 'Stop recording' : 'Start recording'}
    >
      {/* Concentric record glyph matching Camo Studio */}
      <span
        className={`w-[22px] h-[22px] rounded-full border-2 flex items-center justify-center shrink-0 ${
          recordingState.isRecording ? 'border-white' : 'border-white/95'
        }`}
      >
        <span
          className={`w-2.5 h-2.5 rounded-full ${
            recordingState.isRecording ? 'bg-white animate-pulse' : 'bg-white'
          }`}
        />
      </span>
      {recordingState.isRecording && (
        <span className="font-mono text-[11px] font-bold leading-none">
          {formatRecDuration(recordingState.durationSeconds)}
        </span>
      )}
      {!recordingState.isRecording && recordingState.recordedBytes > 0 && (
        <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0b0a0e]" />
      )}
    </button>
  );

  const liveBtn = (
    <button
      type="button"
      onClick={onToggleStreaming}
      className={`relative h-11 rounded-full flex items-center justify-center transition active:scale-95 ${
        isStreaming
          ? 'px-3 gap-1.5 bg-[#e8430a] border border-[#ff8555]/70 text-white shadow-[0_8px_28px_rgba(232,67,10,0.55)] animate-pulse'
          : `w-11 text-white ${GLASS_SURFACE}`
      }`}
      title={isStreaming ? 'End Live Broadcast' : 'Go Live'}
      aria-label={isStreaming ? 'End live broadcast' : 'Go live'}
    >
      <Radio size={20} strokeWidth={2} />
      {isStreaming && (
        <span className="font-mono text-[10px] font-black uppercase leading-none">
          {relayStats && parseFloat(relayStats.mbSent) > 0 ? `${relayStats.mbSent}M` : 'LIVE'}
        </span>
      )}
    </button>
  );

  const groupedPill = (
    <div
      className={`h-11 rounded-full px-1 flex items-center gap-0.5 ${GLASS_SURFACE}`}
    >
      <button
        type="button"
        onClick={onOpenScoreboardTab}
        className={`w-9 h-9 rounded-full flex items-center justify-center transition active:scale-95 ${
          isScoreboardActive ? 'bg-white/20 text-[#ff6b1a]' : 'text-white/90 hover:text-white hover:bg-white/10'
        }`}
        title="Scoreboard & Layers"
        aria-label="Open Scoreboard and Layers"
      >
        <Monitor size={18} strokeWidth={1.9} />
      </button>
      <button
        type="button"
        onClick={onTogglePopover}
        className={`w-9 h-9 rounded-full flex items-center justify-center transition active:scale-95 ${
          isPopoverOpen ? 'bg-white/20 text-[#ff6b1a]' : 'text-white/90 hover:text-white hover:bg-white/10'
        }`}
        title="Studio Menu & Settings"
        aria-label="Open Studio Menu"
      >
        <Settings size={18} strokeWidth={1.9} />
      </button>
    </div>
  );

  const emblemBtn = (
    <Link
      href="/"
      className={`relative w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition active:scale-95 ${GLASS_SURFACE}`}
      title="Hoop Culture Home"
      aria-label="Hoop Culture Home"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/hoop-culture-logo2.png" alt="Hoop Culture" className="w-6 h-6 object-contain" />
      <span
        className={`absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-[#0b0a0e] ${
          isStreaming
            ? 'bg-rose-500 animate-pulse'
            : isScoreboardConnected
              ? 'bg-emerald-400'
              : 'bg-amber-400'
        }`}
      />
    </Link>
  );

  if (layout === 'portrait-top') {
    return (
      <div
        className="w-full shrink-0 flex items-center justify-between gap-2 px-3 pb-2 z-40 select-none"
        style={{
          paddingTop: 'calc(0.5rem + env(safe-area-inset-top))',
          paddingLeft: 'calc(0.75rem + env(safe-area-inset-left))',
          paddingRight: 'calc(0.75rem + env(safe-area-inset-right))',
        }}
      >
        {emblemBtn}
        <div className="flex items-center gap-2 shrink-0">
          {recordBtn}
          {liveBtn}
          {groupedPill}
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed z-40 flex items-center gap-2 select-none"
      style={{
        top: 'calc(0.65rem + env(safe-area-inset-top))',
        right: 'calc(0.75rem + env(safe-area-inset-right))',
      }}
    >
      {emblemBtn}
      {recordBtn}
      {liveBtn}
      {groupedPill}
    </div>
  );
};

interface CamoDockCapsuleProps {
  orientation: 'horizontal' | 'vertical';
  activeTab: CamoPanelTab | null;
  onSelectTab: (tab: CamoPanelTab) => void;
}

const DOCK_ITEMS: { id: Exclude<CamoPanelTab, 'scenes'>; label: string; icon: React.ReactNode }[] = [
  { id: 'camera', label: 'Camera', icon: <Video size={20} strokeWidth={1.9} /> },
  { id: 'audio', label: 'Audio', icon: <Mic size={20} strokeWidth={1.9} /> },
  { id: 'layers', label: 'Scoreboard & Layers', icon: <Layers size={20} strokeWidth={1.9} /> },
  { id: 'adjust', label: 'Brand & Overlays', icon: <SlidersHorizontal size={20} strokeWidth={1.9} /> },
];

export const CamoDockCapsule: React.FC<CamoDockCapsuleProps> = ({
  orientation,
  activeTab,
  onSelectTab,
}) => {
  const isHorizontal = orientation === 'horizontal';

  const dockContent = (
    <>
      {/* Main 4-Icon Liquid Glass Capsule (no text labels, matching Camo Studio exactly) */}
      <div
        className={`pointer-events-auto rounded-full bg-white/[0.11] backdrop-blur-2xl border border-white/[0.18] shadow-[0_12px_36px_rgba(0,0,0,0.55)] flex items-center ${
          isHorizontal ? 'h-[54px] px-1.5 gap-1' : 'w-12 py-1.5 flex-col gap-1'
        }`}
      >
        {DOCK_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`${
                isHorizontal ? 'w-[54px] h-[42px]' : 'w-9 h-10'
              } rounded-full flex items-center justify-center transition active:scale-95 ${
                isActive
                  ? 'bg-white/[0.16] text-[#ff6b1a] shadow-inner'
                  : 'text-white/90 hover:text-white hover:bg-white/[0.08]'
              }`}
              title={item.label}
              aria-label={item.label}
            >
              {item.icon}
            </button>
          );
        })}
      </div>

      {/* Separate Circular Scenes Gallery Button (4 squares) */}
      <button
        type="button"
        onClick={() => onSelectTab('scenes')}
        className={`pointer-events-auto ${
          isHorizontal ? 'w-[54px] h-[54px]' : 'w-12 h-12'
        } rounded-full backdrop-blur-2xl border shadow-[0_12px_36px_rgba(0,0,0,0.55)] flex items-center justify-center transition active:scale-95 ${
          activeTab === 'scenes'
            ? 'bg-[#e8430a]/25 border-[#ff6b1a]/70 text-[#ff6b1a]'
            : 'bg-white/[0.11] hover:bg-white/[0.17] border-white/[0.18] text-white'
        }`}
        title="Scenes Gallery"
        aria-label="Scenes Gallery"
      >
        <LayoutGrid size={20} strokeWidth={1.9} />
      </button>
    </>
  );

  if (isHorizontal) {
    return (
      <div
        className="fixed inset-x-0 z-40 flex items-center justify-center gap-3 pointer-events-none select-none"
        style={{
          bottom: 'calc(0.75rem + env(safe-area-inset-bottom))',
        }}
      >
        {dockContent}
      </div>
    );
  }

  return (
    <div
      className="fixed top-1/2 -translate-y-1/2 z-40 flex flex-col items-center gap-2.5 pointer-events-none select-none"
      style={{
        left: 'calc(0.65rem + env(safe-area-inset-left))',
      }}
    >
      {dockContent}
    </div>
  );
};

interface CamoSettingsPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  assignedCourt: string;
  courtOptions: string[];
  isScoreboardConnected: boolean;
  scoreboardSyncUser?: string;
  destinations: StreamDestinations;
  recordingState: RecordingState;
  onToggleFullscreen: () => void;
  onOpenScenesGallery: () => void;
  onOpenBrandPanel: () => void;
  onTriggerInstantReplay: () => void;
  onOpenPlatforms: () => void;
  onUpdateAssignedCourt: (court: string) => void;
  onOpenGuestInvite: () => void;
  onDownloadRecording: () => void;
  onOpenSettingsModal: () => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
}

export const CamoSettingsPopover: React.FC<CamoSettingsPopoverProps> = ({
  isOpen,
  onClose,
  user,
  assignedCourt,
  courtOptions,
  isScoreboardConnected,
  scoreboardSyncUser,
  destinations,
  recordingState,
  onToggleFullscreen,
  onOpenScenesGallery,
  onOpenBrandPanel,
  onTriggerInstantReplay,
  onOpenPlatforms,
  onUpdateAssignedCourt,
  onOpenGuestInvite,
  onDownloadRecording,
  onOpenSettingsModal,
  onOpenAuthModal,
  onSignOut,
}) => {
  if (!isOpen) return null;

  const hasPlatform = Boolean(
    destinations.facebook.pageName || destinations.facebook.enabled || destinations.youtube.streamKey
  );
  const shortCourt = assignedCourt.split('—')[0].trim();

  const rowCls =
    'w-full px-4 py-2.5 flex items-center gap-3 text-[13px] font-medium text-white/95 hover:bg-white/[0.10] active:bg-white/[0.16] transition text-left';

  const cycleCourt = () => {
    const idx = courtOptions.indexOf(assignedCourt);
    const next = courtOptions[(idx + 1) % courtOptions.length] || courtOptions[0];
    onUpdateAssignedCourt(next);
  };

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div
        className="fixed z-50 w-[244px] max-h-[calc(100dvh-5.5rem)] overflow-y-auto no-scrollbar rounded-[24px] bg-[#1a1820]/75 backdrop-blur-2xl border border-white/20 shadow-[0_24px_64px_rgba(0,0,0,0.65)] py-1.5 text-white select-none"
        style={{
          top: 'calc(3.85rem + env(safe-area-inset-top))',
          right: 'calc(0.75rem + env(safe-area-inset-right))',
        }}
      >
        <button
          type="button"
          onClick={() => {
            onToggleFullscreen();
            onClose();
          }}
          className={rowCls}
        >
          <Maximize2 size={16} className="text-white/80 shrink-0" />
          <span>Full Screen</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenScenesGallery();
            onClose();
          }}
          className={rowCls}
        >
          <LayoutGrid size={16} className="text-white/80 shrink-0" />
          <span>Gallery</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenBrandPanel();
            onClose();
          }}
          className={rowCls}
        >
          <Palette size={16} className="text-white/80 shrink-0" />
          <span>Brand &amp; Watermark</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onTriggerInstantReplay();
            onClose();
          }}
          className={rowCls}
        >
          <Zap size={16} className="text-amber-300 shrink-0" />
          <span>10s Instant Replay</span>
        </button>

        <div className="my-1 border-t border-white/10" />

        <button
          type="button"
          onClick={() => {
            onOpenPlatforms();
            onClose();
          }}
          className={rowCls}
        >
          <Cloud size={16} className="text-sky-300 shrink-0" />
          <span className="flex-1">Platforms</span>
          <span className={`w-2 h-2 rounded-full ${hasPlatform ? 'bg-emerald-400' : 'bg-amber-400'}`} />
        </button>

        <button type="button" onClick={cycleCourt} className={rowCls}>
          <MapPin size={16} className="text-[#ff6b1a] shrink-0" />
          <span className="flex-1 truncate">{shortCourt}</span>
          <Check size={14} className="text-white/50 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenSettingsModal();
            onClose();
          }}
          className={rowCls}
        >
          <Activity size={16} className={isScoreboardConnected ? 'text-emerald-400 shrink-0' : 'text-amber-400 shrink-0'} />
          <span className="flex-1 truncate">
            {isScoreboardConnected
              ? scoreboardSyncUser
                ? scoreboardSyncUser.split('@')[0]
                : 'Synced'
              : 'Pair Scoreboard'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenGuestInvite();
            onClose();
          }}
          className={rowCls}
        >
          <UserPlus size={16} className="text-white/80 shrink-0" />
          <span>Invite Guest</span>
        </button>

        {!recordingState.isRecording && recordingState.recordedBytes > 0 && (
          <button
            type="button"
            onClick={() => {
              onDownloadRecording();
              onClose();
            }}
            className={`${rowCls} text-emerald-300`}
          >
            <Download size={16} className="shrink-0" />
            <span>Save MP4 Recording</span>
          </button>
        )}

        <div className="my-1 border-t border-white/10" />

        <a
          href="https://engine.hoopculture.ca"
          target="_blank"
          rel="noopener noreferrer"
          className={rowCls}
        >
          <ExternalLink size={15} className="text-white/70 shrink-0" />
          <span>Commissioner Engine</span>
        </a>

        <a
          href={`https://scoreboard.hoopculture.ca/control${scoreboardSyncUser ? `?user=${encodeURIComponent(scoreboardSyncUser)}` : ''}`}
          target="_blank"
          rel="noopener noreferrer"
          className={rowCls}
        >
          <ExternalLink size={15} className="text-white/70 shrink-0" />
          <span>Scoreboard Control</span>
        </a>

        <div className="my-1 border-t border-white/10" />

        {user ? (
          <button
            type="button"
            onClick={() => {
              onSignOut();
              onClose();
            }}
            className={`${rowCls} text-rose-300`}
          >
            <LogOut size={16} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <div>Sign Out</div>
              <div className="text-[10px] font-mono text-white/50 truncate">{user.email}</div>
            </div>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onOpenAuthModal();
              onClose();
            }}
            className={rowCls}
          >
            <LogIn size={16} className="text-[#ff6b1a] shrink-0" />
            <span>Sign In</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            onOpenSettingsModal();
            onClose();
          }}
          className={rowCls}
        >
          <Settings size={16} className="text-white/80 shrink-0" />
          <span>Settings</span>
        </button>
      </div>
    </>
  );
};
