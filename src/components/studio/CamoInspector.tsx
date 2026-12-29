'use client';

import React, { useRef, useState } from 'react';
import {
  Video,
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
  Camera,
  Tv,
  Check,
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
import { CamoPanelTab } from '@/components/studio/CamoGlassControls';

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

function getSceneVariant(name: string, id: string): 'scripps' | 'nba2' | 'fullscreen' | 'nbc' | 'classic' | 'court' | 'custom' {
  const hay = `${name} ${id}`.toLowerCase();
  if (hay.includes('scripps') || hay.includes('stadium') || hay.includes('pill')) return 'scripps';
  if (hay.includes('nba2') || hay.includes('scorebug 2') || hay.includes('nbaoverlay2')) return 'nba2';
  if (hay.includes('fullscreen') || hay.includes('lower third')) return 'fullscreen';
  if (hay.includes('nbc')) return 'nbc';
  if (hay.includes('classic') || hay.includes('nbaoverlay')) return 'classic';
  if (hay.includes('court') || hay.includes('camera')) return 'court';
  return 'custom';
}

const CamoSwitch: React.FC<{ checked: boolean; onChange: (next: boolean) => void; label?: string }> = ({
  checked,
  onChange,
  label,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
      checked ? 'bg-[#e8430a] justify-end' : 'bg-white/15 justify-start'
    }`}
  >
    <span className="w-5 h-5 rounded-full bg-white shadow-md block" />
  </button>
);

const SOURCE_TYPES: { type: SourceType; label: string; icon: React.ReactNode }[] = [
  { type: 'camera', label: 'Camera Feed', icon: <Camera size={13} className="text-emerald-400" /> },
  { type: 'browser_url', label: 'Browser Overlay', icon: <Globe size={13} className="text-sky-400" /> },
  { type: 'scoreboard', label: 'Scoreboard HUD', icon: <Tv size={13} className="text-[#ff6b1a]" /> },
  { type: 'video_media', label: 'Video / MP4', icon: <Film size={13} className="text-amber-400" /> },
  { type: 'image', label: 'Image / Logo', icon: <ImageIcon size={13} className="text-pink-400" /> },
  { type: 'text', label: 'Text / Banner', icon: <Type size={13} className="text-purple-400" /> },
  { type: 'color_solid', label: 'Color Plate', icon: <Square size={13} className="text-slate-300" /> },
];

const ScenePreviewGlyph: React.FC<{ variant: ReturnType<typeof getSceneVariant>; count: number }> = ({
  variant,
  count,
}) => (
  <div className="absolute inset-0 bg-gradient-to-b from-[#211e29] to-[#121118] overflow-hidden">
    <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-white/[0.06]" />
    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border border-white/[0.07]" />
    {variant === 'scripps' && (
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[78%] h-3.5 rounded-full bg-black/80 border border-white/20 flex items-center overflow-hidden">
        <div className="h-full w-[38%] bg-gradient-to-r from-[#b91c1c] to-[#7f1d1d]" />
        <div className="h-full w-[24%] bg-white/90 rounded-full flex items-center justify-center">
          <span className="w-1.5 h-1.5 rounded-full bg-[#e8430a]" />
        </div>
        <div className="h-full w-[38%] bg-gradient-to-l from-[#1d4ed8] to-[#1e3a8a]" />
      </div>
    )}
    {variant === 'nba2' && (
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-0.5">
        <span className="w-6 h-3 rounded-sm bg-[#b91c1c]" />
        <span className="w-6 h-3 rounded-sm bg-[#1d4ed8]" />
        <span className="w-5 h-3 rounded-sm bg-black/85 border border-white/20" />
      </div>
    )}
    {variant === 'fullscreen' && (
      <div className="absolute bottom-0 inset-x-0 h-3.5 bg-gradient-to-r from-[#1e293b] via-[#0f172a] to-[#1e293b] border-t border-[#e8430a]/60 flex items-center justify-center gap-1">
        <span className="w-3.5 h-1 rounded-full bg-[#b91c1c]" />
        <span className="w-5 h-1 rounded-full bg-white/60" />
        <span className="w-3.5 h-1 rounded-full bg-[#2563eb]" />
      </div>
    )}
    {variant === 'nbc' && (
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[72%] h-3 rounded-sm bg-black/85 border-t border-amber-400/80 flex items-center justify-between px-1.5">
        <span className="w-4 h-1 rounded-full bg-white/70" />
        <span className="w-2 h-1 rounded-full bg-amber-400" />
        <span className="w-4 h-1 rounded-full bg-white/70" />
      </div>
    )}
    {variant === 'classic' && (
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[82%] h-3 rounded-sm bg-black/85 border border-white/20 flex items-center gap-0.5 px-1">
        <span className="flex-1 h-1.5 rounded-[1px] bg-[#dc2626]/90" />
        <span className="w-3 h-1.5 rounded-[1px] bg-white/80" />
        <span className="flex-1 h-1.5 rounded-[1px] bg-[#2563eb]/90" />
      </div>
    )}
    {variant === 'court' && (
      <>
        <div className="absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-white/30" />
        <div className="absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-white/30" />
        <div className="absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l border-white/30" />
        <div className="absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-white/30" />
      </>
    )}
    {variant === 'custom' && (
      <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/70 border border-white/15 text-[9px] font-mono text-slate-300">
        {count}L
      </div>
    )}
  </div>
);

interface CamoInspectorProps {
  activeTab: CamoPanelTab;
  bottomSafePadding?: boolean;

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

export const CamoInspector: React.FC<CamoInspectorProps> = (props) => {
  const {
    activeTab,
    bottomSafePadding = false,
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

  const [cameraSlot, setCameraSlot] = useState<1 | 2>(isScreenSharing ? 2 : 1);
  const [layersSubMode, setLayersSubMode] = useState<'scoreboard' | 'layers'>('scoreboard');
  const [scoreboardSubMode, setScoreboardSubMode] = useState<'control' | 'shotclock' | 'camera'>('control');
  const [showAddLayerMenu, setShowAddLayerMenu] = useState(false);
  const [isProcessingLogo, setIsProcessingLogo] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [bannerTitle, setBannerTitle] = useState('HOOP CULTURE CHAMPIONSHIPS');
  const [bannerSubtitle, setBannerSubtitle] = useState('LIVE COURTSIDE BROADCAST');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const editingScene = scenes.find((s) => s.id === editingSceneId) || scenes[0];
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
    'w-full min-h-[44px] rounded-xl bg-[#1c1b23] px-3.5 py-2 flex items-center justify-between gap-2';
  const sectionLabelCls = 'text-[12px] font-medium text-slate-400 px-1 pt-2 pb-1';
  const bodyPad = bottomSafePadding ? 'px-3.5 pb-[calc(6rem+env(safe-area-inset-bottom))]' : 'px-3.5 pb-4';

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
      <div className={`w-full h-full flex flex-col bg-[#131218] text-white select-none overflow-hidden px-3.5 pt-2 ${bottomSafePadding ? 'pb-[calc(5.25rem+env(safe-area-inset-bottom))]' : 'pb-3'}`}>
        <div className="grid grid-cols-2 gap-2 shrink-0 pb-2.5">
          <button
            type="button"
            onClick={() => setLayersSubMode('scoreboard')}
            className="h-10 rounded-xl bg-[#1c1b23] border border-[#e8430a] text-white text-[12px] font-semibold flex items-center justify-center gap-1.5 shadow-[0_0_0_1px_rgba(232,67,10,0.25)]"
          >
            <Tv size={14} className="text-[#ff6b1a]" />
            <span>Scoreboard</span>
          </button>
          <button
            type="button"
            onClick={() => setLayersSubMode('layers')}
            className="h-10 rounded-xl bg-[#1c1b23] border border-transparent text-slate-400 hover:text-white text-[12px] font-semibold flex items-center justify-center gap-1.5"
          >
            <span>Layers ({sortedSources.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 pb-2">
          <div className="flex items-center gap-1 bg-[#1c1b23] p-0.5 rounded-xl flex-1">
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
                className={`flex-1 h-8 rounded-lg text-[11px] font-semibold transition ${
                  scoreboardSubMode === m.id ? 'bg-[#e8430a] text-white' : 'text-slate-400 hover:text-white'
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
            className="w-9 h-9 rounded-xl bg-[#1c1b23] text-slate-300 hover:text-white flex items-center justify-center shrink-0"
            title="Open in new tab"
          >
            <ExternalLink size={14} />
          </a>
        </div>

        <div className="flex-1 min-h-0 rounded-2xl overflow-hidden border border-white/10 bg-[#0b0a0e]">
          <iframe
            key={embeddedBoardUrl}
            src={embeddedBoardUrl}
            className="w-full h-full border-0 bg-[#0b0a0e]"
            title="Hoop Culture Scoreboard Controller"
            allow="camera; microphone; autoplay"
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full h-full overflow-y-auto no-scrollbar bg-[#131218] text-white select-none pt-2 space-y-2 ${bodyPad}`}>
      {/* ════ TAB 1: CAMERA (Exact Camo Studio Layout) ════ */}
      {activeTab === 'camera' && (
        <>
          {/* Segmented Source Toggle [ 📹 1 | 📹 2 ] */}
          <div className="grid grid-cols-2 gap-2 pb-1">
            <button
              type="button"
              onClick={() => {
                setCameraSlot(1);
                if (isScreenSharing) onToggleScreenShare();
              }}
              className={`h-11 rounded-xl bg-[#1c1b23] flex items-center justify-center gap-1.5 text-[14px] font-bold transition ${
                cameraSlot === 1
                  ? 'border border-[#e8430a] text-white shadow-[0_0_0_1px_rgba(232,67,10,0.3)]'
                  : 'border border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Video size={17} />
              <span>1</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCameraSlot(2);
                if (!isScreenSharing) onToggleScreenShare();
              }}
              className={`h-11 rounded-xl bg-[#1c1b23] flex items-center justify-center gap-1.5 text-[14px] font-bold transition ${
                cameraSlot === 2
                  ? 'border border-[#e8430a] text-white shadow-[0_0_0_1px_rgba(232,67,10,0.3)]'
                  : 'border border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Monitor size={16} />
              <span>2</span>
            </button>
          </div>

          <div className={sectionLabelCls}>Video</div>
          <div className="space-y-2">
            <div className={rowCls}>
              <span className="text-[13px] font-medium text-white">Type</span>
              <button
                type="button"
                onClick={onToggleScreenShare}
                className="flex items-center gap-1 text-[13px] font-medium text-[#ff6b1a]"
              >
                <span>{isScreenSharing ? 'Screen' : 'Camera'}</span>
                <ChevronsUpDown size={13} className="opacity-70" />
              </button>
            </div>

            <div className={rowCls}>
              <span className="text-[13px] font-medium text-white shrink-0">Device</span>
              <div className="relative flex items-center gap-1 min-w-0 justify-end">
                <select
                  value={selectedVideoDeviceId}
                  onChange={(e) => onSelectVideoDevice(e.target.value)}
                  className="appearance-none bg-transparent text-right text-[13px] font-medium text-[#ff6b1a] pr-4 focus:outline-none truncate max-w-[175px] cursor-pointer"
                >
                  <option value="" className="bg-[#1c1b23] text-white">
                    {hasCamera ? 'Wide 1x' : 'Reconnect Cam'}
                  </option>
                  {videoDevices.map((dev, idx) => (
                    <option key={dev.deviceId || idx} value={dev.deviceId} className="bg-[#1c1b23] text-white">
                      {dev.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
                <ChevronsUpDown size={13} className="text-[#ff6b1a]/70 absolute right-0 pointer-events-none" />
              </div>
            </div>

            <div className={rowCls}>
              <span className="text-[13px] font-medium text-white">Resolution</span>
              <div className="relative flex items-center">
                <select
                  value={proCameraSettings.resolutionPreset}
                  onChange={(e) =>
                    onSelectCameraResolution(e.target.value as '720p30' | '1080p30' | '1080p60')
                  }
                  className="appearance-none bg-transparent text-right text-[13px] font-medium text-[#ff6b1a] pr-4 focus:outline-none cursor-pointer"
                >
                  <option value="720p30" className="bg-[#1c1b23] text-white">720p 30fps</option>
                  <option value="1080p30" className="bg-[#1c1b23] text-white">1080p 30fps</option>
                  <option value="1080p60" className="bg-[#1c1b23] text-white">1080p 60fps</option>
                </select>
                <ChevronsUpDown size={13} className="text-[#ff6b1a]/70 absolute right-0 pointer-events-none" />
              </div>
            </div>

            <div className={rowCls}>
              <span className="text-[13px] font-medium text-white">Lens Facing</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onRetryCamera}
                  className="text-[12px] font-medium text-slate-400 hover:text-white"
                >
                  Sync
                </button>
                <button
                  type="button"
                  onClick={onFlipCamera}
                  className="flex items-center gap-1 text-[13px] font-medium text-[#ff6b1a]"
                >
                  <span>Flip</span>
                  <ChevronsUpDown size={13} className="opacity-70" />
                </button>
              </div>
            </div>
          </div>

          <div className={sectionLabelCls}>Image Enhancements</div>
          <div className="space-y-2">
            <div className={rowCls}>
              <span className="text-[13px] font-medium text-white">Mirror Video</span>
              <CamoSwitch
                checked={proCameraSettings.mirror}
                onChange={(v) => onUpdateProCamera({ mirror: v })}
                label="Mirror video"
              />
            </div>

            <div className={rowCls}>
              <span className="text-[13px] font-medium text-white">Alignment Grid</span>
              <CamoSwitch checked={showGrid} onChange={onToggleGrid} label="Alignment grid" />
            </div>

            {cameraCapabilities.torchSupported && (
              <div className={rowCls}>
                <span className="text-[13px] font-medium text-white">Spotlight</span>
                <CamoSwitch
                  checked={proCameraSettings.torch}
                  onChange={(v) => onUpdateProCamera({ torch: v })}
                  label="Spotlight torch"
                />
              </div>
            )}

            <div className="rounded-xl bg-[#1c1b23] px-3.5 py-2.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-white">Color &amp; Exposure</span>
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
                  className="text-[12px] font-medium text-[#ff6b1a]"
                >
                  Reset
                </button>
              </div>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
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
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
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
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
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
              </div>
            </div>
          </div>

          <div className={sectionLabelCls}>Composition</div>
          <div className="rounded-xl bg-[#1c1b23] px-3.5 py-2.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-white">Zoom</span>
              <span className="text-[13px] font-mono font-semibold text-[#ff6b1a]">
                {proCameraSettings.zoom.toFixed(1)}x
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1 bg-black/30 p-0.5 rounded-lg">
              {[1, 2, 3, 5].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() =>
                    onUpdateProCamera({ zoom: z, ...(z === 1 ? { panX: 0, panY: 0 } : {}) })
                  }
                  className={`h-7 rounded-md text-[11px] font-bold transition ${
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
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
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
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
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
          </div>
        </>
      )}

      {/* ════ TAB 2: AUDIO ════ */}
      {activeTab === 'audio' && (
        <>
          <div className={sectionLabelCls}>Audio Input</div>
          <div className="space-y-2">
            <div className={rowCls}>
              <span className="text-[13px] font-medium text-white">Microphone</span>
              <div className="relative flex items-center">
                <select
                  value={selectedAudioDeviceId}
                  onChange={(e) => onSelectAudioDevice(e.target.value)}
                  className="appearance-none bg-transparent text-right text-[13px] font-medium text-[#ff6b1a] pr-4 focus:outline-none truncate max-w-[160px] cursor-pointer"
                >
                  <option value="" className="bg-[#1c1b23] text-white">Default Mic</option>
                  {audioDevices.map((dev, idx) => (
                    <option key={dev.deviceId || idx} value={dev.deviceId} className="bg-[#1c1b23] text-white">
                      {dev.label || `Mic ${idx + 1}`}
                    </option>
                  ))}
                </select>
                <ChevronsUpDown size={13} className="text-[#ff6b1a]/70 absolute right-0 pointer-events-none" />
              </div>
            </div>

            <div className={rowCls}>
              <span className="text-[13px] font-medium text-white">Mute Microphone</span>
              <CamoSwitch checked={micMuted} onChange={() => onToggleMicMute()} label="Mute microphone" />
            </div>

            <div className="rounded-xl bg-[#1c1b23] px-3.5 py-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-white">Input Gain</span>
                <span className="text-[13px] font-mono text-[#ff6b1a]">{micVolume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={150}
                value={micVolume}
                onChange={(e) => onChangeMicVolume(Number(e.target.value))}
                className="camo-slider"
              />
              <div className="h-2 rounded-full bg-black/60 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-75 ${
                    micMuted
                      ? 'bg-slate-600'
                      : audioLevel > 80
                        ? 'bg-rose-500'
                        : audioLevel > 50
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                  }`}
                  style={{ width: `${micMuted ? 0 : Math.min(100, audioLevel)}%` }}
                />
              </div>
            </div>
          </div>

          <div className={sectionLabelCls}>Broadcast Playback</div>
          <div className="space-y-2">
            <button
              type="button"
              onClick={onTriggerInstantReplay}
              className={`${rowCls} active:scale-[0.99]`}
            >
              <span className="text-[13px] font-medium text-white flex items-center gap-2">
                <Zap size={15} className="text-amber-300" />
                <span>10s Slow-Mo Replay</span>
              </span>
              <span className="text-[13px] font-medium text-[#ff6b1a]">Play</span>
            </button>

            {!recordingState.isRecording && recordingState.recordedBytes > 0 && (
              <button
                type="button"
                onClick={onDownloadRecording}
                className={`${rowCls} active:scale-[0.99]`}
              >
                <span className="text-[13px] font-medium text-white flex items-center gap-2">
                  <Download size={15} className="text-emerald-400" />
                  <span>Local Recording</span>
                </span>
                <span className="text-[13px] font-medium text-emerald-400">Save MP4</span>
              </button>
            )}
          </div>
        </>
      )}

      {/* ════ TAB 3: LAYERS VIEW (when toggled off Scoreboard) ════ */}
      {activeTab === 'layers' && (
        <>
          <div className="grid grid-cols-2 gap-2 pb-1">
            <button
              type="button"
              onClick={() => setLayersSubMode('scoreboard')}
              className="h-10 rounded-xl bg-[#1c1b23] border border-transparent text-slate-400 hover:text-white text-[12px] font-semibold flex items-center justify-center gap-1.5"
            >
              <Tv size={14} />
              <span>Scoreboard</span>
            </button>
            <button
              type="button"
              onClick={() => setLayersSubMode('layers')}
              className="h-10 rounded-xl bg-[#1c1b23] border border-[#e8430a] text-white text-[12px] font-semibold flex items-center justify-center gap-1.5 shadow-[0_0_0_1px_rgba(232,67,10,0.25)]"
            >
              <span>Layers ({sortedSources.length})</span>
            </button>
          </div>

          <div className="flex items-center justify-between px-1 pt-1">
            <span className="text-[12px] font-medium text-slate-400">Active Scene Layers</span>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAddLayerMenu((v) => !v)}
                className="text-[12px] font-semibold text-[#ff6b1a] flex items-center gap-1"
              >
                <Plus size={14} />
                <span>Add</span>
              </button>
              {showAddLayerMenu && (
                <div className="absolute right-0 top-7 w-44 bg-[#1c1b23] border border-white/15 rounded-2xl shadow-2xl py-1 z-30">
                  {SOURCE_TYPES.map((st) => (
                    <button
                      key={st.type}
                      type="button"
                      onClick={() => {
                        onAddSource(st.type);
                        setShowAddLayerMenu(false);
                      }}
                      className="w-full px-3 py-2 text-left text-[12px] font-medium text-white hover:bg-white/10 flex items-center gap-2"
                    >
                      {st.icon}
                      <span>{st.label}</span>
                    </button>
                  ))}
                </div>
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
                  className={`rounded-xl bg-[#1c1b23] px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer border transition ${
                    selected ? 'border-[#e8430a]' : 'border-transparent'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-medium text-white truncate">{src.name}</div>
                    <div className="text-[10px] text-slate-500 uppercase font-mono">{src.type}</div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button type="button" onClick={() => onMoveSourceOrder(src.id, 'up')} className="p-1 text-slate-400 hover:text-white"><ArrowUp size={13} /></button>
                    <button type="button" onClick={() => onMoveSourceOrder(src.id, 'down')} className="p-1 text-slate-400 hover:text-white"><ArrowDown size={13} /></button>
                    <button type="button" onClick={() => onToggleSourceVisibility(src.id)} className="p-1 text-slate-400 hover:text-white">
                      {src.visible ? <Eye size={13} /> : <EyeOff size={13} className="text-slate-600" />}
                    </button>
                    <button type="button" onClick={() => onToggleSourceLock(src.id)} className="p-1 text-slate-400 hover:text-white">
                      {src.locked ? <Lock size={13} className="text-amber-400" /> : <Unlock size={13} />}
                    </button>
                    <button type="button" onClick={() => onOpenSourceProperties(src.id)} className="p-1 text-slate-400 hover:text-white"><Settings2 size={13} /></button>
                    <button type="button" onClick={() => onDeleteSource(src.id)} className="p-1 text-slate-400 hover:text-rose-400"><Trash2 size={13} /></button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className={sectionLabelCls}>Transitions</div>
          <div className="space-y-2">
            <div className={rowCls}>
              <span className="text-[13px] font-medium text-white">Style</span>
              <div className="relative flex items-center">
                <select
                  value={transitionType}
                  onChange={(e) => onChangeTransitionType(e.target.value as TransitionType)}
                  className="appearance-none bg-transparent text-right text-[13px] font-medium text-[#ff6b1a] pr-4 focus:outline-none capitalize cursor-pointer"
                >
                  <option value="fade" className="bg-[#1c1b23] text-white">Fade</option>
                  <option value="slide" className="bg-[#1c1b23] text-white">Slide</option>
                  <option value="cut" className="bg-[#1c1b23] text-white">Cut</option>
                </select>
                <ChevronsUpDown size={13} className="text-[#ff6b1a]/70 absolute right-0 pointer-events-none" />
              </div>
            </div>

            <div className="rounded-xl bg-[#1c1b23] px-3.5 py-2.5 space-y-2">
              <div className="flex justify-between text-[13px]">
                <span className="font-medium text-white">Duration</span>
                <span className="font-mono text-[#ff6b1a]">{transitionDurationMs}ms</span>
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
              className="w-full h-11 rounded-xl bg-[#e8430a] hover:bg-[#ff5a1f] text-white text-[13px] font-semibold active:scale-[0.99]"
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
            <div className={rowCls}>
              <span className="text-[13px] font-medium text-white">Show Watermark</span>
              <CamoSwitch
                checked={isLogoEnabled}
                onChange={(v) => onUpdateBrandKit({ ...brandKit, logoEnabled: v })}
                label="Show watermark"
              />
            </div>

            <div className="rounded-xl bg-[#1c1b23] p-3 flex items-center gap-3">
              <div className="w-16 h-12 rounded-lg bg-[#0b0a0e] border border-white/10 flex items-center justify-center p-1 shrink-0">
                {isLogoEnabled && effectiveLogoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={effectiveLogoUrl}
                    alt="Brand Logo"
                    className="max-h-full max-w-full object-contain"
                    style={{ opacity: logoOpacity }}
                  />
                ) : (
                  <span className="text-[9px] text-slate-500">Off</span>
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
                  className="w-full h-8 rounded-lg bg-[#e8430a] text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                >
                  <Upload size={12} />
                  <span>{isProcessingLogo ? 'Uploading...' : 'Upload Logo'}</span>
                </button>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdateBrandKit({ ...brandKit, logoUrl: DEFAULT_HOOP_CULTURE_LOGO, logoEnabled: true })}
                    className="flex-1 h-6 rounded bg-white/5 text-[10px] text-slate-300 hover:text-white"
                  >
                    Official
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateBrandKit({ ...brandKit, logoUrl: '/hoop-culture-logo.jpg', logoEnabled: true })}
                    className="flex-1 h-6 rounded bg-white/5 text-[10px] text-slate-300 hover:text-white"
                  >
                    Emblem
                  </button>
                </div>
              </div>
            </div>
            {logoUploadError && <div className="text-[11px] text-rose-400 px-1">{logoUploadError}</div>}

            <div className={rowCls}>
              <span className="text-[13px] font-medium text-white">Position</span>
              <div className="relative flex items-center">
                <select
                  value={brandKit.logoPosition}
                  onChange={(e) =>
                    onUpdateBrandKit({
                      ...brandKit,
                      logoPosition: e.target.value as BrandKit['logoPosition'],
                    })
                  }
                  className="appearance-none bg-transparent text-right text-[13px] font-medium text-[#ff6b1a] pr-4 focus:outline-none cursor-pointer"
                >
                  <option value="top-left" className="bg-[#1c1b23] text-white">Top Left</option>
                  <option value="top-right" className="bg-[#1c1b23] text-white">Top Right</option>
                  <option value="bottom-left" className="bg-[#1c1b23] text-white">Bottom Left</option>
                  <option value="bottom-right" className="bg-[#1c1b23] text-white">Bottom Right</option>
                </select>
                <ChevronsUpDown size={13} className="text-[#ff6b1a]/70 absolute right-0 pointer-events-none" />
              </div>
            </div>

            <div className="rounded-xl bg-[#1c1b23] px-3.5 py-2.5 space-y-2.5">
              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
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
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Opacity</span>
                  <span className="font-mono text-white">{Math.round(logoOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={Math.round(logoOpacity * 100)}
                  onChange={(e) => onUpdateBrandKit({ ...brandKit, logoOpacity: Number(e.target.value) / 100 })}
                  className="camo-slider"
                />
              </div>
            </div>
          </div>

          <div className={sectionLabelCls}>Broadcast Overlays</div>
          <div className="space-y-2">
            <div className={rowCls}>
              <span className="text-[13px] font-medium text-white">News Ticker</span>
              <CamoSwitch
                checked={tickerConfig.enabled}
                onChange={(v) => onUpdateTicker({ ...tickerConfig, enabled: v })}
                label="News ticker"
              />
            </div>
            {tickerConfig.enabled && (
              <input
                type="text"
                value={tickerConfig.text}
                onChange={(e) => onUpdateTicker({ ...tickerConfig, text: e.target.value })}
                className="w-full h-11 rounded-xl bg-[#1c1b23] px-3.5 text-[12px] text-white focus:outline-none focus:ring-1 focus:ring-[#e8430a]"
                placeholder="Scrolling ticker message..."
              />
            )}

            <div className={rowCls}>
              <span className="text-[13px] font-medium text-white">Lower-Third Banner</span>
              <CamoSwitch
                checked={Boolean(activeBanner)}
                onChange={(v) =>
                  onToggleBanner(
                    v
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
                label="Lower-third banner"
              />
            </div>
            {activeBanner && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={bannerTitle}
                  onChange={(e) => setBannerTitle(e.target.value)}
                  className="h-10 rounded-xl bg-[#1c1b23] px-3 text-[11px] text-white"
                  placeholder="Title"
                />
                <input
                  type="text"
                  value={bannerSubtitle}
                  onChange={(e) => setBannerSubtitle(e.target.value)}
                  className="h-10 rounded-xl bg-[#1c1b23] px-3 text-[11px] text-white"
                  placeholder="Subtitle"
                />
              </div>
            )}
          </div>

          <div className={sectionLabelCls}>Stream Chat</div>
          <div className="rounded-xl bg-[#1c1b23] p-2.5 space-y-2">
            <div className="max-h-28 overflow-y-auto space-y-1">
              {chatMessages.slice(0, 6).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onHighlightChat(highlightedChat?.id === m.id ? null : m)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] transition ${
                    highlightedChat?.id === m.id
                      ? 'bg-[#e8430a]/25 text-white ring-1 ring-[#e8430a]'
                      : 'bg-black/25 text-slate-300'
                  }`}
                >
                  <span className="font-semibold text-[#ff6b1a]">{m.sender}: </span>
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
                className="flex-1 h-9 rounded-lg bg-black/30 px-2.5 text-[12px] text-white focus:outline-none"
              />
              <button
                type="submit"
                className="w-9 h-9 rounded-lg bg-[#e8430a] text-white flex items-center justify-center shrink-0"
              >
                <Send size={13} />
              </button>
            </form>
          </div>
        </>
      )}

      {/* ════ TAB 5: SCENES GALLERY (4-Square Button) ════ */}
      {activeTab === 'scenes' && (
        <>
          <div className={sectionLabelCls}>Scenes Gallery</div>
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
                  className="text-left group space-y-1.5 active:scale-[0.98] transition"
                >
                  <div
                    className={`relative w-full aspect-video rounded-xl overflow-hidden transition ${
                      isActive
                        ? 'ring-2 ring-[#e8430a] shadow-[0_0_0_3px_rgba(232,67,10,0.2)]'
                        : 'ring-1 ring-white/10 group-hover:ring-white/25'
                    }`}
                  >
                    <ScenePreviewGlyph variant={variant} count={sc.sources.length} />
                    {isActive && (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#e8430a] text-white flex items-center justify-center">
                        <Check size={10} />
                      </span>
                    )}
                  </div>
                  <div className={`text-[11px] font-medium truncate px-0.5 ${isActive ? 'text-white' : 'text-slate-400'}`}>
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
              className="h-10 rounded-xl bg-[#1c1b23] text-white text-[11px] font-medium flex items-center justify-center gap-1"
            >
              <Plus size={13} />
              <span>New</span>
            </button>
            <button
              type="button"
              onClick={() => onDuplicateScene(editingSceneId)}
              className="h-10 rounded-xl bg-[#1c1b23] text-white text-[11px] font-medium flex items-center justify-center gap-1"
            >
              <Copy size={12} />
              <span>Copy</span>
            </button>
            <button
              type="button"
              disabled={scenes.length <= 1}
              onClick={() => onDeleteScene(editingSceneId)}
              className="h-10 rounded-xl bg-[#1c1b23] text-rose-300 disabled:opacity-40 text-[11px] font-medium flex items-center justify-center gap-1"
            >
              <Trash2 size={12} />
              <span>Delete</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
