'use client';

import React, { useRef, useState } from 'react';
import {
  Camera,
  Tv,
  Layers,
  Palette,
  Sliders,
  MoreHorizontal,
  RotateCcw,
  RefreshCw,
  Monitor,
  Flashlight,
  FlipHorizontal,
  Plus,
  Trash2,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  ArrowUp,
  ArrowDown,
  Settings2,
  ExternalLink,
  Upload,
  Mic,
  MicOff,
  Zap,
  Cloud,
  Settings,
  Download,
  LogIn,
  LogOut,
  Check,
  MapPin,
  MessageSquare,
  Scroll,
  Send,
  Globe,
  Film,
  Image as ImageIcon,
  Type,
  Square,
  UserPlus,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { Scene, SourceType, TransitionType } from '@/types/broadcast';
import {
  BrandKit,
  ChatMessage,
  NewsTickerConfig,
  StreamDestinations,
  StreamlabsBanner,
} from '@/types/streamlabs';
import { ProCameraCapabilities, ProCameraSettings } from '@/components/studio/PreviewStage';
import { RecordingState } from '@/services/recorder';
import { resolveScoreboardSessionUser } from '@/services/scoreboardSync';
import { APP_VERSION } from '@/constants/version';

export type CamoInspectorTab = 'camera' | 'scoreboard' | 'layers' | 'brand' | 'audio' | 'more';

const DEFAULT_HOOP_CULTURE_LOGO = '/hoop-culture-logo2.png';
const DEFAULT_PRIMARY_COLOR = '#e8430a';
const DEFAULT_ACCENT_COLOR = '#ff6b1a';

function normalizeBrandLogoUrl(url?: string): string {
  const raw = (url || '').trim();
  if (!raw) return '';
  const pathOnly = raw.split('?')[0].toLowerCase();
  if (pathOnly === '/icon.svg' || pathOnly === 'icon.svg' || pathOnly.startsWith('/ezlive')) {
    return DEFAULT_HOOP_CULTURE_LOGO;
  }
  return raw;
}

const SOURCE_TYPES: { type: SourceType; label: string; icon: React.ReactNode }[] = [
  { type: 'camera', label: 'Camera Feed', icon: <Camera size={13} className="text-emerald-400" /> },
  { type: 'browser_url', label: 'Browser Overlay', icon: <Globe size={13} className="text-sky-400" /> },
  { type: 'scoreboard', label: 'Scoreboard HUD', icon: <Tv size={13} className="text-[#ff6b1a]" /> },
  { type: 'video_media', label: 'Video / MP4', icon: <Film size={13} className="text-amber-400" /> },
  { type: 'image', label: 'Image / Logo', icon: <ImageIcon size={13} className="text-pink-400" /> },
  { type: 'text', label: 'Text / Banner', icon: <Type size={13} className="text-purple-400" /> },
  { type: 'color_solid', label: 'Color Plate', icon: <Square size={13} className="text-slate-300" /> },
];

interface CamoInspectorProps {
  activeTab: CamoInspectorTab;
  onSelectTab: (tab: CamoInspectorTab) => void;
  hideTabBar?: boolean;
  twoColumnCards?: boolean;

  // Camera
  hasCamera: boolean;
  isScreenSharing: boolean;
  videoDevices: MediaDeviceInfo[];
  audioDevices: MediaDeviceInfo[];
  selectedVideoDeviceId: string;
  selectedAudioDeviceId: string;
  onSelectVideoDevice: (id: string) => void;
  onSelectAudioDevice: (id: string) => void;
  onRetryCamera: () => void;
  onFlipCamera: () => void;
  onToggleScreenShare: () => void;
  cameraCapabilities: ProCameraCapabilities;
  proCameraSettings: ProCameraSettings;
  onUpdateProCamera: (partial: Partial<ProCameraSettings>) => void;
  onSelectCameraResolution: (preset: '720p30' | '1080p30' | '1080p60') => void;

  // Scores
  sessionUser?: string;

  // Layers & Transitions
  scenes: Scene[];
  activeSceneId: string;
  selectedSourceId: string | null;
  onAddScene: (name: string) => void;
  onDuplicateScene: (id: string) => void;
  onDeleteScene: (id: string) => void;
  onSelectSource: (id: string | null) => void;
  onAddSource: (type: SourceType) => void;
  onDeleteSource: (id: string) => void;
  onToggleSourceVisibility: (id: string) => void;
  onToggleSourceLock: (id: string) => void;
  onMoveSourceOrder: (id: string, dir: 'up' | 'down') => void;
  onOpenSourceProperties: (id: string) => void;
  transitionType: TransitionType;
  transitionDurationMs: number;
  onChangeTransitionType: (t: TransitionType) => void;
  onChangeTransitionDuration: (ms: number) => void;
  onTriggerTransition: () => void;

  // Brand Kit
  brandKit: BrandKit;
  onUpdateBrandKit: (kit: BrandKit) => void;

  // Audio & Replay
  audioLevel: number;
  micVolume: number;
  micMuted: boolean;
  onChangeMicVolume: (v: number) => void;
  onToggleMicMute: () => void;
  onTriggerInstantReplay: () => void;

  // More / Account / Chat / Ticker / Suite
  user: User | null;
  assignedCourt: string;
  courtOptions: string[];
  destinations: StreamDestinations;
  recordingState: RecordingState;
  chatMessages: ChatMessage[];
  highlightedChat: ChatMessage | null;
  onHighlightChat: (msg: ChatMessage | null) => void;
  onSendChatMessage: (text: string) => void;
  tickerConfig: NewsTickerConfig;
  onUpdateTicker: (config: NewsTickerConfig) => void;
  activeBanner: StreamlabsBanner | null;
  onToggleBanner: (banner: StreamlabsBanner | null) => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  onUpdateAssignedCourt: (court: string) => void;
  onOpenPlatforms: () => void;
  onOpenSettings: () => void;
  onOpenGuestInvite: () => void;
  onDownloadRecording: () => void;
}

const CAMO_TABS: { id: CamoInspectorTab; label: string; icon: React.ReactNode }[] = [
  { id: 'camera', label: 'Cam', icon: <Camera size={14} /> },
  { id: 'scoreboard', label: 'Scores', icon: <Tv size={14} /> },
  { id: 'layers', label: 'Layers', icon: <Layers size={14} /> },
  { id: 'brand', label: 'Brand', icon: <Palette size={14} /> },
  { id: 'audio', label: 'Audio', icon: <Sliders size={14} /> },
  { id: 'more', label: 'More', icon: <MoreHorizontal size={14} /> },
];

export const CamoInspector: React.FC<CamoInspectorProps> = (props) => {
  const {
    activeTab,
    onSelectTab,
    hideTabBar = false,
    twoColumnCards = false,
    hasCamera,
    isScreenSharing,
    videoDevices,
    audioDevices,
    selectedVideoDeviceId,
    selectedAudioDeviceId,
    onSelectVideoDevice,
    onSelectAudioDevice,
    onRetryCamera,
    onFlipCamera,
    onToggleScreenShare,
    cameraCapabilities,
    proCameraSettings,
    onUpdateProCamera,
    onSelectCameraResolution,
    sessionUser,
    scenes,
    activeSceneId,
    selectedSourceId,
    onAddScene,
    onDuplicateScene,
    onDeleteScene,
    onSelectSource,
    onAddSource,
    onDeleteSource,
    onToggleSourceVisibility,
    onToggleSourceLock,
    onMoveSourceOrder,
    onOpenSourceProperties,
    transitionType,
    transitionDurationMs,
    onChangeTransitionType,
    onChangeTransitionDuration,
    onTriggerTransition,
    brandKit,
    onUpdateBrandKit,
    audioLevel,
    micVolume,
    micMuted,
    onChangeMicVolume,
    onToggleMicMute,
    onTriggerInstantReplay,
    user,
    assignedCourt,
    courtOptions,
    destinations,
    recordingState,
    chatMessages,
    highlightedChat,
    onHighlightChat,
    onSendChatMessage,
    tickerConfig,
    onUpdateTicker,
    activeBanner,
    onToggleBanner,
    onOpenAuthModal,
    onSignOut,
    onUpdateAssignedCourt,
    onOpenPlatforms,
    onOpenSettings,
    onOpenGuestInvite,
    onDownloadRecording,
  } = props;

  const [scoreboardSubMode, setScoreboardSubMode] = useState<'control' | 'shotclock' | 'camera'>('control');
  const [showAddLayerMenu, setShowAddLayerMenu] = useState(false);
  const [isProcessingLogo, setIsProcessingLogo] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [bannerTitle, setBannerTitle] = useState('HOOP CULTURE CHAMPIONSHIPS');
  const [bannerSubtitle, setBannerSubtitle] = useState('LIVE COURTSIDE BROADCAST');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeScene = scenes.find((s) => s.id === activeSceneId) || scenes[0];
  const sortedSources = [...(activeScene?.sources || [])].sort((a, b) => b.zIndex - a.zIndex);

  const activeScoreUser =
    resolveScoreboardSessionUser(
      sessionUser,
      typeof window !== 'undefined' ? localStorage.getItem('hc_session_user') : null
    ) || 'default';

  const embeddedBoardUrl =
    scoreboardSubMode === 'camera'
      ? `/overlays/camera.html?user=${encodeURIComponent(activeScoreUser)}`
      : `/overlays/${scoreboardSubMode}.html?user=${encodeURIComponent(activeScoreUser)}&embed=1`;

  const isLogoEnabled = brandKit.logoEnabled !== false;
  const effectiveLogoUrl = normalizeBrandLogoUrl(brandKit.logoUrl);
  const logoOpacity = Math.min(1, Math.max(0.2, brandKit.logoOpacity ?? 0.92));
  const logoWidth = Math.min(280, Math.max(60, brandKit.logoWidth || 140));

  const gridClass = twoColumnCards
    ? 'grid grid-cols-1 md:grid-cols-2 gap-3 content-start'
    : 'flex flex-col gap-3';

  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|gif|svg|avif)$/i.test(file.name)) {
      setLogoUploadError('Please select a PNG, JPG, WebP, or SVG image.');
      return;
    }
    setLogoUploadError(null);
    setIsProcessingLogo(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 500;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const ctx = c.getContext('2d');
          if (!ctx) throw new Error('Canvas unavailable');
          ctx.drawImage(img, 0, 0, w, h);
          const pngUrl = c.toDataURL('image/png');
          onUpdateBrandKit({ ...brandKit, logoUrl: pngUrl, logoEnabled: true });
        } catch {
          setLogoUploadError('Could not process that logo image.');
        } finally {
          setIsProcessingLogo(false);
        }
      };
      img.onerror = () => {
        setIsProcessingLogo(false);
        setLogoUploadError('Could not decode the selected image.');
      };
      img.src = String(reader.result || '');
    };
    reader.onerror = () => {
      setIsProcessingLogo(false);
      setLogoUploadError('Could not read the selected file.');
    };
    reader.readAsDataURL(file);
  };

  const cardCls = 'rounded-xl bg-[#171514] border border-white/10 p-3 space-y-2.5';
  const labelCls = 'text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400';

  return (
    <div className="w-full h-full flex flex-col bg-[#100e0d] text-slate-200 select-none overflow-hidden text-xs">
      {/* Unified Camo Segmented Inspector Tab Bar */}
      {!hideTabBar && (
        <div className="shrink-0 p-2 pb-1.5 border-b border-white/10 bg-[#0d0b0a]">
          <div className="grid grid-cols-6 gap-1 bg-[#171514] p-1 rounded-xl border border-white/5">
            {CAMO_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`min-h-[42px] rounded-lg flex flex-col items-center justify-center gap-0.5 text-[9px] font-bold transition active:scale-95 ${
                    active
                      ? 'bg-[#2a2522] text-white shadow-sm ring-1 ring-[#e8430a]/60'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className={active ? 'text-[#ff6b1a]' : ''}>{tab.icon}</span>
                  <span className="leading-none">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Content Area */}
      {activeTab === 'scoreboard' ? (
        <div className="flex-1 min-h-0 flex flex-col p-2 gap-1.5 overflow-hidden">
          <div className="flex items-center justify-between gap-1.5 shrink-0">
            <div className="flex items-center gap-1 bg-[#171514] border border-white/10 p-0.5 rounded-lg flex-1">
              {(
                [
                  { id: 'control', label: 'Control' },
                  { id: 'shotclock', label: 'Shot Clock' },
                  { id: 'camera', label: 'AI Cam' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setScoreboardSubMode(m.id)}
                  className={`flex-1 min-h-[28px] rounded-md text-[10px] font-bold transition ${
                    scoreboardSubMode === m.id
                      ? 'bg-[#e8430a] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <a
              href={`/overlays/${scoreboardSubMode}.html?user=${encodeURIComponent(activeScoreUser)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-8 h-8 rounded-lg bg-[#171514] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center shrink-0"
              title="Open Scoreboard in new tab"
            >
              <ExternalLink size={13} />
            </a>
          </div>
          <div className="flex-1 min-h-0 rounded-xl overflow-hidden border border-white/10 bg-[#080605]">
            <iframe
              key={embeddedBoardUrl}
              src={embeddedBoardUrl}
              className="w-full h-full border-0 bg-[#080605]"
              title="Hoop Culture Scoreboard Controller"
              allow="camera; microphone; autoplay"
            />
          </div>
        </div>
      ) : (
        <div className={`flex-1 min-h-0 overflow-y-auto p-3 ${gridClass}`}>
          {/* TAB 1: CAMERA (Camo Studio Signature Panel) */}
          {activeTab === 'camera' && (
            <>
              <div className={cardCls}>
                <div className="flex items-center justify-between">
                  <span className={labelCls}>Video Input</span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                      hasCamera
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {hasCamera ? 'Active' : 'No Cam'}
                  </span>
                </div>
                <select
                  value={selectedVideoDeviceId}
                  onChange={(e) => onSelectVideoDevice(e.target.value)}
                  className="w-full bg-[#0d0b0a] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white font-medium focus:outline-none focus:border-[#e8430a]"
                >
                  <option value="">Default Rear Court Camera</option>
                  {videoDevices.map((dev, idx) => (
                    <option key={dev.deviceId || idx} value={dev.deviceId}>
                      {dev.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={onFlipCamera}
                    className="min-h-[36px] rounded-lg bg-[#0d0b0a] hover:bg-white/5 border border-white/10 text-slate-200 font-semibold flex items-center justify-center gap-1"
                  >
                    <RotateCcw size={13} className="text-[#ff6b1a]" />
                    <span>Flip</span>
                  </button>
                  <button
                    type="button"
                    onClick={onRetryCamera}
                    className="min-h-[36px] rounded-lg bg-[#0d0b0a] hover:bg-white/5 border border-white/10 text-slate-200 font-semibold flex items-center justify-center gap-1"
                  >
                    <RefreshCw size={13} className="text-sky-400" />
                    <span>Sync</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleScreenShare}
                    className={`min-h-[36px] rounded-lg border font-semibold flex items-center justify-center gap-1 ${
                      isScreenSharing
                        ? 'bg-sky-600 border-sky-400 text-white'
                        : 'bg-[#0d0b0a] hover:bg-white/5 border-white/10 text-slate-200'
                    }`}
                  >
                    <Monitor size={13} />
                    <span>Share</span>
                  </button>
                </div>
                <div className="space-y-1">
                  <span className={labelCls}>Resolution</span>
                  <div className="grid grid-cols-3 gap-1 bg-[#0d0b0a] p-0.5 rounded-lg border border-white/10">
                    {(['720p30', '1080p30', '1080p60'] as const).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onSelectCameraResolution(preset)}
                        className={`min-h-[30px] rounded-md text-[10px] font-bold transition ${
                          proCameraSettings.resolutionPreset === preset
                            ? 'bg-[#e8430a] text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className={cardCls}>
                <div className="flex items-center justify-between">
                  <span className={labelCls}>Zoom & Framing</span>
                  <span className="font-mono text-[11px] font-bold text-[#ff6b1a]">
                    {proCameraSettings.zoom.toFixed(1)}x
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1 bg-[#0d0b0a] p-0.5 rounded-lg border border-white/10">
                  {[1, 2, 3, 5].map((z) => (
                    <button
                      key={z}
                      type="button"
                      onClick={() =>
                        onUpdateProCamera({ zoom: z, ...(z === 1 ? { panX: 0, panY: 0 } : {}) })
                      }
                      className={`min-h-[30px] rounded-md text-[11px] font-bold transition ${
                        Math.abs(proCameraSettings.zoom - z) < 0.2
                          ? 'bg-[#e8430a] text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {z}x
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  step={0.1}
                  value={proCameraSettings.zoom}
                  onChange={(e) => onUpdateProCamera({ zoom: parseFloat(e.target.value) })}
                  className="camo-slider"
                />
                {proCameraSettings.zoom > 1.05 && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                        <span>Pan X</span>
                        <span className="font-mono">{proCameraSettings.panX}%</span>
                      </div>
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        value={proCameraSettings.panX}
                        onChange={(e) => onUpdateProCamera({ panX: Number(e.target.value) })}
                        className="camo-slider"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                        <span>Pan Y</span>
                        <span className="font-mono">{proCameraSettings.panY}%</span>
                      </div>
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        value={proCameraSettings.panY}
                        onChange={(e) => onUpdateProCamera({ panY: Number(e.target.value) })}
                        className="camo-slider"
                      />
                    </div>
                  </div>
                )}
                <div className="flex gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onUpdateProCamera({ mirror: !proCameraSettings.mirror })}
                    className={`flex-1 min-h-[34px] rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 ${
                      proCameraSettings.mirror
                        ? 'bg-[#e8430a]/20 border-[#e8430a] text-[#ff6b1a]'
                        : 'bg-[#0d0b0a] border-white/10 text-slate-300'
                    }`}
                  >
                    <FlipHorizontal size={13} />
                    <span>Mirror</span>
                  </button>
                  {cameraCapabilities.torchSupported && (
                    <button
                      type="button"
                      onClick={() => onUpdateProCamera({ torch: !proCameraSettings.torch })}
                      className={`flex-1 min-h-[34px] rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 ${
                        proCameraSettings.torch
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-[#0d0b0a] border-white/10 text-slate-300'
                      }`}
                    >
                      <Flashlight size={13} />
                      <span>Light</span>
                    </button>
                  )}
                </div>
              </div>

              <div className={`${cardCls} ${twoColumnCards ? 'md:col-span-2' : ''}`}>
                <div className="flex items-center justify-between">
                  <span className={labelCls}>Image & Color</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProCamera({
                        brightness: 100,
                        contrast: 100,
                        saturation: 100,
                        exposureCompensation: 0,
                      })
                    }
                    className="text-[10px] font-bold text-[#ff6b1a] hover:underline"
                  >
                    Reset
                  </button>
                </div>
                <div className="space-y-2.5">
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                      <span>Brightness</span>
                      <span className="font-mono text-white">{proCameraSettings.brightness}%</span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={140}
                      value={proCameraSettings.brightness}
                      onChange={(e) => onUpdateProCamera({ brightness: Number(e.target.value) })}
                      className="camo-slider"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                      <span>Contrast</span>
                      <span className="font-mono text-white">{proCameraSettings.contrast}%</span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={140}
                      value={proCameraSettings.contrast}
                      onChange={(e) => onUpdateProCamera({ contrast: Number(e.target.value) })}
                      className="camo-slider"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                      <span>Saturation</span>
                      <span className="font-mono text-white">{proCameraSettings.saturation}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={160}
                      value={proCameraSettings.saturation}
                      onChange={(e) => onUpdateProCamera({ saturation: Number(e.target.value) })}
                      className="camo-slider"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                      <span>Exposure EV</span>
                      <span className="font-mono text-white">
                        {proCameraSettings.exposureCompensation >= 0 ? '+' : ''}
                        {proCameraSettings.exposureCompensation.toFixed(1)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={cameraCapabilities.exposureCompMin}
                      max={cameraCapabilities.exposureCompMax}
                      step={0.1}
                      value={proCameraSettings.exposureCompensation}
                      onChange={(e) =>
                        onUpdateProCamera({ exposureCompensation: parseFloat(e.target.value) })
                      }
                      className="camo-slider"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* TAB 2: LAYERS & TRANSITIONS */}
          {activeTab === 'layers' && (
            <>
              <div className={cardCls}>
                <div className="flex items-center justify-between">
                  <span className={labelCls}>Scene Layers ({sortedSources.length})</span>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowAddLayerMenu((v) => !v)}
                      className="px-2 py-1 rounded-lg bg-[#e8430a] hover:bg-[#ff5a1f] text-white text-[10px] font-bold flex items-center gap-1"
                    >
                      <Plus size={12} />
                      <span>Add</span>
                    </button>
                    {showAddLayerMenu && (
                      <div className="absolute right-0 top-8 w-44 bg-[#1d1a18] border border-white/15 rounded-xl shadow-2xl py-1 z-30">
                        {SOURCE_TYPES.map((st) => (
                          <button
                            key={st.type}
                            type="button"
                            onClick={() => {
                              onAddSource(st.type);
                              setShowAddLayerMenu(false);
                            }}
                            className="w-full px-3 py-2 text-left text-[11px] font-medium text-slate-200 hover:bg-white/10 flex items-center gap-2"
                          >
                            {st.icon}
                            <span>{st.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  {sortedSources.map((src) => {
                    const selected = src.id === selectedSourceId;
                    return (
                      <div
                        key={src.id}
                        onClick={() => onSelectSource(selected ? null : src.id)}
                        className={`p-2 rounded-lg border flex items-center justify-between gap-1.5 cursor-pointer transition ${
                          selected
                            ? 'bg-[#e8430a]/15 border-[#e8430a]/60 text-white'
                            : 'bg-[#0d0b0a] border-white/5 text-slate-300 hover:border-white/15'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold truncate">{src.name}</div>
                          <div className="text-[9px] text-slate-500 uppercase font-mono">{src.type}</div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => onMoveSourceOrder(src.id, 'up')}
                            className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                            title="Move Up"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onMoveSourceOrder(src.id, 'down')}
                            className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                            title="Move Down"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleSourceVisibility(src.id)}
                            className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                            title={src.visible ? 'Hide' : 'Show'}
                          >
                            {src.visible ? <Eye size={12} /> : <EyeOff size={12} className="text-slate-600" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleSourceLock(src.id)}
                            className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                            title={src.locked ? 'Unlock' : 'Lock'}
                          >
                            {src.locked ? <Lock size={12} className="text-amber-400" /> : <Unlock size={12} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenSourceProperties(src.id)}
                            className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                            title="Layer Properties"
                          >
                            <Settings2 size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSource(src.id)}
                            className="p-1 rounded hover:bg-rose-950/70 text-slate-400 hover:text-rose-400"
                            title="Delete Layer"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className={cardCls}>
                <span className={labelCls}>Scene Transition</span>
                <div className="grid grid-cols-3 gap-1 bg-[#0d0b0a] p-0.5 rounded-lg border border-white/10">
                  {(['fade', 'slide', 'cut'] as TransitionType[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => onChangeTransitionType(t)}
                      className={`min-h-[30px] rounded-md text-[10px] font-bold uppercase transition ${
                        transitionType === t
                          ? 'bg-[#e8430a] text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                    <span>Duration</span>
                    <span className="font-mono text-white">{transitionDurationMs}ms</span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={1200}
                    step={50}
                    value={transitionDurationMs}
                    onChange={(e) => onChangeTransitionDuration(Number(e.target.value))}
                    className="camo-slider"
                  />
                </div>
                <button
                  type="button"
                  onClick={onTriggerTransition}
                  className="w-full min-h-[34px] rounded-lg bg-[#2a2522] hover:bg-[#352f2b] border border-white/10 text-white text-[11px] font-bold"
                >
                  Trigger Transition
                </button>
              </div>

              <div className={`${cardCls} ${twoColumnCards ? 'md:col-span-2' : ''}`}>
                <span className={labelCls}>Manage Active Scene</span>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAddScene(`Scene ${scenes.length + 1}`)}
                    className="min-h-[34px] rounded-lg bg-[#0d0b0a] hover:bg-white/5 border border-white/10 text-slate-200 text-[10px] font-bold flex items-center justify-center gap-1"
                  >
                    <Plus size={12} />
                    <span>New</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateScene(activeSceneId)}
                    className="min-h-[34px] rounded-lg bg-[#0d0b0a] hover:bg-white/5 border border-white/10 text-slate-200 text-[10px] font-bold flex items-center justify-center gap-1"
                  >
                    <Copy size={12} />
                    <span>Duplicate</span>
                  </button>
                  <button
                    type="button"
                    disabled={scenes.length <= 1}
                    onClick={() => onDeleteScene(activeSceneId)}
                    className="min-h-[34px] rounded-lg bg-[#0d0b0a] hover:bg-rose-950/60 border border-white/10 text-rose-300 disabled:opacity-40 text-[10px] font-bold flex items-center justify-center gap-1"
                  >
                    <Trash2 size={12} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {/* TAB 3: BRAND KIT */}
          {activeTab === 'brand' && (
            <>
              <div className={cardCls}>
                <div className="flex items-center justify-between">
                  <span className={labelCls}>Broadcast Watermark</span>
                  <button
                    type="button"
                    onClick={() => onUpdateBrandKit({ ...brandKit, logoEnabled: !isLogoEnabled })}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      isLogoEnabled
                        ? 'bg-[#e8430a]/20 border-[#e8430a]/60 text-[#ff6b1a]'
                        : 'bg-[#0d0b0a] border-white/10 text-slate-400'
                    }`}
                  >
                    {isLogoEnabled ? 'Visible' : 'Hidden'}
                  </button>
                </div>

                <div className="h-20 rounded-xl bg-[#080605] border border-white/10 flex items-center justify-center p-2">
                  {isLogoEnabled && effectiveLogoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={effectiveLogoUrl}
                      alt="Watermark Preview"
                      className="max-h-full max-w-full object-contain"
                      style={{ opacity: logoOpacity }}
                    />
                  ) : (
                    <span className="text-[10px] text-slate-500">Watermark hidden</span>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={handleLogoFileUpload}
                />
                <button
                  type="button"
                  disabled={isProcessingLogo}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[38px] rounded-lg bg-[#e8430a] hover:bg-[#ff5a1f] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <Upload size={14} />
                  <span>{isProcessingLogo ? 'Processing...' : 'Upload Custom Logo'}</span>
                </button>
                {logoUploadError && <div className="text-[10px] text-rose-400">{logoUploadError}</div>}

                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBrandKit({
                        ...brandKit,
                        logoUrl: DEFAULT_HOOP_CULTURE_LOGO,
                        logoEnabled: true,
                      })
                    }
                    className="min-h-[30px] rounded-lg bg-[#0d0b0a] border border-white/10 text-[10px] font-bold text-slate-200 hover:border-[#e8430a]/60"
                  >
                    Official
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBrandKit({
                        ...brandKit,
                        logoUrl: '/hoop-culture-logo.jpg',
                        logoEnabled: true,
                      })
                    }
                    className="min-h-[30px] rounded-lg bg-[#0d0b0a] border border-white/10 text-[10px] font-bold text-slate-200 hover:border-[#e8430a]/60"
                  >
                    Emblem
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateBrandKit({ ...brandKit, logoEnabled: false })}
                    className="min-h-[30px] rounded-lg bg-[#0d0b0a] border border-white/10 text-[10px] font-bold text-slate-400 hover:text-white"
                  >
                    Hide
                  </button>
                </div>
              </div>

              <div className={cardCls}>
                <span className={labelCls}>Position & Size</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'top-left', label: 'Top Left' },
                      { id: 'top-right', label: 'Top Right' },
                      { id: 'bottom-left', label: 'Bottom Left' },
                      { id: 'bottom-right', label: 'Bottom Right' },
                    ] as const
                  ).map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => onUpdateBrandKit({ ...brandKit, logoPosition: pos.id })}
                      className={`min-h-[32px] rounded-lg border text-[10px] font-bold transition ${
                        brandKit.logoPosition === pos.id
                          ? 'bg-[#e8430a] border-[#e8430a] text-white'
                          : 'bg-[#0d0b0a] border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                    <span>Size</span>
                    <span className="font-mono text-white">{logoWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={280}
                    value={logoWidth}
                    onChange={(e) =>
                      onUpdateBrandKit({
                        ...brandKit,
                        logoWidth: Number(e.target.value),
                        logoHeight: Math.round(Number(e.target.value) * 0.65),
                      })
                    }
                    className="camo-slider"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                    <span>Opacity</span>
                    <span className="font-mono text-white">{Math.round(logoOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={Math.round(logoOpacity * 100)}
                    onChange={(e) =>
                      onUpdateBrandKit({ ...brandKit, logoOpacity: Number(e.target.value) / 100 })
                    }
                    className="camo-slider"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400 block">Primary</span>
                    <input
                      type="color"
                      value={brandKit.primaryColor || DEFAULT_PRIMARY_COLOR}
                      onChange={(e) => onUpdateBrandKit({ ...brandKit, primaryColor: e.target.value })}
                      className="w-full h-8 rounded-lg bg-[#0d0b0a] border border-white/10 cursor-pointer"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400 block">Accent</span>
                    <input
                      type="color"
                      value={brandKit.accentColor || DEFAULT_ACCENT_COLOR}
                      onChange={(e) => onUpdateBrandKit({ ...brandKit, accentColor: e.target.value })}
                      className="w-full h-8 rounded-lg bg-[#0d0b0a] border border-white/10 cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            </>
          )}

          {/* TAB 4: AUDIO */}
          {activeTab === 'audio' && (
            <>
              <div className={cardCls}>
                <div className="flex items-center justify-between">
                  <span className={labelCls}>Court Microphone</span>
                  <button
                    type="button"
                    onClick={onToggleMicMute}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 border ${
                      micMuted
                        ? 'bg-rose-950 border-rose-500 text-rose-300'
                        : 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                    }`}
                  >
                    {micMuted ? <MicOff size={12} /> : <Mic size={12} />}
                    <span>{micMuted ? 'Muted' : 'Live'}</span>
                  </button>
                </div>

                <div className="h-2.5 w-full rounded-full bg-black overflow-hidden border border-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-75 ${
                      micMuted
                        ? 'bg-slate-700'
                        : audioLevel > 80
                          ? 'bg-rose-500'
                          : audioLevel > 50
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                    }`}
                    style={{ width: `${micMuted ? 0 : Math.min(100, audioLevel)}%` }}
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                    <span>Gain Level</span>
                    <span className="font-mono text-white">{micVolume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={150}
                    value={micVolume}
                    onChange={(e) => onChangeMicVolume(Number(e.target.value))}
                    className="camo-slider"
                  />
                </div>

                <select
                  value={selectedAudioDeviceId}
                  onChange={(e) => onSelectAudioDevice(e.target.value)}
                  className="w-full bg-[#0d0b0a] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white font-medium focus:outline-none focus:border-[#e8430a]"
                >
                  <option value="">Default Microphone</option>
                  {audioDevices.map((dev, idx) => (
                    <option key={dev.deviceId || idx} value={dev.deviceId}>
                      {dev.label || `Microphone ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className={cardCls}>
                <span className={labelCls}>Highlights & Playback</span>
                <button
                  type="button"
                  onClick={onTriggerInstantReplay}
                  className="w-full min-h-[42px] rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-bold flex items-center justify-center gap-1.5"
                >
                  <Zap size={15} />
                  <span>Play 10s Slow-Mo Replay</span>
                </button>
              </div>
            </>
          )}

          {/* TAB 5: MORE (Account, Platforms, Chat, Ticker, Suite) */}
          {activeTab === 'more' && (
            <>
              <div className={cardCls}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {user?.photoURL ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'Commissioner'}
                        className="w-9 h-9 rounded-full border border-[#e8430a] shrink-0 object-cover"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-[#e8430a] text-white font-black text-xs flex items-center justify-center shrink-0">
                        {(user?.displayName || user?.email || 'HC')[0].toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {user ? user.displayName || 'Commissioner' : 'Not Signed In'}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 truncate">
                        {user?.email || 'Sign in to pair your league'}
                      </div>
                    </div>
                  </div>
                  {user ? (
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="min-h-[34px] px-2.5 rounded-lg bg-[#0d0b0a] border border-white/10 text-rose-300 text-[11px] font-bold flex items-center gap-1 shrink-0"
                    >
                      <LogOut size={12} />
                      <span>Out</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenAuthModal}
                      className="min-h-[34px] px-3 rounded-lg bg-[#e8430a] text-white text-[11px] font-bold flex items-center gap-1 shrink-0"
                    >
                      <LogIn size={12} />
                      <span>Sign In</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={onOpenPlatforms}
                    className="min-h-[40px] px-2.5 rounded-lg bg-[#0d0b0a] border border-white/10 flex items-center gap-2 text-left"
                  >
                    <Cloud size={14} className="text-sky-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-white">Platforms</div>
                      <div className="text-[9px] text-slate-400 truncate">
                        {destinations.facebook.pageName || (destinations.youtube.streamKey ? 'YT Ready' : 'FB / YT')}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="min-h-[40px] px-2.5 rounded-lg bg-[#0d0b0a] border border-white/10 flex items-center gap-2 text-left"
                  >
                    <Settings size={14} className="text-[#ff6b1a] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-white">Settings</div>
                      <div className="text-[9px] text-slate-400 truncate">Sync & Quality</div>
                    </div>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onOpenGuestInvite}
                  className="w-full min-h-[34px] rounded-lg bg-[#0d0b0a] border border-white/10 text-slate-200 text-[11px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <UserPlus size={13} className="text-sky-400" />
                  <span>Invite Guest / Commentator</span>
                </button>

                {!recordingState.isRecording && recordingState.recordedBytes > 0 && (
                  <button
                    type="button"
                    onClick={onDownloadRecording}
                    className="w-full min-h-[36px] rounded-lg bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center gap-1.5"
                  >
                    <Download size={13} />
                    <span>Download Local MP4</span>
                  </button>
                )}
              </div>

              <div className={cardCls}>
                <span className={labelCls}>
                  <MapPin size={11} className="inline mr-1 text-[#ff6b1a]" />
                  Assigned Court
                </span>
                <div className="grid grid-cols-1 gap-1">
                  {courtOptions.map((court) => {
                    const selected = assignedCourt === court;
                    return (
                      <button
                        key={court}
                        type="button"
                        onClick={() => onUpdateAssignedCourt(court)}
                        className={`min-h-[34px] px-2.5 rounded-lg border text-left text-[11px] font-semibold flex items-center justify-between ${
                          selected
                            ? 'bg-[#e8430a]/15 border-[#e8430a]/60 text-[#ff6b1a]'
                            : 'bg-[#0d0b0a] border-white/5 text-slate-300'
                        }`}
                      >
                        <span className="truncate">{court}</span>
                        {selected && <Check size={13} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={cardCls}>
                <div className="flex items-center justify-between">
                  <span className={labelCls}>
                    <Scroll size={11} className="inline mr-1 text-amber-400" />
                    News Ticker & Banner
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateTicker({ ...tickerConfig, enabled: !tickerConfig.enabled })}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      tickerConfig.enabled
                        ? 'bg-[#e8430a]/20 border-[#e8430a]/60 text-[#ff6b1a]'
                        : 'bg-[#0d0b0a] border-white/10 text-slate-400'
                    }`}
                  >
                    {tickerConfig.enabled ? 'Ticker On' : 'Ticker Off'}
                  </button>
                </div>
                <input
                  type="text"
                  value={tickerConfig.text}
                  onChange={(e) => onUpdateTicker({ ...tickerConfig, text: e.target.value })}
                  className="w-full bg-[#0d0b0a] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white"
                  placeholder="Scrolling ticker text..."
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={bannerTitle}
                    onChange={(e) => setBannerTitle(e.target.value)}
                    className="bg-[#0d0b0a] border border-white/10 rounded-lg px-2 py-1.5 text-[10px] text-white"
                    placeholder="Banner title"
                  />
                  <input
                    type="text"
                    value={bannerSubtitle}
                    onChange={(e) => setBannerSubtitle(e.target.value)}
                    className="bg-[#0d0b0a] border border-white/10 rounded-lg px-2 py-1.5 text-[10px] text-white"
                    placeholder="Subtitle"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onToggleBanner(
                      activeBanner
                        ? null
                        : {
                            id: `banner-${Date.now()}`,
                            enabled: true,
                            title: bannerTitle,
                            subtitle: bannerSubtitle,
                            theme: 'sports',
                          }
                    )
                  }
                  className={`w-full min-h-[32px] rounded-lg border text-[10px] font-bold ${
                    activeBanner
                      ? 'bg-rose-600/20 border-rose-500/60 text-rose-300'
                      : 'bg-[#0d0b0a] border-white/10 text-slate-200'
                  }`}
                >
                  {activeBanner ? 'Hide Broadcast Banner' : 'Show Broadcast Banner'}
                </button>
              </div>

              <div className={cardCls}>
                <span className={labelCls}>
                  <MessageSquare size={11} className="inline mr-1 text-sky-400" />
                  Stream Chat
                </span>
                <div className="max-h-28 overflow-y-auto space-y-1">
                  {chatMessages.slice(0, 6).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onHighlightChat(highlightedChat?.id === m.id ? null : m)}
                      className={`w-full text-left p-1.5 rounded-lg border text-[10px] transition ${
                        highlightedChat?.id === m.id
                          ? 'bg-sky-500/20 border-sky-400 text-white'
                          : 'bg-[#0d0b0a] border-white/5 text-slate-300'
                      }`}
                    >
                      <span className="font-bold text-[#ff6b1a]">{m.sender}: </span>
                      <span>{m.message}</span>
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!chatInput.trim()) return;
                    onSendChatMessage(chatInput.trim());
                    setChatInput('');
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Send studio message..."
                    className="flex-1 bg-[#0d0b0a] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-white"
                  />
                  <button
                    type="submit"
                    className="w-8 h-8 rounded-lg bg-[#e8430a] text-white flex items-center justify-center shrink-0"
                  >
                    <Send size={13} />
                  </button>
                </form>
              </div>

              <div className={`${cardCls} ${twoColumnCards ? 'md:col-span-2' : ''}`}>
                <span className={labelCls}>Hoop Culture Suite • v{APP_VERSION}</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <a
                    href="https://engine.hoopculture.ca"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[36px] px-2.5 rounded-lg bg-[#0d0b0a] border border-white/10 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1"
                  >
                    <span>Engine</span>
                    <ExternalLink size={11} className="text-slate-400" />
                  </a>
                  <a
                    href={`https://scoreboard.hoopculture.ca/control${activeScoreUser !== 'default' ? `?user=${encodeURIComponent(activeScoreUser)}` : ''}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[36px] px-2.5 rounded-lg bg-[#0d0b0a] border border-white/10 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1"
                  >
                    <span>Scoreboard</span>
                    <ExternalLink size={11} className="text-slate-400" />
                  </a>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
