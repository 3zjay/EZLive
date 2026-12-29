'use client';

import React, { useRef, useState } from 'react';
import {
  Camera,
  Monitor,
  ChevronsUpDown,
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
  Zap,
  Download,
  Send,
  Globe,
  Film,
  Image as ImageIcon,
  Type,
  Square,
  Tv,
  Check,
  Volume2,
  VolumeX,
  MoreVertical,
  RefreshCw,
  SwitchCamera,
} from 'lucide-react';
import { Scene, SourceType, TransitionType } from '@/types/broadcast';
import {
  BrandKit,
  ChatMessage,
  NewsTickerConfig,
  StreamlabsBanner,
} from '@/types/streamlabs';
import { ProCameraCapabilities, ProCameraSettings } from '@/components/studio/PreviewStage';
import { RecordingState } from '@/services/recorder';
import { resolveScoreboardSessionUser } from '@/services/scoreboardSync';
import { StudioPanelTab } from '@/components/studio/CourtGlassControls';

const DEFAULT_HOOP_CULTURE_LOGO = '/hoop-culture-logo2.png';

function normalizeBrandLogoUrl(url?: string): string {
  const raw = (url || '').trim();
  if (!raw) return '';
  const pathOnly = raw.split('?')[0].toLowerCase();
  if (pathOnly === '/icon.svg' || pathOnly === 'icon.svg' || pathOnly.startsWith('/ezlive')) {
    return DEFAULT_HOOP_CULTURE_LOGO;
  }
  return raw;
}

export function getShortSceneLabel(name: string, id: string): string {
  if (name.includes('Stadium') || name.includes('Scripps') || id.includes('scripps')) return 'Stadium Pill';
  if (name.includes('Scorebug 2') || id.includes('nba2')) return 'Scorebug 2';
  if (name.includes('Lower Third')) return 'Lower Third';
  if (name.includes('Classic')) return 'Classic NBA';
  if (name.includes('NBC')) return 'NBC Pro';
  if (name.includes('Court') || name.includes('Camera')) return 'Court Only';
  if (name.includes('—')) return name.split('—')[1].trim().replace(/Overlay/gi, '').trim();
  return name;
}

export function getSceneVariant(name: string, id: string): 'scripps' | 'nba2' | 'fullscreen' | 'nbc' | 'classic' | 'court' | 'custom' {
  const hay = `${name} ${id}`.toLowerCase();
  if (hay.includes('scripps') || hay.includes('stadium') || hay.includes('pill')) return 'scripps';
  if (hay.includes('nba2') || hay.includes('scorebug 2') || hay.includes('nbaoverlay2')) return 'nba2';
  if (hay.includes('fullscreen') || hay.includes('lower third')) return 'fullscreen';
  if (hay.includes('nbc')) return 'nbc';
  if (hay.includes('classic') || hay.includes('nbaoverlay')) return 'classic';
  if (hay.includes('court') || hay.includes('camera')) return 'court';
  return 'custom';
}

/* Visual pill indicator used inside full-row clickable <button> toggles */
const CourtSwitchVisual: React.FC<{ checked: boolean }> = ({ checked }) => (
  <span
    aria-hidden="true"
    className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 border ${
      checked
        ? 'bg-[#e8430a] border-[#fbbf24]/60 justify-end'
        : 'bg-[#2d2119] border-[#463325] justify-start'
    }`}
  >
    <span className="w-5 h-5 rounded-full bg-white shadow-md block" />
  </span>
);

const SOURCE_TYPES: { type: SourceType; label: string; icon: React.ReactNode }[] = [
  { type: 'camera', label: 'Camera Feed', icon: <Camera size={14} className="text-emerald-400" /> },
  { type: 'browser_url', label: 'Browser Overlay', icon: <Globe size={14} className="text-sky-400" /> },
  { type: 'scoreboard', label: 'Scoreboard HUD', icon: <Tv size={14} className="text-[#ff6b1a]" /> },
  { type: 'video_media', label: 'Video / MP4', icon: <Film size={14} className="text-[#fbbf24]" /> },
  { type: 'image', label: 'Image / Logo', icon: <ImageIcon size={14} className="text-pink-400" /> },
  { type: 'text', label: 'Text / Banner', icon: <Type size={14} className="text-amber-300" /> },
  { type: 'color_solid', label: 'Color Plate', icon: <Square size={14} className="text-slate-300" /> },
];

export const ScenePreviewGlyph: React.FC<{ variant: ReturnType<typeof getSceneVariant>; count: number }> = ({
  variant,
  count,
}) => (
  <div className="absolute inset-0 bg-gradient-to-b from-[#241a13] via-[#17110d] to-[#0c0907] overflow-hidden">
    {/* Subtle hardwood court geometry */}
    <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-[#fbbf24]/[0.09]" />
    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full border border-[#fbbf24]/[0.12]" />
    {variant === 'scripps' && (
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[78%] h-3.5 rounded-full bg-black/85 border border-[#fbbf24]/25 flex items-center overflow-hidden">
        <div className="h-full w-[38%] bg-gradient-to-r from-[#b91c1c] to-[#7f1d1d]" />
        <div className="h-full w-[24%] bg-white/95 rounded-full flex items-center justify-center">
          <span className="w-1.5 h-1.5 rounded-full bg-[#e8430a]" />
        </div>
        <div className="h-full w-[38%] bg-gradient-to-l from-[#1d4ed8] to-[#1e3a8a]" />
      </div>
    )}
    {variant === 'nba2' && (
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-0.5">
        <span className="w-6 h-3 rounded-sm bg-[#b91c1c]" />
        <span className="w-6 h-3 rounded-sm bg-[#1d4ed8]" />
        <span className="w-5 h-3 rounded-sm bg-black/85 border border-[#fbbf24]/30" />
      </div>
    )}
    {variant === 'fullscreen' && (
      <div className="absolute bottom-0 inset-x-0 h-3.5 bg-gradient-to-r from-[#1e293b] via-[#0f172a] to-[#1e293b] border-t border-[#e8430a]/70 flex items-center justify-center gap-1">
        <span className="w-3.5 h-1 rounded-full bg-[#b91c1c]" />
        <span className="w-5 h-1 rounded-full bg-[#fbbf24]/80" />
        <span className="w-3.5 h-1 rounded-full bg-[#2563eb]" />
      </div>
    )}
    {variant === 'nbc' && (
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[72%] h-3 rounded-sm bg-black/85 border-t border-[#fbbf24]/90 flex items-center justify-between px-1.5">
        <span className="w-4 h-1 rounded-full bg-white/75" />
        <span className="w-2 h-1 rounded-full bg-[#fbbf24]" />
        <span className="w-4 h-1 rounded-full bg-white/75" />
      </div>
    )}
    {variant === 'classic' && (
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[82%] h-3 rounded-sm bg-black/85 border border-white/20 flex items-center gap-0.5 px-1">
        <span className="flex-1 h-1.5 rounded-[1px] bg-[#dc2626]/90" />
        <span className="w-3 h-1.5 rounded-[1px] bg-white/85" />
        <span className="flex-1 h-1.5 rounded-[1px] bg-[#2563eb]/90" />
      </div>
    )}
    {variant === 'court' && (
      <>
        <div className="absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-[#ff6b1a]/45" />
        <div className="absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-[#ff6b1a]/45" />
        <div className="absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l border-[#ff6b1a]/45" />
        <div className="absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-[#ff6b1a]/45" />
      </>
    )}
    {variant === 'custom' && (
      <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 border border-[#ff6b1a]/30 text-[9px] font-mono text-[#fbbf24]">
        {count}L
      </div>
    )}
  </div>
);

/* Original Hoop Culture 16-Segment Broadcast LED VU Console */
const LED_SEGMENTS = 16;

interface CourtAudioVuConsoleProps {
  level: number;
  volume: number;
  muted: boolean;
  onChangeVolume: (next: number) => void;
  onToggleMute: () => void;
}

const CourtAudioVuConsole: React.FC<CourtAudioVuConsoleProps> = ({
  level,
  volume,
  muted,
  onChangeVolume,
  onToggleMute,
}) => {
  const effectiveLevel = muted ? 0 : Math.min(100, Math.round(level * Math.max(0.2, volume / 100)));
  const activeCount = muted ? 0 : Math.round((effectiveLevel / 100) * LED_SEGMENTS);

  const getSegmentColor = (idx: number, isLit: boolean) => {
    if (!isLit) return 'bg-[#2a2019]';
    if (idx >= 13) return 'bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.65)]';
    if (idx >= 10) return 'bg-[#e8430a] shadow-[0_0_6px_rgba(232,67,10,0.6)]';
    if (idx >= 7) return 'bg-[#fbbf24] shadow-[0_0_5px_rgba(251,191,36,0.5)]';
    return 'bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.45)]';
  };

  return (
    <div className="rounded-xl bg-[#1b1511] border border-[#2d2119] p-3.5 space-y-3">
      {/* Header + Gain Readout */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-[13px] font-bold text-[#f2ede8]">Court Mic Level</div>
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#d6cbbd]/60">
            {muted ? 'Signal Muted' : effectiveLevel > 82 ? 'Peak Hot' : 'Broadcast Ready'}
          </div>
        </div>
        <span
          className={`px-2 py-0.5 rounded-md font-mono text-[12px] font-black border ${
            muted
              ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
              : 'bg-[#e8430a]/15 border-[#ff6b1a]/40 text-[#fbbf24]'
          }`}
        >
          {muted ? 'MUTE' : `${volume}%`}
        </span>
      </div>

      {/* 16-Segment LED Meter Bar */}
      <div className="space-y-1">
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${LED_SEGMENTS}, minmax(0, 1fr))` }}>
          {Array.from({ length: LED_SEGMENTS }).map((_, i) => (
            <div
              key={i}
              className={`h-4 rounded-[3px] transition-colors duration-75 ${getSegmentColor(i, i < activeCount)}`}
            />
          ))}
        </div>
        <div className="flex justify-between text-[9px] font-mono text-[#d6cbbd]/50 px-0.5">
          <span>-24</span>
          <span>-12</span>
          <span>-6</span>
          <span className="text-[#fbbf24]/80">0 dB</span>
        </div>
      </div>

      {/* Tactile Hardwood Gain Fader */}
      <div className="pt-1 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-[#d6cbbd]/75 font-medium">
          <span>Input Gain</span>
          <span className="font-mono text-[#f2ede8]">{volume}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={150}
          step={1}
          value={volume}
          onChange={(e) => onChangeVolume(Number(e.target.value))}
          aria-label="Microphone input gain"
          className="hc-slider"
        />
      </div>

      {/* Full-Width Mute / Unmute Button */}
      <button
        type="button"
        onClick={onToggleMute}
        className={`w-full min-h-[46px] rounded-xl font-bold text-[13px] flex items-center justify-center gap-2 touch-manipulation transition active:scale-[0.99] border cursor-pointer ${
          muted
            ? 'bg-rose-600/20 hover:bg-rose-600/30 border-rose-500/55 text-rose-200'
            : 'bg-[#241b15] hover:bg-[#2d221b] border-[#3a2818] text-[#f2ede8]'
        }`}
      >
        {muted ? <VolumeX size={17} /> : <Volume2 size={17} className="text-[#ff6b1a]" />}
        <span>{muted ? 'Unmute Courtside Mic' : 'Mute Courtside Mic'}</span>
      </button>
    </div>
  );
};

interface CourtInspectorProps {
  activeTab: StudioPanelTab;
  bottomSafePadding?: boolean;
  layersSubMode?: 'scoreboard' | 'layers';
  onLayersSubModeChange?: (mode: 'scoreboard' | 'layers') => void;

  // Camera
  hasCamera: boolean;
  facingMode: 'environment' | 'user';
  onSelectFacingMode: (mode: 'environment' | 'user') => void;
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
  showGrid: boolean;
  onToggleGrid: () => void;

  // Scores
  sessionUser?: string;

  // Scenes & Layers
  scenes: Scene[];
  activeSceneId: string;
  editingSceneId: string;
  selectedSourceId: string | null;
  onSelectScene: (id: string) => void;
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
  recordingState: RecordingState;
  onDownloadRecording: () => void;

  // Chat / Ticker / Banner
  chatMessages: ChatMessage[];
  highlightedChat: ChatMessage | null;
  onHighlightChat: (msg: ChatMessage | null) => void;
  onSendChatMessage: (text: string) => void;
  tickerConfig: NewsTickerConfig;
  onUpdateTicker: (config: NewsTickerConfig) => void;
  activeBanner: StreamlabsBanner | null;
  onToggleBanner: (banner: StreamlabsBanner | null) => void;
}

export const CourtInspector: React.FC<CourtInspectorProps> = (props) => {
  const {
    activeTab,
    bottomSafePadding = false,
    layersSubMode: controlledLayersSubMode,
    onLayersSubModeChange,
    hasCamera,
    facingMode,
    onSelectFacingMode,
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
    showGrid,
    onToggleGrid,
    sessionUser,
    scenes,
    activeSceneId,
    editingSceneId,
    selectedSourceId,
    onSelectScene,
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
    recordingState,
    onDownloadRecording,
    chatMessages,
    highlightedChat,
    onHighlightChat,
    onSendChatMessage,
    tickerConfig,
    onUpdateTicker,
    activeBanner,
    onToggleBanner,
  } = props;

  const [internalLayersSubMode, setInternalLayersSubMode] = useState<'scoreboard' | 'layers'>('layers');
  const layersSubMode = controlledLayersSubMode ?? internalLayersSubMode;
  const setLayersSubMode = (mode: 'scoreboard' | 'layers') => {
    setInternalLayersSubMode(mode);
    onLayersSubModeChange?.(mode);
  };
  const [showSceneMenu, setShowSceneMenu] = useState(false);
  const [scoreboardSubMode, setScoreboardSubMode] = useState<'control' | 'shotclock' | 'camera'>('control');
  const [showAddLayerMenu, setShowAddLayerMenu] = useState(false);
  const [isProcessingLogo, setIsProcessingLogo] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [bannerTitle, setBannerTitle] = useState(activeBanner?.title || 'HOOP CULTURE CHAMPIONSHIPS');
  const [bannerSubtitle, setBannerSubtitle] = useState(activeBanner?.subtitle || 'LIVE COURTSIDE BROADCAST');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const editingSceneIndex = Math.max(
    0,
    scenes.findIndex((s) => s.id === editingSceneId)
  );
  const editingScene = scenes[editingSceneIndex] || scenes[0];
  const sortedSources = [...(editingScene?.sources || [])].sort((a, b) => b.zIndex - a.zIndex);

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

  const rowCls =
    'w-full min-h-[48px] rounded-xl bg-[#1b1511] hover:bg-[#241b15] border border-[#2d2119] px-3.5 py-2 flex items-center justify-between gap-2 transition touch-manipulation';
  const pickerRowCls =
    'relative w-full min-h-[48px] rounded-xl bg-[#1b1511] hover:bg-[#241b15] border border-[#2d2119] px-3.5 py-2 flex items-center justify-between gap-2 transition touch-manipulation cursor-pointer';
  const sectionLabelCls =
    'text-[10px] font-black uppercase tracking-[0.16em] text-[#fbbf24]/80 px-1 pt-2.5 pb-1';
  const bodyPad = bottomSafePadding
    ? 'px-3.5 pb-[calc(6.2rem+env(safe-area-inset-bottom))]'
    : 'px-3.5 pb-5';

  const selectedDeviceLabel = (() => {
    if (!selectedVideoDeviceId) return hasCamera ? 'Auto Primary Lens' : 'Tap to Connect';
    const found = videoDevices.find((d) => d.deviceId === selectedVideoDeviceId);
    return found?.label || 'Selected Camera';
  })();

  const selectedAudioLabel = (() => {
    if (!selectedAudioDeviceId) return 'Default Mic';
    const found = audioDevices.find((d) => d.deviceId === selectedAudioDeviceId);
    return found?.label || 'Selected Mic';
  })();

  const resLabel =
    proCameraSettings.resolutionPreset === '720p30'
      ? '720p • 30fps'
      : proCameraSettings.resolutionPreset === '1080p60'
        ? '1080p • 60fps'
        : '1080p • 30fps';

  const positionLabel =
    brandKit.logoPosition === 'top-left'
      ? 'Top Left'
      : brandKit.logoPosition === 'bottom-left'
        ? 'Bottom Left'
        : brandKit.logoPosition === 'bottom-right'
          ? 'Bottom Right'
          : 'Top Right';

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
        setLogoUploadError('Could not decode image.');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  // Dedicated full-height Scoreboard iframe mode inside `layers` tab
  if (activeTab === 'layers' && layersSubMode === 'scoreboard') {
    return (
      <div
        className={`w-full h-full flex flex-col bg-[#120e0b] text-[#f2ede8] select-none overflow-hidden px-3.5 pt-2.5 ${
          bottomSafePadding ? 'pb-[calc(5.5rem+env(safe-area-inset-bottom))]' : 'pb-3'
        }`}
      >
        <div className="grid grid-cols-2 gap-1 bg-[#1b1511] border border-[#2d2119] p-1 rounded-xl shrink-0 mb-2.5">
          <button
            type="button"
            onClick={() => setLayersSubMode('layers')}
            className="h-9 rounded-lg text-[12px] font-bold text-[#d6cbbd]/75 hover:text-white flex items-center justify-center gap-1.5 touch-manipulation transition cursor-pointer"
          >
            <span>Layers ({sortedSources.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setLayersSubMode('scoreboard')}
            className="h-9 rounded-lg bg-[#e8430a] text-white text-[12px] font-bold flex items-center justify-center gap-1.5 shadow-sm touch-manipulation transition cursor-pointer"
          >
            <Tv size={14} />
            <span>Scoreboard</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 pb-2">
          <div className="flex items-center gap-1 bg-[#1b1511] border border-[#2d2119] p-0.5 rounded-xl flex-1">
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
                className={`flex-1 h-9 rounded-lg text-[11px] font-bold touch-manipulation transition cursor-pointer ${
                  scoreboardSubMode === m.id
                    ? 'bg-[#e8430a] text-white'
                    : 'text-[#d6cbbd]/70 hover:text-white'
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
            className="w-10 h-10 rounded-xl bg-[#1b1511] border border-[#2d2119] text-[#d6cbbd] hover:text-white flex items-center justify-center shrink-0 touch-manipulation"
            title="Open in new tab"
          >
            <ExternalLink size={15} />
          </a>
        </div>

        <div className="flex-1 min-h-0 rounded-2xl overflow-hidden border border-[#2d2119] bg-[#080605]">
          <iframe
            key={embeddedBoardUrl}
            src={embeddedBoardUrl}
            className="w-full h-full border-0 bg-[#080605]"
            title="Hoop Culture Scoreboard Controller"
            allow="camera; microphone; autoplay"
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full h-full overflow-y-auto no-scrollbar bg-[#120e0b] text-[#f2ede8] select-none pt-2.5 space-y-2 ${bodyPad}`}>
      {/* ════ TAB 1: COURT CAMERA ════ */}
      {activeTab === 'camera' && (
        <>
          {/* Working Rear Court / Front Cam Switch */}
          <div className="grid grid-cols-2 gap-2 pb-1">
            <button
              type="button"
              onClick={() => onSelectFacingMode('environment')}
              className={`min-h-[48px] rounded-xl bg-[#1b1511] flex items-center justify-center gap-2 text-[13px] font-bold touch-manipulation transition active:scale-[0.98] cursor-pointer ${
                facingMode === 'environment' && !isScreenSharing
                  ? 'border border-[#e8430a] text-white bg-[#e8430a]/15 shadow-[0_0_0_1px_rgba(232,67,10,0.3)]'
                  : 'border border-[#2d2119] text-[#d6cbbd]/75 hover:text-white'
              }`}
            >
              <Camera size={16} className={facingMode === 'environment' && !isScreenSharing ? 'text-[#ff6b1a]' : ''} />
              <span>Rear Court</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectFacingMode('user')}
              className={`min-h-[48px] rounded-xl bg-[#1b1511] flex items-center justify-center gap-2 text-[13px] font-bold touch-manipulation transition active:scale-[0.98] cursor-pointer ${
                facingMode === 'user' && !isScreenSharing
                  ? 'border border-[#e8430a] text-white bg-[#e8430a]/15 shadow-[0_0_0_1px_rgba(232,67,10,0.3)]'
                  : 'border border-[#2d2119] text-[#d6cbbd]/75 hover:text-white'
              }`}
            >
              <SwitchCamera size={16} className={facingMode === 'user' && !isScreenSharing ? 'text-[#ff6b1a]' : ''} />
              <span>Front Cam</span>
            </button>
          </div>

          <div className={sectionLabelCls}>Camera Feed</div>
          <div className="space-y-2">
            {/* Full-Row Native Lens Picker */}
            <div className={pickerRowCls}>
              <span className="text-[13px] font-semibold text-[#f2ede8] shrink-0">Camera Lens</span>
              <span className="flex items-center gap-1 min-w-0 text-[13px] font-semibold text-[#ff6b1a]">
                <span className="truncate max-w-[140px]">{selectedDeviceLabel}</span>
                <ChevronsUpDown size={14} className="shrink-0 opacity-80" />
              </span>
              <select
                value={selectedVideoDeviceId}
                onChange={(e) => onSelectVideoDevice(e.target.value)}
                aria-label="Select camera lens"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              >
                <option value="" className="bg-[#1b1511] text-white">
                  {hasCamera ? 'Auto Primary Lens' : 'Reconnect Camera'}
                </option>
                {videoDevices.map((dev, idx) => (
                  <option key={dev.deviceId || idx} value={dev.deviceId} className="bg-[#1b1511] text-white">
                    {dev.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>

            {/* Full-Row Native Resolution Picker */}
            <div className={pickerRowCls}>
              <span className="text-[13px] font-semibold text-[#f2ede8]">Resolution</span>
              <span className="flex items-center gap-1 text-[13px] font-semibold text-[#ff6b1a]">
                <span>{resLabel}</span>
                <ChevronsUpDown size={14} className="shrink-0 opacity-80" />
              </span>
              <select
                value={proCameraSettings.resolutionPreset}
                onChange={(e) =>
                  onSelectCameraResolution(e.target.value as '720p30' | '1080p30' | '1080p60')
                }
                aria-label="Select resolution and frame rate"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              >
                <option value="720p30" className="bg-[#1b1511] text-white">720p • 30fps</option>
                <option value="1080p30" className="bg-[#1b1511] text-white">1080p • 30fps</option>
                <option value="1080p60" className="bg-[#1b1511] text-white">1080p • 60fps</option>
              </select>
            </div>

            {/* Dedicated Screen Share Row */}
            <button
              type="button"
              onClick={onToggleScreenShare}
              className={`${rowCls} cursor-pointer active:scale-[0.99]`}
            >
              <span className="text-[13px] font-semibold text-[#f2ede8] flex items-center gap-2">
                <Monitor size={15} className={isScreenSharing ? 'text-[#fbbf24]' : 'text-[#d6cbbd]/75'} />
                <span>Screen Share</span>
              </span>
              <span
                className={`text-[12px] font-bold px-2.5 py-1 rounded-lg ${
                  isScreenSharing
                    ? 'bg-[#e8430a]/25 text-[#fbbf24] border border-[#fbbf24]/40'
                    : 'bg-[#241b15] text-[#ff6b1a]'
                }`}
              >
                {isScreenSharing ? 'Active' : 'Start'}
              </span>
            </button>

            {/* Quick Reconnect / Sync Row */}
            <button
              type="button"
              onClick={onRetryCamera}
              className={`${rowCls} cursor-pointer active:scale-[0.99]`}
            >
              <span className="text-[13px] font-semibold text-[#f2ede8] flex items-center gap-2">
                <RefreshCw size={15} className="text-[#d6cbbd]/75" />
                <span>Reconnect Camera</span>
              </span>
              <span className="text-[12px] font-bold text-[#ff6b1a]">Sync</span>
            </button>

            {/* Quick Flip Camera Row */}
            <button
              type="button"
              onClick={onFlipCamera}
              className={`${rowCls} cursor-pointer active:scale-[0.99]`}
            >
              <span className="text-[13px] font-semibold text-[#f2ede8] flex items-center gap-2">
                <SwitchCamera size={15} className="text-[#d6cbbd]/75" />
                <span>Flip Lens</span>
              </span>
              <span className="text-[12px] font-bold text-[#fbbf24]">
                {facingMode === 'environment' ? 'Rear → Front' : 'Front → Rear'}
              </span>
            </button>
          </div>

          <div className={sectionLabelCls}>Framing &amp; Look</div>
          <div className="space-y-2">
            {/* Full-Row Clickable Toggle: Mirror Video */}
            <button
              type="button"
              role="switch"
              aria-checked={proCameraSettings.mirror}
              onClick={() => onUpdateProCamera({ mirror: !proCameraSettings.mirror })}
              className={`${rowCls} cursor-pointer active:scale-[0.99]`}
            >
              <span className="text-[13px] font-semibold text-[#f2ede8]">Mirror Video</span>
              <CourtSwitchVisual checked={proCameraSettings.mirror} />
            </button>

            {/* Full-Row Clickable Toggle: Court Alignment Grid */}
            <button
              type="button"
              role="switch"
              aria-checked={showGrid}
              onClick={onToggleGrid}
              className={`${rowCls} cursor-pointer active:scale-[0.99]`}
            >
              <span className="text-[13px] font-semibold text-[#f2ede8]">Court Alignment Grid</span>
              <CourtSwitchVisual checked={showGrid} />
            </button>

            {cameraCapabilities.torchSupported && (
              <button
                type="button"
                role="switch"
                aria-checked={proCameraSettings.torch}
                onClick={() => onUpdateProCamera({ torch: !proCameraSettings.torch })}
                className={`${rowCls} cursor-pointer active:scale-[0.99]`}
              >
                <span className="text-[13px] font-semibold text-[#f2ede8]">Spotlight Torch</span>
                <CourtSwitchVisual checked={proCameraSettings.torch} />
              </button>
            )}

            <div className="rounded-xl bg-[#1b1511] border border-[#2d2119] px-3.5 py-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#f2ede8]">Color &amp; Exposure</span>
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
                  className="text-[12px] font-bold text-[#ff6b1a] px-2 py-1 rounded-lg hover:bg-[#e8430a]/15 touch-manipulation cursor-pointer"
                >
                  Reset
                </button>
              </div>
              <div className="space-y-2.5">
                <div>
                  <div className="flex justify-between text-[11px] text-[#d6cbbd]/75 mb-1">
                    <span>Brightness</span>
                    <span className="font-mono text-[#f2ede8]">{proCameraSettings.brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={140}
                    value={proCameraSettings.brightness}
                    onChange={(e) => onUpdateProCamera({ brightness: Number(e.target.value) })}
                    className="hc-slider"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-[#d6cbbd]/75 mb-1">
                    <span>Contrast</span>
                    <span className="font-mono text-[#f2ede8]">{proCameraSettings.contrast}%</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={140}
                    value={proCameraSettings.contrast}
                    onChange={(e) => onUpdateProCamera({ contrast: Number(e.target.value) })}
                    className="hc-slider"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-[#d6cbbd]/75 mb-1">
                    <span>Saturation</span>
                    <span className="font-mono text-[#f2ede8]">{proCameraSettings.saturation}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={160}
                    value={proCameraSettings.saturation}
                    onChange={(e) => onUpdateProCamera({ saturation: Number(e.target.value) })}
                    className="hc-slider"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className={sectionLabelCls}>Court Zoom &amp; Pan</div>
          <div className="rounded-xl bg-[#1b1511] border border-[#2d2119] px-3.5 py-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[#f2ede8]">Zoom</span>
              <span className="text-[13px] font-mono font-black text-[#fbbf24]">
                {proCameraSettings.zoom.toFixed(1)}x
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 bg-[#120e0b] p-1 rounded-xl border border-[#2a1e15]">
              {[1, 2, 3, 5].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() =>
                    onUpdateProCamera({ zoom: z, ...(z === 1 ? { panX: 0, panY: 0 } : {}) })
                  }
                  className={`h-9 rounded-lg text-[12px] font-black touch-manipulation transition cursor-pointer ${
                    Math.abs(proCameraSettings.zoom - z) < 0.2
                      ? 'bg-[#e8430a] text-white shadow'
                      : 'text-[#d6cbbd]/75 hover:text-white'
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
              onChange={(e) => {
                const z = parseFloat(e.target.value);
                onUpdateProCamera({ zoom: z, ...(z <= 1.05 ? { panX: 0, panY: 0 } : {}) });
              }}
              className="hc-slider"
            />
            {proCameraSettings.zoom > 1.05 && (
              <div className="space-y-2.5 pt-2 border-t border-[#2d2119]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#d6cbbd]/75">
                    Aim Court
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateProCamera({ panX: 0, panY: 0 })}
                    className="text-[11px] font-bold text-[#fbbf24] hover:underline px-2 py-0.5 rounded bg-[#241b15] touch-manipulation cursor-pointer"
                  >
                    Center
                  </button>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-[#d6cbbd]/75 mb-1">
                    <span>Pan X (Left / Right)</span>
                    <span className="font-mono text-[#f2ede8]">{Math.round((proCameraSettings.panX || 0) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.05}
                    value={proCameraSettings.panX || 0}
                    onChange={(e) => onUpdateProCamera({ panX: parseFloat(e.target.value) })}
                    className="hc-slider"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-[#d6cbbd]/75 mb-1">
                    <span>Pan Y (Up / Down)</span>
                    <span className="font-mono text-[#f2ede8]">{Math.round((proCameraSettings.panY || 0) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.05}
                    value={proCameraSettings.panY || 0}
                    onChange={(e) => onUpdateProCamera({ panY: parseFloat(e.target.value) })}
                    className="hc-slider"
                  />
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* ════ TAB 2: AUDIO CONSOLE ════ */}
      {activeTab === 'audio' && (
        <>
          <div className={sectionLabelCls}>Audio Console</div>
          <div className="space-y-2">
            {/* Full-Row Native Microphone Picker */}
            <div className={pickerRowCls}>
              <span className="text-[13px] font-semibold text-[#f2ede8] shrink-0">Microphone</span>
              <span className="flex items-center gap-1 min-w-0 text-[13px] font-semibold text-[#ff6b1a]">
                <span className="truncate max-w-[140px]">{selectedAudioLabel}</span>
                <ChevronsUpDown size={14} className="shrink-0 opacity-80" />
              </span>
              <select
                value={selectedAudioDeviceId}
                onChange={(e) => onSelectAudioDevice(e.target.value)}
                aria-label="Select microphone input"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              >
                <option value="" className="bg-[#1b1511] text-white">Default Mic</option>
                {audioDevices.map((dev, idx) => (
                  <option key={dev.deviceId || idx} value={dev.deviceId} className="bg-[#1b1511] text-white">
                    {dev.label || `Mic ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>

            <CourtAudioVuConsole
              level={audioLevel}
              volume={micVolume}
              muted={micMuted}
              onChangeVolume={onChangeMicVolume}
              onToggleMute={onToggleMicMute}
            />
          </div>

          <div className={sectionLabelCls}>Broadcast Playback</div>
          <div className="space-y-2">
            <button
              type="button"
              onClick={onTriggerInstantReplay}
              className={`${rowCls} cursor-pointer active:scale-[0.99]`}
            >
              <span className="text-[13px] font-semibold text-[#f2ede8] flex items-center gap-2">
                <Zap size={16} className="text-[#fbbf24]" />
                <span>10s Slow-Mo Replay</span>
              </span>
              <span className="text-[12px] font-black uppercase tracking-wider text-[#ff6b1a]">Play</span>
            </button>

            {!recordingState.isRecording && recordingState.recordedBytes > 0 && (
              <button
                type="button"
                onClick={onDownloadRecording}
                className={`${rowCls} cursor-pointer active:scale-[0.99] border-emerald-500/35`}
              >
                <span className="text-[13px] font-semibold text-[#f2ede8] flex items-center gap-2">
                  <Download size={16} className="text-emerald-400" />
                  <span>Local Recording</span>
                </span>
                <span className="text-[12px] font-black text-emerald-400">Save MP4</span>
              </button>
            )}
          </div>
        </>
      )}

      {/* ════ TAB 3: LAYERS & DECK ════ */}
      {activeTab === 'layers' && (
        <>
          <div className="flex items-start justify-between gap-2 px-0.5 pt-0.5">
            <div className="min-w-0">
              <h2 className="text-[17px] font-black leading-tight text-white truncate">
                {getShortSceneLabel(editingScene?.name || 'Scene', editingScene?.id || '')}
              </h2>
              <div className="text-[10px] font-black uppercase tracking-[0.14em] text-[#fbbf24] mt-0.5">
                Deck #{editingSceneIndex + 1}
              </div>
            </div>
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setShowSceneMenu((v) => !v)}
                className="w-10 h-10 rounded-xl bg-[#1b1511] border border-[#2d2119] text-[#d6cbbd] hover:text-white flex items-center justify-center touch-manipulation transition cursor-pointer"
                aria-label="Scene actions"
              >
                <MoreVertical size={18} />
              </button>
              {showSceneMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowSceneMenu(false)} />
                  <div className="absolute right-0 top-11 w-44 bg-[#1b1511] border border-[#3a2818] rounded-2xl shadow-2xl py-1 z-50">
                    <button
                      type="button"
                      onClick={() => {
                        onAddScene(`Scene ${scenes.length + 1}`);
                        setShowSceneMenu(false);
                      }}
                      className="w-full min-h-[42px] px-3.5 py-2 text-left text-[12px] font-semibold text-[#f2ede8] hover:bg-[#e8430a]/15 flex items-center gap-2 cursor-pointer"
                    >
                      <Plus size={14} className="text-[#ff6b1a]" />
                      <span>New Scene</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDuplicateScene(editingSceneId);
                        setShowSceneMenu(false);
                      }}
                      className="w-full min-h-[42px] px-3.5 py-2 text-left text-[12px] font-semibold text-[#f2ede8] hover:bg-[#e8430a]/15 flex items-center gap-2 cursor-pointer"
                    >
                      <Copy size={14} className="text-[#d6cbbd]" />
                      <span>Duplicate Scene</span>
                    </button>
                    <button
                      type="button"
                      disabled={scenes.length <= 1}
                      onClick={() => {
                        onDeleteScene(editingSceneId);
                        setShowSceneMenu(false);
                      }}
                      className="w-full min-h-[42px] px-3.5 py-2 text-left text-[12px] font-semibold text-rose-300 disabled:opacity-40 hover:bg-rose-500/15 flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 size={14} />
                      <span>Delete Scene</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Large 16:9 Scene Thumbnail Card */}
          <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-[#3a2818] shadow-lg bg-[#080605]">
            <ScenePreviewGlyph
              variant={getSceneVariant(editingScene?.name || '', editingScene?.id || '')}
              count={sortedSources.length}
            />
            {editingScene?.id === activeSceneId && (
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#e8430a] text-white text-[9px] font-black uppercase tracking-wider shadow">
                ON AIR
              </span>
            )}
          </div>

          {/* Segmented Toggle [ Layers | Scoreboard ] */}
          <div className="grid grid-cols-2 gap-1 bg-[#1b1511] border border-[#2d2119] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setLayersSubMode('layers')}
              className="h-9 rounded-lg bg-[#e8430a] text-white text-[12px] font-bold flex items-center justify-center gap-1.5 shadow-sm touch-manipulation transition cursor-pointer"
            >
              <span>Layers ({sortedSources.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setLayersSubMode('scoreboard')}
              className="h-9 rounded-lg text-[12px] font-bold text-[#d6cbbd]/75 hover:text-white flex items-center justify-center gap-1.5 touch-manipulation transition cursor-pointer"
            >
              <Tv size={14} />
              <span>Scoreboard</span>
            </button>
          </div>

          <div className="flex items-center justify-between px-1 pt-1">
            <span className="text-[10px] font-black uppercase tracking-[0.16em] text-[#fbbf24]/80">
              Active Layers
            </span>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAddLayerMenu((v) => !v)}
                className="h-8 px-2.5 rounded-lg bg-[#e8430a]/15 hover:bg-[#e8430a]/25 border border-[#ff6b1a]/40 text-[#ff6b1a] text-[11px] font-bold flex items-center gap-1 touch-manipulation transition cursor-pointer"
                aria-label="Add layer"
              >
                <Plus size={14} />
                <span>Add Layer</span>
              </button>
              {showAddLayerMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowAddLayerMenu(false)} />
                  <div className="absolute right-0 top-9 w-48 bg-[#1b1511] border border-[#3a2818] rounded-2xl shadow-2xl py-1 z-50">
                    {SOURCE_TYPES.map((st) => (
                      <button
                        key={st.type}
                        type="button"
                        onClick={() => {
                          onAddSource(st.type);
                          setShowAddLayerMenu(false);
                        }}
                        className="w-full min-h-[42px] px-3.5 py-2 text-left text-[12px] font-semibold text-[#f2ede8] hover:bg-[#e8430a]/15 flex items-center gap-2.5 cursor-pointer"
                      >
                        {st.icon}
                        <span>{st.label}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="space-y-2">
            {sortedSources.map((src) => {
              const selected = src.id === selectedSourceId;
              return (
                <div
                  key={src.id}
                  onClick={() => onSelectSource(selected ? null : src.id)}
                  className={`rounded-xl bg-[#1b1511] px-3 py-2.5 space-y-2 cursor-pointer border transition touch-manipulation ${
                    selected ? 'border-[#e8430a] bg-[#241b15]' : 'border-[#2d2119]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-[#f2ede8] truncate">{src.name}</div>
                      <div className="text-[9.5px] text-[#fbbf24]/70 uppercase font-mono">{src.type}</div>
                    </div>
                  </div>
                  <div
                    className="grid grid-cols-6 gap-1 pt-1 border-t border-[#2d2119]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onMoveSourceOrder(src.id, 'up')}
                      className="w-full h-8 rounded-lg bg-[#241b15] hover:bg-[#2f231b] text-[#d6cbbd] hover:text-white flex items-center justify-center touch-manipulation cursor-pointer"
                      title="Move layer up"
                      aria-label="Move layer up"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveSourceOrder(src.id, 'down')}
                      className="w-full h-8 rounded-lg bg-[#241b15] hover:bg-[#2f231b] text-[#d6cbbd] hover:text-white flex items-center justify-center touch-manipulation cursor-pointer"
                      title="Move layer down"
                      aria-label="Move layer down"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSourceVisibility(src.id)}
                      className="w-full h-8 rounded-lg bg-[#241b15] hover:bg-[#2f231b] text-[#d6cbbd] hover:text-white flex items-center justify-center touch-manipulation cursor-pointer"
                      title={src.visible ? 'Hide layer' : 'Show layer'}
                      aria-label={src.visible ? 'Hide layer' : 'Show layer'}
                    >
                      {src.visible ? <Eye size={14} /> : <EyeOff size={14} className="text-slate-600" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSourceLock(src.id)}
                      className="w-full h-8 rounded-lg bg-[#241b15] hover:bg-[#2f231b] text-[#d6cbbd] hover:text-white flex items-center justify-center touch-manipulation cursor-pointer"
                      title={src.locked ? 'Unlock layer' : 'Lock layer'}
                      aria-label={src.locked ? 'Unlock layer' : 'Lock layer'}
                    >
                      {src.locked ? <Lock size={14} className="text-[#fbbf24]" /> : <Unlock size={14} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenSourceProperties(src.id)}
                      className="w-full h-8 rounded-lg bg-[#241b15] hover:bg-[#2f231b] text-[#d6cbbd] hover:text-white flex items-center justify-center touch-manipulation cursor-pointer"
                      title="Layer settings"
                      aria-label="Layer settings"
                    >
                      <Settings2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSource(src.id)}
                      className="w-full h-8 rounded-lg bg-[#241b15] hover:bg-rose-600/25 text-[#d6cbbd] hover:text-rose-300 flex items-center justify-center touch-manipulation cursor-pointer"
                      title="Delete layer"
                      aria-label="Delete layer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className={sectionLabelCls}>Transitions</div>
          <div className="space-y-2">
            {/* Full-Row Native Transition Style Picker */}
            <div className={pickerRowCls}>
              <span className="text-[13px] font-semibold text-[#f2ede8]">Style</span>
              <span className="flex items-center gap-1 text-[13px] font-semibold text-[#ff6b1a] capitalize">
                <span>{transitionType}</span>
                <ChevronsUpDown size={14} className="shrink-0 opacity-80" />
              </span>
              <select
                value={transitionType}
                onChange={(e) => onChangeTransitionType(e.target.value as TransitionType)}
                aria-label="Transition style"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              >
                <option value="fade" className="bg-[#1b1511] text-white">Fade</option>
                <option value="slide" className="bg-[#1b1511] text-white">Slide</option>
                <option value="cut" className="bg-[#1b1511] text-white">Cut</option>
              </select>
            </div>

            <div className="rounded-xl bg-[#1b1511] border border-[#2d2119] px-3.5 py-3 space-y-2">
              <div className="flex justify-between text-[13px]">
                <span className="font-semibold text-[#f2ede8]">Duration</span>
                <span className="font-mono text-[#fbbf24]">{transitionDurationMs}ms</span>
              </div>
              <input
                type="range"
                min={100}
                max={1200}
                step={50}
                value={transitionDurationMs}
                onChange={(e) => onChangeTransitionDuration(Number(e.target.value))}
                className="hc-slider"
              />
            </div>

            <button
              type="button"
              onClick={onTriggerTransition}
              className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#e8430a] to-[#ff6b1a] hover:brightness-110 text-white text-[13px] font-black uppercase tracking-wider shadow-lg touch-manipulation active:scale-[0.99] cursor-pointer"
            >
              Trigger Transition
            </button>
          </div>
        </>
      )}

      {/* ════ TAB 4: BRAND, OVERLAYS & CHAT ════ */}
      {activeTab === 'adjust' && (
        <>
          <div className={sectionLabelCls}>Watermark &amp; Branding</div>
          <div className="space-y-2">
            <button
              type="button"
              role="switch"
              aria-checked={isLogoEnabled}
              onClick={() => onUpdateBrandKit({ ...brandKit, logoEnabled: !isLogoEnabled })}
              className={`${rowCls} cursor-pointer active:scale-[0.99]`}
            >
              <span className="text-[13px] font-semibold text-[#f2ede8]">Show Watermark</span>
              <CourtSwitchVisual checked={isLogoEnabled} />
            </button>

            <div className="rounded-xl bg-[#1b1511] border border-[#2d2119] p-3 flex items-center gap-3">
              <div className="w-16 h-12 rounded-lg bg-[#080605] border border-[#2d2119] flex items-center justify-center p-1 shrink-0">
                {isLogoEnabled && effectiveLogoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={effectiveLogoUrl}
                    alt="Brand Logo"
                    className="max-h-full max-w-full object-contain"
                    style={{ opacity: logoOpacity }}
                  />
                ) : (
                  <span className="text-[10px] text-[#d6cbbd]/50">Off</span>
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-1.5">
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
                  className="w-full h-9 rounded-lg bg-[#e8430a] hover:bg-[#ff5a1f] text-white text-[12px] font-bold flex items-center justify-center gap-1.5 touch-manipulation cursor-pointer"
                >
                  <Upload size={13} />
                  <span>{isProcessingLogo ? 'Uploading...' : 'Upload Logo'}</span>
                </button>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateBrandKit({ ...brandKit, logoUrl: DEFAULT_HOOP_CULTURE_LOGO, logoEnabled: true })}
                    className="flex-1 h-7 rounded-lg bg-[#241b15] hover:bg-[#2f231b] border border-[#3a2818] text-[10px] font-bold text-[#f2ede8] touch-manipulation cursor-pointer"
                  >
                    Official
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateBrandKit({ ...brandKit, logoUrl: '/hoop-culture-logo.jpg', logoEnabled: true })}
                    className="flex-1 h-7 rounded-lg bg-[#241b15] hover:bg-[#2f231b] border border-[#3a2818] text-[10px] font-bold text-[#f2ede8] touch-manipulation cursor-pointer"
                  >
                    Emblem
                  </button>
                </div>
              </div>
            </div>
            {logoUploadError && <div className="text-[11px] text-rose-400 px-1">{logoUploadError}</div>}

            {/* Full-Row Native Watermark Position Picker */}
            <div className={pickerRowCls}>
              <span className="text-[13px] font-semibold text-[#f2ede8]">Position</span>
              <span className="flex items-center gap-1 text-[13px] font-semibold text-[#ff6b1a]">
                <span>{positionLabel}</span>
                <ChevronsUpDown size={14} className="shrink-0 opacity-80" />
              </span>
              <select
                value={brandKit.logoPosition}
                onChange={(e) =>
                  onUpdateBrandKit({
                    ...brandKit,
                    logoPosition: e.target.value as BrandKit['logoPosition'],
                  })
                }
                aria-label="Watermark position"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              >
                <option value="top-left" className="bg-[#1b1511] text-white">Top Left</option>
                <option value="top-right" className="bg-[#1b1511] text-white">Top Right</option>
                <option value="bottom-left" className="bg-[#1b1511] text-white">Bottom Left</option>
                <option value="bottom-right" className="bg-[#1b1511] text-white">Bottom Right</option>
              </select>
            </div>

            <div className="rounded-xl bg-[#1b1511] border border-[#2d2119] px-3.5 py-3 space-y-2.5">
              <div>
                <div className="flex justify-between text-[11px] text-[#d6cbbd]/75 mb-1">
                  <span>Size</span>
                  <span className="font-mono text-[#f2ede8]">{logoWidth}px</span>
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
                  className="hc-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-[#d6cbbd]/75 mb-1">
                  <span>Opacity</span>
                  <span className="font-mono text-[#f2ede8]">{Math.round(logoOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={Math.round(logoOpacity * 100)}
                  onChange={(e) => onUpdateBrandKit({ ...brandKit, logoOpacity: Number(e.target.value) / 100 })}
                  className="hc-slider"
                />
              </div>
            </div>
          </div>

          <div className={sectionLabelCls}>Broadcast Overlays</div>
          <div className="space-y-2">
            <button
              type="button"
              role="switch"
              aria-checked={tickerConfig.enabled}
              onClick={() => onUpdateTicker({ ...tickerConfig, enabled: !tickerConfig.enabled })}
              className={`${rowCls} cursor-pointer active:scale-[0.99]`}
            >
              <span className="text-[13px] font-semibold text-[#f2ede8]">News Ticker</span>
              <CourtSwitchVisual checked={tickerConfig.enabled} />
            </button>
            {tickerConfig.enabled && (
              <input
                type="text"
                value={tickerConfig.text}
                onChange={(e) => onUpdateTicker({ ...tickerConfig, text: e.target.value })}
                className="w-full h-11 rounded-xl bg-[#1b1511] border border-[#2d2119] px-3.5 text-[12px] text-[#f2ede8] focus:outline-none focus:ring-1 focus:ring-[#e8430a]"
                placeholder="Scrolling ticker message..."
              />
            )}

            <button
              type="button"
              role="switch"
              aria-checked={Boolean(activeBanner)}
              onClick={() =>
                onToggleBanner(
                  !activeBanner
                    ? {
                        id: `banner-${Date.now()}`,
                        enabled: true,
                        title: bannerTitle,
                        subtitle: bannerSubtitle,
                        theme: 'sports',
                      }
                    : null
                )
              }
              className={`${rowCls} cursor-pointer active:scale-[0.99]`}
            >
              <span className="text-[13px] font-semibold text-[#f2ede8]">Lower-Third Banner</span>
              <CourtSwitchVisual checked={Boolean(activeBanner)} />
            </button>
            {activeBanner && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={bannerTitle}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setBannerTitle(nextTitle);
                    onToggleBanner({ ...activeBanner, title: nextTitle, subtitle: bannerSubtitle });
                  }}
                  className="h-10 rounded-xl bg-[#1b1511] border border-[#2d2119] px-3 text-[12px] text-[#f2ede8] focus:outline-none focus:border-[#e8430a]"
                  placeholder="Title"
                />
                <input
                  type="text"
                  value={bannerSubtitle}
                  onChange={(e) => {
                    const nextSubtitle = e.target.value;
                    setBannerSubtitle(nextSubtitle);
                    onToggleBanner({ ...activeBanner, title: bannerTitle, subtitle: nextSubtitle });
                  }}
                  className="h-10 rounded-xl bg-[#1b1511] border border-[#2d2119] px-3 text-[12px] text-[#f2ede8] focus:outline-none focus:border-[#e8430a]"
                  placeholder="Subtitle"
                />
              </div>
            )}
          </div>

          <div className={sectionLabelCls}>Stream Chat</div>
          <div className="rounded-xl bg-[#1b1511] border border-[#2d2119] p-2.5 space-y-2">
            <div className="max-h-28 overflow-y-auto space-y-1">
              {chatMessages.slice(0, 6).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onHighlightChat(highlightedChat?.id === m.id ? null : m)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-[11px] touch-manipulation transition cursor-pointer ${
                    highlightedChat?.id === m.id
                      ? 'bg-[#e8430a]/25 text-white ring-1 ring-[#e8430a]'
                      : 'bg-[#120e0b] text-[#d6cbbd]'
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
                placeholder="Send message..."
                className="flex-1 h-10 rounded-lg bg-[#120e0b] border border-[#2d2119] px-3 text-[12px] text-[#f2ede8] focus:outline-none focus:border-[#e8430a]"
              />
              <button
                type="submit"
                className="w-10 h-10 rounded-lg bg-[#e8430a] hover:bg-[#ff5a1f] text-white flex items-center justify-center shrink-0 touch-manipulation cursor-pointer"
                aria-label="Send chat message"
              >
                <Send size={14} />
              </button>
            </form>
          </div>
        </>
      )}

      {/* ════ TAB 5: COURT SCENES DECK ════ */}
      {activeTab === 'scenes' && (
        <>
          <div className={sectionLabelCls}>Court Scenes Deck</div>
          <div className="grid grid-cols-2 gap-2.5">
            {scenes.map((sc) => {
              const isActive = sc.id === activeSceneId;
              const label = getShortSceneLabel(sc.name, sc.id);
              const variant = getSceneVariant(sc.name, sc.id);
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScene(sc.id)}
                  className="text-left group space-y-1.5 touch-manipulation active:scale-[0.98] transition cursor-pointer"
                >
                  <div
                    className={`relative w-full aspect-video rounded-xl overflow-hidden transition ${
                      isActive
                        ? 'ring-2 ring-[#e8430a] shadow-[0_0_0_3px_rgba(232,67,10,0.22)]'
                        : 'ring-1 ring-[#3a2818] group-hover:ring-[#ff6b1a]/60'
                    }`}
                  >
                    <ScenePreviewGlyph variant={variant} count={sc.sources.length} />
                    {isActive && (
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#e8430a] text-white text-[8px] font-black uppercase tracking-wider">
                        ON AIR
                      </span>
                    )}
                    {isActive && (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#fbbf24] text-[#080605] flex items-center justify-center">
                        <Check size={10} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                  <div className={`text-[11px] font-bold truncate px-0.5 ${isActive ? 'text-[#fbbf24]' : 'text-[#d6cbbd]/80'}`}>
                    {label}
                  </div>
                </button>
              );
            })}
          </div>

          <div className={sectionLabelCls}>Manage Scene</div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onAddScene(`Scene ${scenes.length + 1}`)}
              className="min-h-[44px] rounded-xl bg-[#1b1511] border border-[#2d2119] hover:border-[#ff6b1a]/50 text-[#f2ede8] text-[11px] font-bold flex items-center justify-center gap-1 touch-manipulation cursor-pointer"
            >
              <Plus size={14} className="text-[#ff6b1a]" />
              <span>New</span>
            </button>
            <button
              type="button"
              onClick={() => onDuplicateScene(editingSceneId)}
              className="min-h-[44px] rounded-xl bg-[#1b1511] border border-[#2d2119] hover:border-[#ff6b1a]/50 text-[#f2ede8] text-[11px] font-bold flex items-center justify-center gap-1 touch-manipulation cursor-pointer"
            >
              <Copy size={13} />
              <span>Copy</span>
            </button>
            <button
              type="button"
              disabled={scenes.length <= 1}
              onClick={() => onDeleteScene(editingSceneId)}
              className="min-h-[44px] rounded-xl bg-[#1b1511] border border-[#2d2119] text-rose-300 disabled:opacity-40 text-[11px] font-bold flex items-center justify-center gap-1 touch-manipulation cursor-pointer"
            >
              <Trash2 size={13} />
              <span>Delete</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
