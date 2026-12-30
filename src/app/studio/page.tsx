'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { VideoCompositor } from '@/services/compositor';
import { BroadcastRecorder, DEFAULT_RECORDING_SETTINGS, LastRecordingInfo, RecordingState } from '@/services/recorder';
import { OverlayBridge } from '@/services/overlayBridge';
import { scoreboardSync, resolveScoreboardSessionUser, isSyntheticBrandEmail } from '@/services/scoreboardSync';
import { SceneStorage, DEFAULT_OBS_SCENES } from '@/services/sceneStorage';
import {
  ActiveScoreboardStyle,
  LeaguePackId,
  Scene,
  ScoreboardState,
  Source,
  SourceType,
  StreamSettings,
} from '@/types/broadcast';
import {
  LEAGUE_PACKS,
  SCOREBOARD_STYLES,
  applyScoreboardStyleToScenes,
  buildLeaguePackScenes,
  getDefaultActiveSceneId,
  getSceneLeagueTemplate,
} from '@/services/leagueTemplates';
import {
  BrandKit,
  ChatMessage,
  NewsTickerConfig,
  ParticipantFeed,
  StageLayout,
  StreamDestinations,
  StreamlabsBanner,
} from '@/types/streamlabs';
import { StreamlabsTopBar } from '@/components/streamlabs/StreamlabsTopBar';
import { PreviewStage, ProCameraCapabilities, ProCameraSettings } from '@/components/studio/PreviewStage';
import { BackstageStrip } from '@/components/streamlabs/BackstageStrip';
import { SidebarTabs } from '@/components/streamlabs/SidebarTabs';
import { SettingsModal } from '@/components/studio/SettingsModal';
import { ConnectedPlatformsModal } from '@/components/studio/ConnectedPlatformsModal';
import { SourcePropertiesModal } from '@/components/studio/SourcePropertiesModal';
import { GuestInviteModal } from '@/components/streamlabs/GuestInviteModal';
import { GoLiveModal } from '@/components/studio/GoLiveModal';
import {
  CourtSettingsPopover,
  StudioPanelTab,
} from '@/components/studio/CourtGlassControls';
import { CourtInspector } from '@/components/studio/CourtInspector';
import {
  CourtTopActionBar,
  CourtLeftSidebarHeader,
  CourtBottomScenesDrawer,
  CourtPhoneDock,
} from '@/components/studio/CourtStudioShell';
import { useDeviceLayout } from '@/hooks/useDeviceLayout';
import { StreamBandwidthPreset, TransitionType } from '@/types/broadcast';
import {
  GuestConnectionState,
  GuestDisplayMode,
  GuestHostSession,
  GuestParticipantInfo,
  sanitizeGuestRoomId,
} from '@/services/guestRtc';
import { useAuth } from '@/context/AuthContext';
import { LogIn, User as UserIcon, Shield, MapPin, ChevronDown, Zap, ArrowRight } from 'lucide-react';

const INITIAL_SCOREBOARD: ScoreboardState = {
  homeTeam: 'HOME',
  awayTeam: 'AWAY',
  homeScore: 0,
  awayScore: 0,
  period: 1,
  quarter: 1,
  gameClock: '10:00',
  gameSeconds: 600,
  isClockRunning: false,
  shotClock: 24,
  shotSeconds: 24,
  homeFouls: 0,
  awayFouls: 0,
  homeTimeouts: 2,
  awayTimeouts: 2,
  homeColor: '#1a4fa0',
  awayColor: '#c8102e',
  homeAbbr: 'HOME',
  awayAbbr: 'AWAY',
  bannerText: '',
  sponsorName: '',
  possession: 'none',
};

const DEFAULT_SETTINGS: StreamSettings = {
  rtmpsUrl: 'rtmps://live-api-s.facebook.com:443/rtmp/',
  streamKey: '',
  whipUrl: 'https://relay.hooptimes.live/whip',
  relayUrl: 'https://ezlive-relay.onrender.com',
  targetResolution: '1080p60',
  performanceProfile: 'auto',
  enableReplayBuffer: false,
  recordingSettings: DEFAULT_RECORDING_SETTINGS,
  overlayUrl: 'https://scoreboard.hoopculture.ca',
  usePostMessageBridge: true,
  transitionType: 'stinger',
  transitionDurationMs: 2000,
  scoreboardSessionUser: '',
  scoreboardManualOverride: false,
  scoreboardSyncMode: 'auto',
  fbSettings: {
    mode: 'manual',
    destinationType: 'stream_key',
    appId: '1519191979811970',
    selectedGroupId: '',
    selectedGroupName: '',
    groupStreamKey: '',
    userToken: '',
    selectedPageId: '',
    selectedPageName: '',
    selectedPageToken: '',
    broadcastTitle: 'Hoop Culture Live Broadcast',
    broadcastDescription: 'Streaming live from Hoop Culture Broadcast Studio',
  },
};

const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-welcome',
    sender: 'Hoop Culture Live',
    platform: 'studio',
    message: 'Broadcast studio ready. Facebook live comments will appear here.',
    timestamp: 'Just now',
  },
];

const DEFAULT_BRAND_KIT: BrandKit = {
  logoUrl: '/hc-live-app-icon.png',
  logoPosition: 'top-right',
  logoWidth: 140,
  logoHeight: 90,
  logoEnabled: true,
  logoOpacity: 0.92,
  primaryColor: '#e8430a',
  accentColor: '#ff6b1a',
  backgroundType: 'dark',
};

function normalizeBrandKit(kit?: unknown): BrandKit {
  const obj = kit && typeof kit === 'object' && !Array.isArray(kit) ? (kit as Partial<BrandKit>) : {};
  const merged: BrandKit = {
    ...DEFAULT_BRAND_KIT,
    ...obj,
  };
  if (!merged.logoUrl || merged.logoUrl === '/icon.svg') {
    merged.logoUrl = '/hc-live-app-icon.png';
  }
  return merged;
}

const COURT_OPTIONS = [
  'Court 1 — Championship Hardwood',
  'Court 2 — North Gym',
  'Court 3 — South Gym',
  'Court 4 — Training Facility',
];

export default function StudioPage() {
  const [leagueEmail, setLeagueEmail] = useState('');
  const [leaguePassword, setLeaguePassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { user, profile, authError, clearAuthError, signInGoogle, signInFacebook, signInWithCredentials, signOut, updateAssignedCourt, saveSessionState, commissionerAccess, recheckAccess } = useAuth();
  const [isRecheckingAccess, setIsRecheckingAccess] = useState(false);
  // One-shot deep link params from engine.hoopculture.ca / scoreboard.hoopculture.ca (?user=&court=)
  const urlPairingRef = useRef<{ user: string; court: string } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const screenShareVideoRef = useRef<HTMLVideoElement | null>(null);
  const guestVideoRef = useRef<HTMLVideoElement | null>(null);
  const guestHostRef = useRef<GuestHostSession | null>(null);

  // Live WebRTC Guest Greenroom State
  const [guestState, setGuestState] = useState<GuestConnectionState>('waiting');
  const [guestInfo, setGuestInfo] = useState<GuestParticipantInfo | null>(null);
  const [guestStream, setGuestStream] = useState<MediaStream | null>(null);
  const [guestDisplayMode, setGuestDisplayMode] = useState<GuestDisplayMode>('off');
  const [guestAudioMuted, setGuestAudioMuted] = useState<boolean>(false);
  const [guestMonitorAudio, setGuestMonitorAudio] = useState<boolean>(false);
  const [hostMediaStream, setHostMediaStream] = useState<MediaStream | null>(null);

  // Engine references
  const compositorRef = useRef<VideoCompositor | null>(null);
  const recorderRef = useRef<BroadcastRecorder | null>(null);
  const streamingSocketRef = useRef<WebSocket | null>(null);
  const streamingRecorderRef = useRef<MediaRecorder | null>(null);
  const liveStreamCleanupRef = useRef<(() => void) | null>(null);
  const isStreamingRef = useRef(false);
  const isStartingLiveRef = useRef(false);

  // Go Live Setup Modal & Active Destination Telemetry
  const [isGoLiveModalOpen, setIsGoLiveModalOpen] = useState(false);
  const [streamDestinationsSummary, setStreamDestinationsSummary] = useState<string>('FB');

  // Relay Telemetry State (bytes sent & live status)
  const [relayStats, setRelayStats] = useState<{
    connected: boolean;
    mbSent: string;
    status: 'idle' | 'connecting' | 'streaming' | 'error';
  }>({
    connected: false,
    mbSent: '0.00',
    status: 'idle',
  });

  const startRelayPipeline = (
    options:
      | {
          targetRtmps?: string;
          targetKey?: string;
          facebookKey?: string;
          youtubeKey?: string;
          customRtmpUrl?: string;
          customRtmpKey?: string;
          bitrateKbps?: number;
          fps?: number;
          width?: number;
          height?: number;
        }
      | string,
    fallbackKey?: string
  ) => {
    try {
      let fbKey = '';
      let ytKey = '';
      let customRtmpUrl = '';
      let customRtmpKey = '';
      let targetRtmps = settings.rtmpsUrl;
      let bitrateKbps = 6000; // 6 Mbps Meta official standard for 1080p60
      let streamFps = 60;     // 60 FPS buttery-smooth sports broadcast standard
      let streamWidth = 1920; // 1080p Full HD
      let streamHeight = 1080;

      if (typeof options === 'string') {
        targetRtmps = options;
        fbKey = fallbackKey || '';
      } else {
        targetRtmps = options.targetRtmps || settings.rtmpsUrl;
        fbKey = options.facebookKey || options.targetKey || '';
        ytKey = options.youtubeKey || '';
        customRtmpUrl = options.customRtmpUrl || '';
        customRtmpKey = options.customRtmpKey || '';
        bitrateKbps = options.bitrateKbps || 6000;
        streamFps = options.fps || 60;
        streamWidth = options.width || 1920;
        streamHeight = options.height || 1080;
      }

      const relayUrl =
        settings.relayUrl ||
        (typeof window !== 'undefined' ? localStorage.getItem('hc_relay_url') || '' : '') ||
        'https://ezlive-relay.onrender.com';

      // Close any existing orphaned relay/MediaRecorder before opening a fresh broadcast
      stopRelayPipeline();

      const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
      const platform = typeof navigator !== 'undefined' ? navigator.platform || '' : '';
      const maxTouch = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
      const isIphone = /iPhone|iPod/i.test(ua);
      const isIos = isIphone || /iPad/i.test(ua) || (platform === 'MacIntel' && maxTouch > 1);

      // Determine optimal browser MediaRecorder container & codec
      // Hardware H.264 is MANDATORY for zero-CPU passthrough copy on the cloud relay.
      // iOS Safari honors videoBitsPerSecond when bare 'video/mp4' is used (while uncloned mic track keeps AAC audio intact).
      let mime = '';
      let isH264 = false;
      if (typeof MediaRecorder !== 'undefined') {
        const h264Priorities = isIos
          ? [
              'video/mp4',
              'video/mp4;codecs=avc1.64002A,mp4a.40.2',
              'video/mp4;codecs=avc1,mp4a.40.2',
              'video/mp4;codecs=avc1',
              'video/webm;codecs=h264,opus',
              'video/webm;codecs=h264',
              'video/webm;codecs=avc1',
            ]
          : [
              'video/mp4;codecs=avc1.64002A,mp4a.40.2',
              'video/mp4;codecs=avc1,mp4a.40.2',
              'video/mp4',
              'video/mp4;codecs=avc1',
              'video/webm;codecs=h264,opus',
              'video/webm;codecs=h264',
              'video/webm;codecs=avc1',
            ];
        for (const candidate of h264Priorities) {
          if (MediaRecorder.isTypeSupported(candidate)) {
            mime = candidate;
            isH264 = true;
            break;
          }
        }
        if (!mime) {
          // Fallback only if device hardware lacks H.264 container in MediaRecorder
          const fallbackPriorities = [
            'video/webm;codecs=vp8,opus',
            'video/webm;codecs=vp9,opus',
            'video/webm',
          ];
          for (const candidate of fallbackPriorities) {
            if (MediaRecorder.isTypeSupported(candidate)) {
              mime = candidate;
              isH264 = false;
              break;
            }
          }
        }
      }

      if (liveStreamCleanupRef.current) {
        try {
          liveStreamCleanupRef.current();
        } catch {}
        liveStreamCleanupRef.current = null;
      }

      // Stop any background replay recorder on iOS so two MediaRecorders never compete for VideoToolbox/RAM
      if (isIos) {
        recorderRef.current?.stopReplayBuffer();
      }

      const effectiveStreamFps = streamFps;
      const effectiveBitrateKbps = bitrateKbps;
      const effectiveWidth = streamWidth;
      const effectiveHeight = streamHeight;

      if (compositorRef.current) {
        compositorRef.current.setTargetFps(effectiveStreamFps);
        compositorRef.current.setStreamResolution(effectiveWidth, effectiveHeight);
      }

      const liveBundle = compositorRef.current?.createLiveStream(mediaStreamRef.current);

      if (!liveBundle?.stream) {
        console.warn('Composite stream not ready for relay streaming');
        return;
      }

      const compositeStream = liveBundle.stream;
      liveStreamCleanupRef.current = liveBundle.cleanup;
      isStreamingRef.current = true;
      setRelayStats({ connected: false, mbSent: '0.00', status: 'connecting' });

      // 1. NATIVE ANDROID DIRECT RTMP/RTMPS ENGINE (Zero Cloud Relay Required!)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const nativeRtmp = typeof window !== 'undefined' ? (window as any).EZLiveNativeRTMP : null;
      if (nativeRtmp && typeof nativeRtmp.startStream === 'function') {
        const res = nativeRtmp.startStream(
          fbKey || '',
          targetRtmps || 'rtmps://live-api-s.facebook.com:443/rtmp/',
          ytKey || '',
          'rtmp://a.rtmp.youtube.com/live2/',
          customRtmpUrl || '',
          customRtmpKey || '',
          bitrateKbps,
          streamFps,
          isH264
        );

        if (typeof res === 'string' && res.startsWith('ERROR:')) {
          alert(`Native Android RTMP Error:\n${res.replace('ERROR:', '')}`);
          setRelayStats({ connected: false, mbSent: '0.00', status: 'error' });
          return;
        }

        console.log('🚀 Native Android On-Device RTMP Engine active! Streaming directly to RTMP without Cloud Relay.');
        setRelayStats({ connected: true, mbSent: '0.00', status: 'streaming' });

        const onNativeHeartbeat = (e: Event) => {
          const detail = (e as CustomEvent).detail;
          if (detail?.mbSent) {
            setRelayStats({ connected: true, mbSent: detail.mbSent, status: 'streaming' });
          }
        };
        window.addEventListener('NATIVE_RTMP_HEARTBEAT', onNativeHeartbeat);

        try {
          const targetVideoBps = Math.min(bitrateKbps, 5000) * 1000;
          const rec = new MediaRecorder(compositeStream, {
            ...(mime ? { mimeType: mime } : {}),
            bitsPerSecond: targetVideoBps + 128000,
            videoBitsPerSecond: targetVideoBps,
            audioBitsPerSecond: 128000,
          });

          rec.ondataavailable = (e) => {
            if (e.data && e.data.size > 0 && isStreamingRef.current) {
              const reader = new FileReader();
              reader.onloadend = () => {
                const dataUrl = reader.result as string;
                const base64 = dataUrl ? dataUrl.split(',')[1] : '';
                if (base64) {
                  nativeRtmp.writeChunk(base64);
                }
              };
              reader.readAsDataURL(e.data);
            }
          };

          rec.onstop = () => {
            window.removeEventListener('NATIVE_RTMP_HEARTBEAT', onNativeHeartbeat);
          };

          rec.start(500); // 500ms low-latency direct pipe chunks
          streamingRecorderRef.current = rec;
        } catch (recErr) {
          console.error('Failed to start MediaRecorder for Native Android RTMP:', recErr);
          setRelayStats({ connected: false, mbSent: '0.00', status: 'error' });
        }
        return;
      }

      // 2. WEB BROWSER / iPAD FALLBACK: Cloud WebSocket Relay
      const cleanRelay = relayUrl.replace(/^https?:\/\//, '').replace(/^wss?:\/\//, '').replace(/\/$/, '');
      const wsProtocol = typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss:' : 'ws:';

      const query = new URLSearchParams();
      if (fbKey) {
        query.set('fbKey', fbKey);
        query.set('streamKey', fbKey);
        query.set('rtmpsUrl', targetRtmps);
      }
      if (ytKey) {
        query.set('ytKey', ytKey);
        query.set('ytRtmpUrl', 'rtmp://a.rtmp.youtube.com/live2/');
        if (!fbKey) {
          query.set('streamKey', ytKey);
          query.set('rtmpsUrl', 'rtmp://a.rtmp.youtube.com/live2/');
        }
      }
      if (customRtmpUrl && customRtmpKey) {
        query.set('customRtmpUrl', customRtmpUrl);
        query.set('customRtmpKey', customRtmpKey);
        if (!fbKey && !ytKey) {
          query.set('streamKey', customRtmpKey);
          query.set('rtmpsUrl', customRtmpUrl);
        }
      }
      query.set('bitrate', String(effectiveBitrateKbps));
      query.set('fps', String(effectiveStreamFps));
      query.set('preset', 'ultrafast');
      query.set('isH264', isH264 ? '1' : '0');
      query.set('hasAudio', liveBundle.hasAudio ? '1' : '0');
      query.set('mime', mime || 'default');
      query.set('audioInfo', liveBundle.audioDebug || 'unknown');

      const wsUrl = `${wsProtocol}//${cleanRelay}/live?${query.toString()}`;

      const ws = new WebSocket(wsUrl);
      ws.binaryType = 'arraybuffer';
      streamingSocketRef.current = ws;

      ws.onopen = () => {
        const destLabel =
          fbKey && ytKey ? 'Facebook + YouTube (Dual Stream)' : fbKey ? 'Facebook Live' : 'YouTube Live';
        console.log(`📡 Connected to EZLive Cloud Relay! Streaming canvas to ${destLabel} (${mime || 'default'}, ${effectiveStreamFps}fps, ${effectiveBitrateKbps}kbps)...`);
        setRelayStats((prev) => ({ ...prev, connected: true, status: 'streaming' }));

        try {
          const targetVideoBps = Math.min(effectiveBitrateKbps, 5000) * 1000;
          const rec = new MediaRecorder(compositeStream, {
            ...(mime ? { mimeType: mime } : {}),
            bitsPerSecond: targetVideoBps + 128000,
            videoBitsPerSecond: targetVideoBps,
            audioBitsPerSecond: 128000,
          });

          // Zero-copy synchronous FIFO Blob send prevents out-of-order fMP4 chunks and ArrayBuffer GC spikes on iOS
          rec.ondataavailable = (e) => {
            if (e.data && e.data.size > 0 && ws.readyState === WebSocket.OPEN) {
              if (ws.bufferedAmount > 8 * 1024 * 1024) {
                console.warn('WebSocket backpressure high (>8MB), skipping chunk to protect device memory');
                return;
              }
              ws.send(e.data);
            }
          };

          rec.onerror = (err) => {
            console.error('Live MediaRecorder error:', err);
            showStudioToast('Stream encoder hit an error — check mic/camera permissions', 'warn');
          };

          rec.start(isIos ? 2000 : 1000); // Match Safari native 2s GOP to reduce encoder overhead & RAM churn
          streamingRecorderRef.current = rec;
        } catch (recErr) {
          console.error('Failed to start MediaRecorder for streaming relay:', recErr);
          setRelayStats((prev) => ({ ...prev, status: 'error' }));
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'HEARTBEAT') {
            setRelayStats({
              connected: true,
              mbSent: msg.mbReceived || '0.00',
              status: 'streaming',
            });
          } else if (msg.type === 'STATUS') {
            console.log('Relay status:', msg.message);
          } else if (msg.type === 'FFMPEG_ERROR') {
            console.warn('Relay warning from FFmpeg:', msg.message);
          } else if (msg.type === 'FFMPEG_EXIT') {
            console.error('Relay FFmpeg exit:', msg);
            if (msg.code !== 0 && isStreamingRef.current) {
              const explanation =
                msg.code === 251
                  ? 'Facebook ended the live session or the Stream Key expired/was already consumed.\n\nTip: Copy a fresh Stream Key from Facebook Live Producer, or turn ON "Persistent Stream Key" in Facebook Live Producer settings.'
                  : msg.code === 187
                    ? 'The live ingest server (Facebook/YouTube) closed the connection.\n\nCommon causes:\n• Missing/blocked mic audio track (fixed automatically on reconnect)\n• Unstable gym Wi-Fi/LTE upload\n• Expired or invalid Stream Key — try starting a fresh broadcast.'
                    : `FFmpeg terminated (exit code ${msg.code}):\n${msg.message}\n\nPlease check Facebook Live Producer or Stream Key.`;
              alert(`Stream interrupted (FFmpeg code ${msg.code}):\n\n${explanation}`);
              stopRelayPipeline();
              setIsStreaming(false);
              isStreamingRef.current = false;
            }
          }
        } catch {}
      };

      ws.onerror = (e) => {
        console.warn('Streaming Relay note:', e);
        setRelayStats((prev) => ({ ...prev, status: 'error' }));
      };

      ws.onclose = (e) => {
        console.log('Streaming Relay connection closed:', e.code, e.reason);
        if (isStreamingRef.current) {
          setRelayStats((prev) => ({ ...prev, connected: false, status: 'idle' }));
        }
      };
    } catch (err) {
      console.error('startRelayPipeline error:', err);
      setRelayStats((prev) => ({ ...prev, status: 'error' }));
    }
  };

  const stopRelayPipeline = () => {
    isStreamingRef.current = false;
    // Stop On-Device Native Android RTMP Engine if running
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const nativeRtmp = typeof window !== 'undefined' ? (window as any).EZLiveNativeRTMP : null;
    if (nativeRtmp && typeof nativeRtmp.stopStream === 'function') {
      try {
        nativeRtmp.stopStream();
      } catch {}
    }
    if (streamingRecorderRef.current) {
      try {
        if (streamingRecorderRef.current.state !== 'inactive') {
          streamingRecorderRef.current.stop();
        }
      } catch (e) {}
      streamingRecorderRef.current = null;
    }
    if (streamingSocketRef.current) {
      try {
        streamingSocketRef.current.close();
      } catch (e) {}
      streamingSocketRef.current = null;
    }
    if (liveStreamCleanupRef.current) {
      try {
        liveStreamCleanupRef.current();
      } catch (e) {}
      liveStreamCleanupRef.current = null;
    }
    setRelayStats({ connected: false, mbSent: '0.00', status: 'idle' });
  };
  const bridgeRef = useRef<OverlayBridge | null>(null);

  // Streams
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  // State: Core OBS & Streamlabs (persisted in browser storage)
  const [settings, setSettings] = useState<StreamSettings>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('ezlive_settings_v1');
        const stingerUpgraded = localStorage.getItem('ezlive_stinger_default_v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          const merged: StreamSettings = { ...DEFAULT_SETTINGS, ...parsed };
          // Normalize any retired '4k30' sensor preset back to smooth 1080p60 (4K is recording-only)
          if ((merged.targetResolution as string) === '4k30') {
            merged.targetResolution = '1080p60';
          }
          if (!stingerUpgraded) {
            merged.transitionType = 'stinger';
            merged.transitionDurationMs = 2000;
            try {
              localStorage.setItem('ezlive_stinger_default_v1', '1');
              localStorage.setItem('ezlive_settings_v1', JSON.stringify(merged));
            } catch {}
          }
          return merged;
        }
        if (!stingerUpgraded) {
          try {
            localStorage.setItem('ezlive_stinger_default_v1', '1');
          } catch {}
        }
      } catch {}
    }
    return DEFAULT_SETTINGS;
  });
  const [activeLeaguePack, setActiveLeaguePack] = useState<LeaguePackId>(() => {
    const candidate = settings.activeLeaguePack;
    return candidate && candidate in LEAGUE_PACKS ? candidate : 'hoopculture';
  });
  const [activeScoreboardStyle, setActiveScoreboardStyle] = useState<ActiveScoreboardStyle>(() => {
    const candidate = settings.activeScoreboardStyle;
    return candidate && SCOREBOARD_STYLES.some((s) => s.id === candidate) ? candidate : 'scripps';
  });
  const [scenes, setScenes] = useState<Scene[]>(() => SceneStorage.loadScenes() || DEFAULT_OBS_SCENES);
  const [activeSceneId, setActiveSceneId] = useState<string>(() => {
    const defaultId = getDefaultActiveSceneId(activeLeaguePack);
    return scenes.some((s) => s.id === defaultId) ? defaultId : scenes[0]?.id || 'scene-game';
  });
  const [previewSceneId, setPreviewSceneId] = useState<string>(() => {
    const defaultId = getDefaultActiveSceneId(activeLeaguePack);
    return scenes.some((s) => s.id === defaultId) ? defaultId : scenes[1]?.id || scenes[0]?.id || 'scene-game';
  });
  const [isStudioMode, setIsStudioMode] = useState<boolean>(false);
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);
  const [bottomPanelMode, setBottomPanelMode] = useState<'obs' | 'streamlabs'>('obs');
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [scoreboard, setScoreboard] = useState<ScoreboardState>(INITIAL_SCOREBOARD);

  const handleSaveSettings = (newSettings: StreamSettings) => {
    const profileChanged =
      (newSettings.performanceProfile || 'auto') !== (settings.performanceProfile || 'auto');
    const replayChanged =
      Boolean(newSettings.enableReplayBuffer) !== Boolean(settings.enableReplayBuffer);
    setSettings(newSettings);
    if (compositorRef.current) {
      if (profileChanged) {
        compositorRef.current.setPerformanceProfile(newSettings.performanceProfile || 'auto');
      }
      if (replayChanged && !isStreamingRef.current) {
        if (newSettings.enableReplayBuffer && mediaStreamRef.current) {
          const compStream = compositorRef.current.getCompositeStream(mediaStreamRef.current);
          recorderRef.current?.startReplayBuffer(compStream);
        } else if (!newSettings.enableReplayBuffer) {
          recorderRef.current?.stopReplayBuffer();
        }
      }
    }
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('ezlive_settings_v1', JSON.stringify(newSettings));
      } catch {}
    }
    // Automatically sync updated settings (Facebook, YouTube, Custom RTMP, Scoreboard, Resolution) to Firebase RTDB Cloud Profile!
    saveSessionState({ settings: newSettings }).catch(() => {});
  };

  // Streamlabs Add-ons
  const [stageLayout, setStageLayout] = useState<StageLayout>('solo');
  const [participants, setParticipants] = useState<ParticipantFeed[]>([
    {
      id: 'feed-host',
      name: 'Host (Court 1)',
      role: 'host',
      onStage: true,
      hasAudio: true,
      hasVideo: true,
      muted: false,
    },
    {
      id: 'feed-guest-1',
      name: 'Sideline Reporter',
      role: 'guest',
      onStage: false,
      hasAudio: true,
      hasVideo: true,
      muted: false,
    },
    {
      id: 'feed-screen',
      name: 'Replay / Screen',
      role: 'screenshare',
      onStage: false,
      hasAudio: false,
      hasVideo: true,
      muted: true,
    },
  ]);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(INITIAL_CHAT_MESSAGES);
  const [highlightedChat, setHighlightedChat] = useState<ChatMessage | null>(null);
  const [tickerConfig, setTickerConfig] = useState<NewsTickerConfig>({
    enabled: false,
    text: '🏀 HOOP CULTURE BASKETBALL LEAGUE • CHAMPIONSHIP FINALS • STREAMING LIVE • LIKE & SHARE THE BROADCAST!',
    speed: 120,
    backgroundColor: 'rgba(8, 6, 5, 0.95)',
    textColor: '#f2ede8',
    fontSize: 20,
  });
  const [activeBanner, setActiveBanner] = useState<StreamlabsBanner | null>(null);
  const [brandKit, setBrandKit] = useState<BrandKit>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('ezlive_brandkit_v1');
        if (saved) {
          return normalizeBrandKit(JSON.parse(saved));
        }
      } catch {}
    }
    return DEFAULT_BRAND_KIT;
  });

  const handleUpdateBrandKit = useCallback(
    (nextKit: BrandKit) => {
      setBrandKit(nextKit);
      try {
        localStorage.setItem('ezlive_brandkit_v1', JSON.stringify(nextKit));
      } catch {}
      saveSessionState({ brandKit: nextKit }).catch(() => {});
    },
    [saveSessionState]
  );

  // State: Hardware & Status
  const [hasCamera, setHasCamera] = useState(false);
  const [hasAudio, setHasAudio] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [fps, setFps] = useState(60);
  const [micVolume, setMicVolume] = useState(100);
  const micVolumeRef = useRef(100);
  useEffect(() => {
    micVolumeRef.current = micVolume;
  }, [micVolume]);
  const [micMuted, setMicMuted] = useState(false);
  const micMutedRef = useRef(false);

  // State: Devices & Modals
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedVideoDeviceId, setSelectedVideoDeviceId] = useState('');
  const [selectedAudioDeviceId, setSelectedAudioDeviceId] = useState('');
  const cameraLockRef = useRef<boolean>(false);
  const selectedVideoDeviceIdRef = useRef<string>('');
  const selectedAudioDeviceIdRef = useRef<string>('');
  const facingModeRef = useRef<'environment' | 'user'>('environment');

  // Pro Camera Capabilities & Settings (Galaxy Z Fold / S Ultra / Multi-Lens / Optical & Digital Zoom)
  const [cameraCapabilities, setCameraCapabilities] = useState<ProCameraCapabilities>({
    zoomSupported: false,
    zoomMin: 1,
    zoomMax: 10,
    torchSupported: false,
    focusModes: ['continuous'],
    exposureModes: ['continuous'],
    exposureCompMin: -2,
    exposureCompMax: 2,
    whiteBalanceModes: ['continuous'],
  });
  const [proCameraSettings, setProCameraSettings] = useState<ProCameraSettings>({
    zoom: 1,
    panX: 0,
    panY: 0,
    torch: false,
    focusMode: 'continuous',
    exposureCompensation: 0,
    whiteBalanceMode: 'continuous',
    colorTemperature: 5500,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    mirror: false,
    resolutionPreset: '1080p60',
  });

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isPlatformsModalOpen, setIsPlatformsModalOpen] = useState(false);
  const [isGuestInviteOpen, setIsGuestInviteOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<Source | null>(null);
  const [isSourcePropsOpen, setIsSourcePropsOpen] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isObsDockCollapsed, setIsObsDockCollapsed] = useState(false);
  const [isCourtDropdownOpen, setIsCourtDropdownOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Hoop Culture Broadcast Switcher Console responsive layout across Phones, Fold, iPad & Desktop
  const { isPhone, isPhonePortrait, isPhoneLandscape, isWideStudio } = useDeviceLayout();
  const [activeStudioTab, setActiveStudioTab] = useState<StudioPanelTab>('camera');
  const [layersSubMode, setLayersSubMode] = useState<'layers' | 'scoreboard'>('layers');
  const [isScenesDrawerOpen, setIsScenesDrawerOpen] = useState(false);
  const [isLandscapeDrawerOpen, setIsLandscapeDrawerOpen] = useState(false);
  const [isTabletSidebarOpen, setIsTabletSidebarOpen] = useState(true);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [proCamOpen, setProCamOpen] = useState(false);
  const [showStageGrid, setShowStageGrid] = useState(false);
  const [studioToast, setStudioToast] = useState<{ message: string; tone: 'info' | 'success' | 'warn' } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showStudioToast = useCallback((message: string, tone: 'info' | 'success' | 'warn' = 'info') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setStudioToast({ message, tone });
    toastTimerRef.current = setTimeout(() => setStudioToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Sync default drawer state: open on iPad M5 / Desktop, closed clean monitor on phone landscape
  useEffect(() => {
    setIsLandscapeDrawerOpen(isWideStudio);
  }, [isWideStudio]);

  // Transitioning from phone scenes tab to Fold/Tablet/Desktop opens the bottom scenes drawer
  useEffect(() => {
    if (!isPhone && activeStudioTab === 'scenes') {
      setActiveStudioTab('camera');
      setIsScenesDrawerOpen(true);
    }
  }, [isPhone, activeStudioTab]);

  // Auto-open right sidebar on tablet landscape & desktop monitors (>= 1024px); keep closed on phones for full camera view
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setIsSidebarOpen(true);
    }
  }, []);

  // Screen Wake Lock API + iOS PWA looping video keep-awake ref
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const wakeLockRef = useRef<any>(null);
  const noSleepVideoRef = useRef<HTMLVideoElement | null>(null);

  // State: Recording & Streaming
  const [recordingState, setRecordingState] = useState<RecordingState>({
    isRecording: false,
    isPaused: false,
    durationSeconds: 0,
    recordedBytes: 0,
    mimeType: '',
  });
  const [saveFolderName, setSaveFolderName] = useState<string>('');
  const [lastRecording, setLastRecording] = useState<LastRecordingInfo | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);

  // Clean up any stale dummy IDs from previous sessions
  useEffect(() => {
    setSettings((prev) => {
      if (prev.fbSettings?.selectedPageId === 'page-hoopculture') {
        return {
          ...prev,
          fbSettings: {
            ...prev.fbSettings,
            selectedPageId: '',
            selectedPageName: '',
          },
        };
      }
      return prev;
    });
  }, []);

  // Auto-pair Scoreboard & Overlays.
  // Priority: 1) URL ?user=/?room= deep link  2) explicit manual override  3) signed-in user.email
  useEffect(() => {
    if (urlPairingRef.current === null && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      urlPairingRef.current = {
        user: (params.get('user') || params.get('room') || '').trim(),
        court: (params.get('court') || '').trim(),
      };
    }
    const loginEmail = isSyntheticBrandEmail(user?.email) ? '' : (user?.email || '').trim();
    let activeSessionUser = '';
    let manual = false;
    const urlUser = resolveScoreboardSessionUser(urlPairingRef.current?.user);
    if (urlUser) {
      activeSessionUser = urlUser;
      manual = urlUser.toLowerCase() !== loginEmail.toLowerCase();
      if (urlPairingRef.current) urlPairingRef.current = { ...urlPairingRef.current, user: '' };
    } else if (settings.scoreboardManualOverride && resolveScoreboardSessionUser(settings.scoreboardSessionUser)) {
      activeSessionUser = resolveScoreboardSessionUser(settings.scoreboardSessionUser);
      manual = true;
    } else {
      activeSessionUser = loginEmail;
    }

    scoreboardSync.setSessionUser(activeSessionUser);
    try {
      if (activeSessionUser) localStorage.setItem('hc_session_user', activeSessionUser);
      else localStorage.removeItem('hc_session_user');
    } catch {}
    setSettings((prev) => {
      if (prev.scoreboardSessionUser === activeSessionUser && Boolean(prev.scoreboardManualOverride) === manual) return prev;
      return { ...prev, scoreboardSessionUser: activeSessionUser, scoreboardManualOverride: manual };
    });

    // Keep Hoop Culture browser overlay sources in sync with the active pairing
    setScenes((prevScenes) => {
      let changed = false;
      const updatedScenes = prevScenes.map((scene) => {
        let sceneChanged = false;
        const updatedSources = scene.sources.map((source) => {
          if (
            source.type === 'browser_url' &&
            source.url &&
            (source.url.includes('scoreboard.hoopculture.ca') || source.url.startsWith('/overlays/'))
          ) {
            try {
              const isRelative = source.url.startsWith('/');
              const urlObj = new URL(source.url, 'https://ezlive.invalid');
              const current = urlObj.searchParams.get('user') || '';
              if (current !== activeSessionUser) {
                if (activeSessionUser) urlObj.searchParams.set('user', activeSessionUser);
                else urlObj.searchParams.delete('user');
                sceneChanged = true;
                return {
                  ...source,
                  url: isRelative ? `${urlObj.pathname}${urlObj.search}${urlObj.hash}` : urlObj.toString(),
                };
              }
            } catch {
              // invalid URL format
            }
          }
          return source;
        });
        if (sceneChanged) {
          changed = true;
          return { ...scene, sources: updatedSources };
        }
        return scene;
      });

      if (changed) {
        SceneStorage.saveScenes(updatedScenes);
        return updatedScenes;
      }
      return prevScenes;
    });
  }, [user?.email, profile?.assignedCourt, settings.scoreboardSessionUser, settings.scoreboardManualOverride]);

  // Deep-link ?court= (e.g. launched from Engine/Scoreboard) selects the matching court profile
  useEffect(() => {
    const pendingCourt = urlPairingRef.current?.court;
    if (!user || !pendingCourt) return;
    const lower = pendingCourt.toLowerCase();
    const num = lower.match(/[1-4]/)?.[0];
    const match =
      COURT_OPTIONS.find((c) => c.toLowerCase() === lower) ||
      COURT_OPTIONS.find((c) => lower.length > 3 && c.toLowerCase().includes(lower)) ||
      (num ? COURT_OPTIONS.find((c) => c.startsWith(`Court ${num}`)) : undefined);
    if (urlPairingRef.current) urlPairingRef.current = { ...urlPairingRef.current, court: '' };
    if (match && match !== profile?.assignedCourt) {
      updateAssignedCourt(match);
    }
  }, [user, profile?.assignedCourt]);
  // Shared-iPad safety: when the operator signs out, drop their pairing so the next operator starts fresh
  const prevSignedInRef = useRef(false);
  useEffect(() => {
    if (user) {
      prevSignedInRef.current = true;
    } else if (prevSignedInRef.current) {
      prevSignedInRef.current = false;
      setSettings((prev) => ({ ...prev, scoreboardSessionUser: '', scoreboardManualOverride: false }));
    }
  }, [user]);

  const hydratedProfileKeyRef = useRef<string | null>(null);

  // Sync with Firebase profile on login (once per active operator session)
  useEffect(() => {
    if (!profile) {
      hydratedProfileKeyRef.current = null;
      return;
    }
    const profileKey = profile.uid || profile.email || 'default';
    if (hydratedProfileKeyRef.current === profileKey) {
      return;
    }
    hydratedProfileKeyRef.current = profileKey;

    const cloudLeagueCandidate = profile.streamSettings?.activeLeaguePack;
    const cloudLeague: LeaguePackId | null =
      cloudLeagueCandidate && cloudLeagueCandidate in LEAGUE_PACKS ? cloudLeagueCandidate : null;
    if (cloudLeague) {
      setActiveLeaguePack(cloudLeague);
    }
    const cloudSbCandidate = profile.streamSettings?.activeScoreboardStyle;
    if (cloudSbCandidate && SCOREBOARD_STYLES.some((s) => s.id === cloudSbCandidate)) {
      setActiveScoreboardStyle(cloudSbCandidate);
    }

    if (profile.savedScenes && profile.savedScenes.length > 0) {
      const upgraded = SceneStorage.ensureLatestDefaultScenes(profile.savedScenes);
      const preferredId = getDefaultActiveSceneId(cloudLeague || activeLeaguePack);
      const nextActive = upgraded.find((s) => s.id === preferredId) || upgraded[0];
      setScenes(upgraded);
      setActiveSceneId(nextActive.id);
      setPreviewSceneId(nextActive.id);
      compositorRef.current?.updateCurrentScene(nextActive);
    }
    const cloudFb = profile.connectedAccounts?.facebook || profile.streamSettings?.fbSettings;
    const cloudYt = profile.connectedAccounts?.youtube || profile.streamSettings?.ytSettings;
    const cloudCustom = profile.connectedAccounts?.customRtmp || profile.streamSettings?.customRtmpSettings;

    setSettings((prev) => {
      const merged = { ...prev, ...(profile.streamSettings || {}) };
      if (cloudFb) {
        merged.fbSettings = {
          ...merged.fbSettings,
          userToken: cloudFb.userToken || merged.fbSettings?.userToken || '',
          userName: cloudFb.userName || merged.fbSettings?.userName || '',
          userPicture: cloudFb.userPicture || merged.fbSettings?.userPicture || '',
          selectedPageId: cloudFb.selectedPageId || merged.fbSettings?.selectedPageId || '',
          selectedPageName: cloudFb.selectedPageName || merged.fbSettings?.selectedPageName || '',
          selectedPageToken: cloudFb.selectedPageToken || merged.fbSettings?.selectedPageToken || '',
          selectedGroupId: cloudFb.selectedGroupId || merged.fbSettings?.selectedGroupId || '',
          selectedGroupName: cloudFb.selectedGroupName || merged.fbSettings?.selectedGroupName || '',
          groupStreamKey: cloudFb.groupStreamKey || merged.fbSettings?.groupStreamKey || '',
          destinationType: (cloudFb.destinationType as 'page' | 'group' | 'timeline' | 'stream_key') || merged.fbSettings?.destinationType || 'page',
          connected: Boolean(cloudFb.connected || cloudFb.userToken || cloudFb.selectedPageId),
        };
      }
      if (cloudYt) {
        merged.ytSettings = {
          ...merged.ytSettings,
          enabled: Boolean(cloudYt.streamKey || merged.ytSettings?.enabled),
          streamKey: cloudYt.streamKey || merged.ytSettings?.streamKey || '',
          channelTitle: cloudYt.channelTitle || merged.ytSettings?.channelTitle || '',
          channelId: cloudYt.channelId || merged.ytSettings?.channelId || '',
          channelAvatar: cloudYt.channelAvatar || merged.ytSettings?.channelAvatar || '',
          rtmpUrl: cloudYt.rtmpUrl || merged.ytSettings?.rtmpUrl || 'rtmp://a.rtmp.youtube.com/live2/',
          accessToken: cloudYt.accessToken || merged.ytSettings?.accessToken || '',
          connected: Boolean(cloudYt.connected || cloudYt.streamKey),
        };
      }
      if (cloudCustom) {
        merged.customRtmpSettings = {
          ...merged.customRtmpSettings,
          enabled: Boolean(cloudCustom.enabled || merged.customRtmpSettings?.enabled),
          serverUrl: cloudCustom.serverUrl || merged.customRtmpSettings?.serverUrl || '',
          streamKey: cloudCustom.streamKey || merged.customRtmpSettings?.streamKey || '',
        };
      }
      return merged;
    });

    if (profile.brandKit) {
      setBrandKit((prev) =>
        normalizeBrandKit({
          ...prev,
          ...profile.brandKit,
        })
      );
    }
  }, [profile]);

  // Active scene helper
  const activeScene = scenes.find((s) => s.id === activeSceneId) || scenes[0];
  const previewScene = scenes.find((s) => s.id === previewSceneId) || scenes[0];

  const updateScenes = (newScenes: Scene[]) => {
    setScenes(newScenes);
    SceneStorage.saveScenes(newScenes);
    const updatedActive = newScenes.find((s) => s.id === activeSceneId);
    if (updatedActive && compositorRef.current) {
      compositorRef.current.updateCurrentScene(updatedActive);
    }
    if (user) {
      saveSessionState({ scenes: newScenes });
    }
  };

  // Screen Wake Lock + iOS standalone PWA NoSleep looping MP4 fallback (works around WebKit Bug #254545)
  const requestWakeLock = useCallback(async () => {
    if (noSleepVideoRef.current && noSleepVideoRef.current.paused) {
      noSleepVideoRef.current.play().catch(() => {});
    }
    try {
      if ('wakeLock' in navigator && !wakeLockRef.current) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
        wakeLockRef.current.addEventListener('release', () => {
          wakeLockRef.current = null;
        });
      }
    } catch (err) {
      console.warn('Wake Lock request skipped or unavailable:', err);
    }
  }, []);

  const releaseWakeLock = useCallback(async () => {
    if (noSleepVideoRef.current && !noSleepVideoRef.current.paused) {
      try {
        noSleepVideoRef.current.pause();
      } catch {}
    }
    try {
      if (wakeLockRef.current) {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
    } catch (err) {
      console.warn('Wake Lock release error:', err);
    }
  }, []);

  useEffect(() => {
    requestWakeLock();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };
    const handleGesture = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };
    const keepAwakeInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    }, 10000);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('touchstart', handleGesture, { passive: true });
    return () => {
      clearInterval(keepAwakeInterval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('touchstart', handleGesture);
      releaseWakeLock();
    };
  }, [requestWakeLock, releaseWakeLock]);

  // 1. Initialize Compositor & Bridge
  useEffect(() => {
    if (!canvasRef.current) return;

    const comp = new VideoCompositor(
      canvasRef.current,
      activeScene,
      scoreboard,
      settings.performanceProfile || 'auto'
    );
    comp.layout = stageLayout;
    comp.tickerConfig = tickerConfig;
    comp.brandKit = brandKit;
    comp.onTransitionStateChange = (active: boolean) => {
      setIsTransitioning(active);
    };
    comp.start();
    compositorRef.current = comp;

    const rec = new BroadcastRecorder();
    rec.onStateChange((state) => {
      setRecordingState(state);
    });
    recorderRef.current = rec;

    const bridge = new OverlayBridge();
    bridgeRef.current = bridge;

    // Connect real-time Firebase RTDB listener from Hoop Culture Scoreboard:
    // always push liveState to VideoCompositor for 60 FPS canvas sync,
    // and only update React state when high-level game metadata changes.
    let lastMetaKey = '';
    const unsubscribeScoreboard = scoreboardSync.subscribe((liveState) => {
      comp.updateScoreboard(liveState);
      const nextMetaKey = `${liveState.syncSource ?? ''}|${liveState.homeTeam}|${liveState.awayTeam}|${liveState.homeName ?? ''}|${liveState.awayName ?? ''}|${liveState.rp1Value ?? ''}|${liveState.rp2Value ?? ''}|${liveState.broadcast ?? ''}|${liveState.venue ?? ''}`;
      if (nextMetaKey !== lastMetaKey) {
        lastMetaKey = nextMetaKey;
        setScoreboard(liveState);
      }
    });

    // Forward 10 FPS optical scanner crops directly into VideoCompositor without triggering React re-renders
    const unsubscribeStream = scoreboardSync.subscribeStream(() => {
      const st = scoreboardSync.getState();
      if (st) {
        comp.updateScoreboard(st);
      }
    });

    const fpsInterval = setInterval(() => {
      if (compositorRef.current) {
        const nextFps = compositorRef.current.currentFps;
        setFps((prev) =>
          Math.abs(prev - nextFps) >= 3 || (nextFps === 0 && prev !== 0) ? nextFps : prev
        );
      }
    }, 1000);

    return () => {
      clearInterval(fpsInterval);
      unsubscribeScoreboard();
      unsubscribeStream();
      bridge.destroy();
      comp.onTransitionStateChange = undefined;
      comp.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync Streamlabs layout, ticker, highlighted chat & Pro Camera settings to Compositor
  useEffect(() => {
    if (compositorRef.current) {
      compositorRef.current.layout = stageLayout;
      compositorRef.current.tickerConfig = tickerConfig;
      compositorRef.current.highlightedChat = highlightedChat;
      compositorRef.current.activeBanner = activeBanner;
      compositorRef.current.brandKit = brandKit;
      compositorRef.current.isBroadcastingOrRecording = isStreaming || recordingState.isRecording;
      compositorRef.current.cameraBrightness = proCameraSettings.brightness;
      compositorRef.current.cameraContrast = proCameraSettings.contrast;
      compositorRef.current.cameraSaturation = proCameraSettings.saturation;
      compositorRef.current.cameraMirror = proCameraSettings.mirror;
      compositorRef.current.cameraPanX = proCameraSettings.panX;
      compositorRef.current.cameraPanY = proCameraSettings.panY;
      // If hardware zoom isn't supported (or beyond hardware range), compositor applies crisp digital zoom
      if (!cameraCapabilities.zoomSupported) {
        compositorRef.current.cameraZoom = proCameraSettings.zoom;
      } else {
        const hwMax = cameraCapabilities.zoomMax || 1;
        compositorRef.current.cameraZoom = proCameraSettings.zoom > hwMax ? proCameraSettings.zoom / hwMax : 1;
      }
    }
  }, [
    stageLayout,
    tickerConfig,
    highlightedChat,
    activeBanner,
    brandKit,
    isStreaming,
    recordingState.isRecording,
    proCameraSettings,
    cameraCapabilities,
  ]);

  const handleUpdateProCamera = useCallback(
    async (partial: Partial<ProCameraSettings>) => {
      setProCameraSettings((prev) => {
        const next = { ...prev, ...partial };
        // Apply hardware track constraints where supported (Optical Zoom, Torch, Focus, Exposure)
        if (mediaStreamRef.current) {
          const videoTrack = mediaStreamRef.current.getVideoTracks()[0];
          if (videoTrack && typeof videoTrack.applyConstraints === 'function') {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const caps: any = typeof (videoTrack as any).getCapabilities === 'function' ? (videoTrack as any).getCapabilities() : {};
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const advanced: Record<string, any> = {};

            if (partial.zoom !== undefined && caps.zoom) {
              const minZ = caps.zoom.min ?? 1;
              const maxZ = caps.zoom.max ?? 10;
              advanced.zoom = Math.max(minZ, Math.min(maxZ, partial.zoom));
            }
            if (partial.torch !== undefined && caps.torch) {
              advanced.torch = partial.torch;
            }
            if (partial.focusMode !== undefined && Array.isArray(caps.focusMode) && caps.focusMode.includes(partial.focusMode)) {
              advanced.focusMode = partial.focusMode;
            }
            if (partial.exposureCompensation !== undefined && caps.exposureCompensation) {
              const minEv = caps.exposureCompensation.min ?? -2;
              const maxEv = caps.exposureCompensation.max ?? 2;
              advanced.exposureCompensation = Math.max(minEv, Math.min(maxEv, partial.exposureCompensation));
            }

            if (Object.keys(advanced).length > 0) {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              videoTrack.applyConstraints({ advanced: [advanced] } as any).catch(() => {});
            }
          }
        }
        return next;
      });
    },
    []
  );

  // Unlock compositor AudioContext & resume any paused live <video> elements on user gesture (iOS Safari / Android Chrome)
  useEffect(() => {
    const unlock = () => {
      compositorRef.current?.resumeAudio();
      if (videoRef.current && videoRef.current.srcObject && videoRef.current.paused) {
        videoRef.current.play().catch(() => {});
      }
      if (guestVideoRef.current && guestVideoRef.current.srcObject && guestVideoRef.current.paused) {
        guestVideoRef.current.play().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Camera Initialization with Hardware Mutex, Auto-Recovery & Multi-Lens Discovery for Galaxy Z Fold 8 Ultra / Tablets / Laptops
  const startCamera = useCallback(
    async (
      facing: 'environment' | 'user' = 'environment',
      videoDevId?: string,
      audioDevId?: string,
      resOverride?: '720p30' | '1080p30' | '1080p60'
    ) => {
      if (cameraLockRef.current) {
        console.warn('Camera lock active, awaiting current cycle...');
        return;
      }
      cameraLockRef.current = true;
      const lockTimeout = setTimeout(() => {
        cameraLockRef.current = false;
      }, 4000);

      try {
        setCameraError(null);
        facingModeRef.current = facing;
        if (videoDevId !== undefined) selectedVideoDeviceIdRef.current = videoDevId;
        if (audioDevId !== undefined) selectedAudioDeviceIdRef.current = audioDevId;

        // If running inside the Native Android App, ensure OS Camera/Mic permissions are requested
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const nativeRtmp = typeof window !== 'undefined' ? (window as any).EZLiveNativeRTMP : null;
        if (nativeRtmp && typeof nativeRtmp.requestCameraPermissions === 'function') {
          try {
            nativeRtmp.requestCameraPermissions();
          } catch {}
        }

        // While live streaming, keep the existing mic audio track alive across Rear/Front flips so MediaRecorder never freezes!
        const existingLiveAudio = mediaStreamRef.current?.getAudioTracks().find((t) => t.readyState === 'live') || null;
        const preserveLiveAudio = Boolean(isStreamingRef.current && existingLiveAudio && !audioDevId);
        const preservedAudioTrack = preserveLiveAudio ? existingLiveAudio : null;

        // Stop previous tracks (video only when preserving live mic) and pause briefly (120ms) so Android Camera2 HAL cleanly releases the sensor on Fold/Ultra
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((track) => {
            if (preserveLiveAudio && track.kind === 'audio' && track === preservedAudioTrack) {
              return;
            }
            track.onended = null;
            track.stop();
          });
          if (!preserveLiveAudio) {
            mediaStreamRef.current = null;
          }
          await new Promise((r) => setTimeout(r, 120));
        }

        const activePreset = resOverride || settings.targetResolution || '1080p60';
        const is1080p = activePreset.startsWith('1080');
        const is60fps = activePreset.endsWith('60');
        const targetW = is1080p ? 1920 : 1280;
        const targetH = is1080p ? 1080 : 720;

        const isMobileOrTablet =
          typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile|EZLiveAndroidApp/i.test(navigator.userAgent);

        // Pick primary physical lens matching active facingMode ('environment' -> main back camera, 'user' -> main front camera)
        let resolvedLensId = videoDevId !== undefined ? videoDevId : selectedVideoDeviceIdRef.current;
        if (!resolvedLensId && isMobileOrTablet) {
          try {
            const avail = await navigator.mediaDevices.enumerateDevices();
            const vInputs = avail.filter((d) => d.kind === 'videoinput' && d.deviceId);
            if (facing === 'environment') {
              const backs = vInputs.filter(
                (d) =>
                  /back|rear|environment/i.test(d.label || '') &&
                  !/front|user|selfie/i.test(d.label || '')
              );
              const mainBack = backs.find(
                (d) =>
                  !/ultra|0\.5|0\.6|wide-angle|tele|periscope|3x|5x|10x|macro|depth|tof/i.test(
                    d.label || ''
                  )
              );
              resolvedLensId = (mainBack || backs[0])?.deviceId || '';
            } else {
              const fronts = vInputs.filter((d) => /front|user|selfie/i.test(d.label || ''));
              const mainFront = fronts.find(
                (d) => !/under|inner|depth|ir/i.test(d.label || '')
              );
              resolvedLensId = (mainFront || fronts[0])?.deviceId || '';
            }
          } catch {}
        }

        let stream: MediaStream | null = null;

        // Attempt 1: Exact primary lens ID for active Back/Front mode (or ideal facingMode fallback)
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              ...(resolvedLensId
                ? { deviceId: { exact: resolvedLensId } }
                : isMobileOrTablet
                  ? { facingMode: { exact: facing } }
                  : {}),
              width: { ideal: targetW },
              height: { ideal: targetH },
              frameRate: is60fps ? { min: 45, ideal: 60, max: 60 } : { ideal: 30 },
            },
            audio: preserveLiveAudio
              ? false
              : audioDevId
                ? { deviceId: { ideal: audioDevId } }
                : {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                  },
          });
        } catch (initialErr) {
          console.warn('Primary getUserMedia rejected, attempting universal fallback without audio constraints:', initialErr);
          try {
            // Attempt 2: Video with ideal deviceId + simple audio (or video-only if preserving live audio)
            stream = await navigator.mediaDevices.getUserMedia({
              video: {
                ...(videoDevId
                  ? { deviceId: { ideal: videoDevId } }
                  : isMobileOrTablet
                    ? { facingMode: { ideal: facing } }
                    : {}),
                width: { ideal: targetW },
                height: { ideal: targetH },
                frameRate: { ideal: is60fps ? 60 : 30 },
              },
              audio: preserveLiveAudio ? false : true,
            });
          } catch (audioErr) {
            console.warn('Audio+video rejected, attempting video-only mode:', audioErr);
            try {
              // Attempt 3: Video only with facingMode / deviceId
              stream = await navigator.mediaDevices.getUserMedia({
                video: videoDevId
                  ? { deviceId: { ideal: videoDevId } }
                  : isMobileOrTablet
                    ? { facingMode: { ideal: facing } }
                    : true,
                audio: false,
              });
            } catch (videoFacingErr) {
              console.warn('Video facingMode rejected, attempting bare video:true fallback:', videoFacingErr);
              try {
                // Attempt 4: Bare video:true
                stream = await navigator.mediaDevices.getUserMedia({
                  video: true,
                  audio: false,
                });
              } catch (videoOnlyErr) {
                // Attempt 5: Enumerate available video devices and pick the first one explicitly
                const allDevs = await navigator.mediaDevices.enumerateDevices().catch(() => []);
                const vDevs = allDevs.filter((d) => d.kind === 'videoinput');
                if (vDevs.length > 0 && vDevs[0].deviceId) {
                  stream = await navigator.mediaDevices.getUserMedia({
                    video: { deviceId: { ideal: vDevs[0].deviceId } },
                    audio: false,
                  });
                } else {
                  throw videoOnlyErr;
                }
              }
            }
          }
        }

        if (!stream) {
          throw new Error('Unable to acquire media stream from device.');
        }

        if (preservedAudioTrack && preservedAudioTrack.readyState === 'live') {
          stream = new MediaStream([...stream.getVideoTracks(), preservedAudioTrack]);
        }

        mediaStreamRef.current = stream;

        // Inspect hardware camera capabilities (Optical Zoom range, Torch, Continuous Autofocus, EV Exposure)
        const vTrack = stream.getVideoTracks()[0];
        if (vTrack) {
          try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const caps: any = typeof (vTrack as any).getCapabilities === 'function' ? (vTrack as any).getCapabilities() : {};
            setCameraCapabilities({
              zoomSupported: Boolean(caps.zoom && caps.zoom.max > caps.zoom.min),
              zoomMin: caps.zoom?.min ?? 1,
              zoomMax: caps.zoom?.max ?? 10,
              torchSupported: Boolean(caps.torch),
              focusModes: Array.isArray(caps.focusMode) ? caps.focusMode : ['continuous'],
              exposureModes: Array.isArray(caps.exposureMode) ? caps.exposureMode : ['continuous'],
              exposureCompMin: caps.exposureCompensation?.min ?? -2,
              exposureCompMax: caps.exposureCompensation?.max ?? 2,
              whiteBalanceModes: Array.isArray(caps.whiteBalanceMode) ? caps.whiteBalanceMode : ['continuous'],
            });

            // Enable continuous court autofocus & auto-exposure by default if supported
            if (typeof vTrack.applyConstraints === 'function') {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const initAdv: Record<string, any> = {};
              if (Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
                initAdv.focusMode = 'continuous';
              }
              if (Array.isArray(caps.exposureMode) && caps.exposureMode.includes('continuous')) {
                initAdv.exposureMode = 'continuous';
              }
              if (Object.keys(initAdv).length > 0) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                vTrack.applyConstraints({ advanced: [initAdv] } as any).catch(() => {});
              }
            }
          } catch {}

          // Auto-Reconnect Watchdog: if folding/unfolding the Galaxy Fold 8 Ultra or Android HAL drops the track, auto-recover!
          vTrack.onended = () => {
            console.warn('Camera video track ended (fold/unfold or HAL switch) — auto-reconnecting...');
            setTimeout(() => {
              startCamera(
                facingModeRef.current,
                selectedVideoDeviceIdRef.current || undefined,
                selectedAudioDeviceIdRef.current || undefined
              );
            }, 350);
          };
        }

        // Apply active microphone mute state to physical stream tracks
        if (stream.getAudioTracks().length > 0) {
          stream.getAudioTracks().forEach((track) => {
            track.enabled = !micMutedRef.current;
          });
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.muted = true;
          videoRef.current.playsInline = true;
          await videoRef.current.play().catch((playErr) => {
            console.warn('Video auto-play caught:', playErr);
          });
        }

        if (compositorRef.current && videoRef.current) {
          compositorRef.current.setVideoSource(videoRef.current);
          compositorRef.current.syncCameraFps(is60fps ? 60 : 30);
          compositorRef.current.setMicSource(stream);
          compositorRef.current.setMicGain(micVolumeRef.current, micMutedRef.current);
          if (settings.enableReplayBuffer) {
            const compStream = compositorRef.current.getCompositeStream(stream);
            recorderRef.current?.startReplayBuffer(compStream);
          } else {
            recorderRef.current?.stopReplayBuffer();
          }
        }

        // Update isolated VU meter stream ref & push live camera/mic swap to any connected WebRTC guest
        setHostMediaStream(stream);
        guestHostRef.current?.replaceHostStream(stream).catch(() => {});

        const liveAudioTracks = stream.getAudioTracks().filter((t) => t.readyState === 'live');
        setHasCamera(stream.getVideoTracks().length > 0);
        setHasAudio(liveAudioTracks.length > 0);
        setCameraError(null);
        if (liveAudioTracks.length === 0) {
          showStudioToast('Microphone unavailable — tap Reconnect Mic in the MIC tab', 'warn');
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        setVideoDevices(devices.filter((d) => d.kind === 'videoinput'));
        setAudioDevices(devices.filter((d) => d.kind === 'audioinput'));
      } catch (err: unknown) {
        console.error('Camera access error:', err);
        setHasCamera(false);
        const errName = (err as { name?: string })?.name || '';
        if (errName === 'NotReadableError' || errName === 'TrackStartError') {
          setCameraError('Camera is currently in use or switching lenses. Tap Connect Camera to re-sync.');
        } else if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setCameraError('Camera permission was blocked. Allow Camera access and tap Connect Camera.');
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setCameraError('No physical camera detected. Select a camera lens or click Share Screen.');
        } else {
          setCameraError('Camera not connected yet. Tap Connect Camera or choose a lens.');
        }
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          setVideoDevices(devices.filter((d) => d.kind === 'videoinput'));
          setAudioDevices(devices.filter((d) => d.kind === 'audioinput'));
        } catch {}
      } finally {
        cameraLockRef.current = false;
      }
    },
    [settings.targetResolution, settings.enableReplayBuffer, showStudioToast]
  );

  const hasInitiatedCamera = useRef(false);
  useEffect(() => {
    if (!hasInitiatedCamera.current) {
      hasInitiatedCamera.current = true;
      startCamera('environment');
    }

    // Listen for Android Native Runtime Permission Grant event so camera starts immediately after tapping "Allow"
    const handleAndroidPermGranted = () => {
      if (!mediaStreamRef.current || mediaStreamRef.current.getVideoTracks().length === 0) {
        startCamera(
          facingModeRef.current,
          selectedVideoDeviceIdRef.current || undefined,
          selectedAudioDeviceIdRef.current || undefined
        );
      }
    };
    window.addEventListener('ANDROID_PERMISSIONS_GRANTED', handleAndroidPermGranted);

    // Auto-resume camera if app returns from background or foldable screen state changes
    const handleVisibilityRecovery = () => {
      if (document.visibilityState === 'visible') {
        const vTrack = mediaStreamRef.current?.getVideoTracks()[0];
        if (!vTrack || vTrack.readyState === 'ended') {
          startCamera(
            facingModeRef.current,
            selectedVideoDeviceIdRef.current || undefined,
            selectedAudioDeviceIdRef.current || undefined
          );
        } else if (videoRef.current && videoRef.current.paused) {
          videoRef.current.play().catch(() => {});
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityRecovery);

    return () => {
      window.removeEventListener('ANDROID_PERMISSIONS_GRANTED', handleAndroidPermGranted);
      document.removeEventListener('visibilitychange', handleVisibilityRecovery);
    };
  }, [startCamera]);

  // Separate unmount cleanup so changing lens/resolution never kills the active stream via effect re-run
  useEffect(() => {
    return () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const handleFlipCamera = useCallback(() => {
    const nextFacing = facingModeRef.current === 'environment' ? 'user' : 'environment';
    facingModeRef.current = nextFacing;
    selectedVideoDeviceIdRef.current = '';
    setFacingMode(nextFacing);
    setSelectedVideoDeviceId('');
    cameraLockRef.current = false;
    startCamera(nextFacing, '');
    showStudioToast(
      nextFacing === 'environment' ? 'Switched to Rear Court Camera' : 'Switched to Front Camera',
      'info'
    );
  }, [startCamera, showStudioToast]);

  const handleSelectFacingMode = useCallback(
    async (mode: 'environment' | 'user') => {
      if (isScreenSharing) {
        if (screenStreamRef.current) {
          screenStreamRef.current.getTracks().forEach((t) => t.stop());
          screenStreamRef.current = null;
        }
        if (compositorRef.current) {
          compositorRef.current.setScreenShareSource(null);
        }
        setIsScreenSharing(false);
        setParticipants((prev) =>
          prev.map((p) => (p.role === 'screenshare' ? { ...p, onStage: false, videoTrack: undefined } : p))
        );
      }
      facingModeRef.current = mode;
      selectedVideoDeviceIdRef.current = '';
      setFacingMode(mode);
      setSelectedVideoDeviceId('');
      cameraLockRef.current = false;
      await startCamera(mode, '');
      showStudioToast(
        mode === 'environment' ? 'Switched to Rear Court Camera' : 'Switched to Front Camera',
        'info'
      );
    },
    [isScreenSharing, startCamera, showStudioToast]
  );

  const handleToggleMicMute = useCallback(() => {
    setMicMuted((prev) => {
      const next = !prev;
      micMutedRef.current = next;
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = !next;
        });
      }
      compositorRef.current?.setMicGain(micVolume, next);
      if (next) {
        setAudioLevel(0);
      }
      return next;
    });
  }, [micVolume]);

  // Keep compositor mic gain node synchronized with the Input Gain fader and mute state
  useEffect(() => {
    compositorRef.current?.setMicGain(micVolume, micMuted);
  }, [micVolume, micMuted]);

  // Screen Share Toggle
  const handleToggleScreenShare = useCallback(async () => {
    if (isScreenSharing) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      if (compositorRef.current) {
        compositorRef.current.setScreenShareSource(null);
      }
      setIsScreenSharing(false);
      setParticipants((prev) =>
        prev.map((p) => (p.role === 'screenshare' ? { ...p, onStage: false, videoTrack: undefined } : p))
      );
    } else {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getDisplayMedia !== 'function'
      ) {
        showStudioToast('Screen Share requires a desktop browser. Use Rear / Front Cam on mobile.', 'warn');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
        screenStreamRef.current = stream;

        if (screenShareVideoRef.current) {
          screenShareVideoRef.current.srcObject = stream;
          await screenShareVideoRef.current.play().catch(() => {});
        }

        if (compositorRef.current && screenShareVideoRef.current) {
          compositorRef.current.setScreenShareSource(screenShareVideoRef.current);
        }

        setIsScreenSharing(true);
        const track = stream.getVideoTracks()[0];
        setParticipants((prev) =>
          prev.map((p) => (p.role === 'screenshare' ? { ...p, onStage: true, videoTrack: track } : p))
        );

        showStudioToast('Screen Share started', 'success');

        stream.getVideoTracks()[0].onended = () => {
          handleToggleScreenShare();
        };
      } catch (err) {
        console.warn('Screen share cancelled or failed:', err);
        showStudioToast('Screen Share cancelled or unavailable on this device.', 'warn');
      }
    }
  }, [isScreenSharing, showStudioToast]);

  // Trigger 10-Second Slow-Motion Instant Replay
  const handleTriggerInstantReplay = useCallback(() => {
    if (!recorderRef.current || !compositorRef.current) {
      showStudioToast('Replay engine is initializing — try again in a second.', 'warn');
      return;
    }
    const replayUrl = recorderRef.current.getInstantReplayUrl();
    if (replayUrl) {
      compositorRef.current.playInstantReplay(replayUrl);
      showStudioToast('Playing 10s Slow-Mo Instant Replay', 'success');
    } else if (!settings.enableReplayBuffer) {
      const nextSettings = { ...settings, enableReplayBuffer: true };
      handleSaveSettings(nextSettings);
      showStudioToast('Instant Replay ON — wait ~5s then tap Replay again.', 'info');
    } else {
      showStudioToast('Replay buffer warming up — need 3s of live video.', 'warn');
    }
  }, [settings, showStudioToast]);

  const handleOpenScoreboardControl = useCallback(() => {
    setIsSidebarOpen(true);
  }, []);

  const handleSelectVideoDeviceStage = useCallback(
    (id: string) => {
      selectedVideoDeviceIdRef.current = id;
      setSelectedVideoDeviceId(id);
      if (id) {
        const picked = videoDevices.find((d) => d.deviceId === id);
        const label = picked?.label || '';
        if (/front|user|selfie/i.test(label)) {
          facingModeRef.current = 'user';
          setFacingMode('user');
        } else if (/back|rear|environment/i.test(label)) {
          facingModeRef.current = 'environment';
          setFacingMode('environment');
        }
      }
      cameraLockRef.current = false;
      startCamera(facingModeRef.current, id, selectedAudioDeviceIdRef.current);
    },
    [startCamera, videoDevices]
  );

  const handleRetryCameraStage = useCallback(() => {
    cameraLockRef.current = false;
    startCamera(
      facingModeRef.current,
      selectedVideoDeviceIdRef.current || undefined,
      selectedAudioDeviceIdRef.current || undefined
    );
  }, [startCamera]);

  const handleSelectCameraResolutionStage = useCallback(
    (preset: '720p30' | '1080p30' | '1080p60') => {
      setProCameraSettings((prev) => ({ ...prev, resolutionPreset: preset }));
      const nextSettings = { ...settings, targetResolution: preset };
      handleSaveSettings(nextSettings);
      if (compositorRef.current) {
        compositorRef.current.syncCameraFps(preset.endsWith('60') ? 60 : 30);
        // Keep Android Fold preview lightweight (720p60) and upgrade resolution cleanly on record/stream
        const isAndroid =
          typeof navigator !== 'undefined' &&
          /Android|EZLiveAndroidApp/i.test(navigator.userAgent || '');
        if (!isAndroid) {
          const is1080 = preset.startsWith('1080');
          compositorRef.current.setStreamResolution(
            is1080 ? 1920 : 1280,
            is1080 ? 1080 : 720
          );
        }
      }
      cameraLockRef.current = false;
      startCamera(
        facingModeRef.current,
        selectedVideoDeviceIdRef.current || undefined,
        selectedAudioDeviceIdRef.current || undefined,
        preset
      );
    },
    [settings, startCamera]
  );

  // Auto-switch between Front Cam ('user') and Rear Court Cam ('environment') when a scene declares its camera facingMode
  const syncSceneCameraFacing = (targetScene?: Scene) => {
    if (!targetScene || isScreenSharing) return;
    const camSource = targetScene.sources.find(
      (s): s is Extract<Source, { type: 'camera' }> => s.type === 'camera' && s.visible
    );
    const desired = camSource?.facingMode;
    if (!desired || desired === facingModeRef.current) return;
    facingModeRef.current = desired;
    selectedVideoDeviceIdRef.current = '';
    setFacingMode(desired);
    setSelectedVideoDeviceId('');
    cameraLockRef.current = false;
    startCamera(desired, '');
    showStudioToast(
      desired === 'user' ? 'Switched to Front Camera for Interview' : 'Switched to Rear Court Camera',
      'info'
    );
  };

  // Scene Switching (Supports Direct Mode and OBS Studio Mode Preview)
  const handleSelectScene = (sceneId: string) => {
    if (isStudioMode) {
      setPreviewSceneId(sceneId);
      setSelectedSourceId(null);
      return;
    }
    setActiveSceneId(sceneId);
    setPreviewSceneId(sceneId);
    setSelectedSourceId(null);
    const targetScene = scenes.find((s) => s.id === sceneId);
    if (targetScene && compositorRef.current) {
      compositorRef.current.setScene(targetScene, settings.transitionDurationMs, settings.transitionType);
    }
    syncSceneCameraFacing(targetScene);
  };

  const handleTriggerTransition = () => {
    let targetScene: Scene | undefined;
    if (isStudioMode) {
      targetScene = scenes.find((s) => s.id === previewSceneId);
    } else if (scenes.length > 0) {
      const curIdx = scenes.findIndex((s) => s.id === activeSceneId);
      const nextIdx = curIdx >= 0 ? (curIdx + 1) % scenes.length : 0;
      targetScene = scenes[nextIdx];
    }
    if (!targetScene) return;
    setActiveSceneId(targetScene.id);
    setPreviewSceneId(targetScene.id);
    setSelectedSourceId(null);
    if (compositorRef.current) {
      compositorRef.current.setScene(targetScene, settings.transitionDurationMs, settings.transitionType);
    }
    syncSceneCameraFacing(targetScene);
  };

  const handleAddScene = (name: string) => {
    const newScene: Scene = {
      id: `scene-${Date.now()}`,
      name,
      sources: [
        {
          id: `src-cam-${Date.now()}`,
          name: 'Court Camera',
          type: 'camera',
          x: 0,
          y: 0,
          width: 1920,
          height: 1080,
          opacity: 1,
          zIndex: 1,
          visible: true,
          locked: false,
          fit: 'cover',
          facingMode: 'environment',
        },
      ],
    };
    const next = [...scenes, newScene];
    updateScenes(next);
    handleSelectScene(newScene.id);
    showStudioToast(`Added "${name}"`, 'success');
  };

  const handleDuplicateScene = (sceneId: string) => {
    const sourceScene = scenes.find((s) => s.id === sceneId);
    if (!sourceScene) return;
    const duplicated: Scene = {
      id: `scene-${Date.now()}`,
      name: `${sourceScene.name} (Copy)`,
      sources: sourceScene.sources.map((src, idx) => ({
        ...src,
        id: `src-${Date.now()}-${idx}`,
      })),
    };
    const next = [...scenes, duplicated];
    updateScenes(next);
    handleSelectScene(duplicated.id);
  };

  const handleDeleteScene = (sceneId: string) => {
    if (scenes.length <= 1) return;
    const next = scenes.filter((s) => s.id !== sceneId);
    updateScenes(next);
    if (activeSceneId === sceneId) {
      handleSelectScene(next[0].id);
    }
  };

  // Source Operations (All 7 OBS Source Types)
  const targetEditingSceneId = isStudioMode ? previewSceneId : activeSceneId;

  const handleAddSource = (type: SourceType) => {
    let newSource: Source;
    const id = `src-${Date.now()}`;
    const targetScene = scenes.find((s) => s.id === targetEditingSceneId) || activeScene;
    const highestZ = targetScene.sources.reduce((max, s) => Math.max(max, s.zIndex), 0);
    const newZ = highestZ + 1;

    switch (type) {
      case 'scoreboard':
        newSource = {
          id,
          name: 'Scoreboard HUD',
          type: 'scoreboard',
          x: 658,
          y: 934,
          width: 604,
          height: 106,
          opacity: 1,
          zIndex: newZ,
          visible: true,
          locked: false,
          theme: 'nbaoverlay2',
          scale: 1,
        };
        break;
      case 'browser_url':
        const activeEmail = resolveScoreboardSessionUser(settings.scoreboardSessionUser, user?.email);
        newSource = {
          id,
          name: 'Hoop Culture Overlay',
          type: 'browser_url',
          x: 0,
          y: 0,
          width: 1920,
          height: 1080,
          opacity: 1,
          zIndex: newZ,
          visible: true,
          locked: true,
          url: `https://scoreboard.hoopculture.ca/nbaoverlay2?user=${encodeURIComponent(activeEmail)}`,
          syncDataBridge: true,
        };
        break;
      case 'video_media':
        newSource = {
          id,
          name: 'Sponsor Video / Intro MP4',
          type: 'video_media',
          x: 120,
          y: 120,
          width: 640,
          height: 360,
          opacity: 1,
          zIndex: newZ,
          visible: true,
          locked: false,
          url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
          loop: true,
          muted: true,
          fit: 'cover',
        };
        break;
      case 'image':
        newSource = {
          id,
          name: 'Sponsor Logo PNG',
          type: 'image',
          x: 1620,
          y: 60,
          width: 220,
          height: 90,
          opacity: 1,
          zIndex: newZ,
          visible: true,
          locked: false,
          url: '/hc-live-app-icon.png',
          fit: 'contain',
        };
        break;
      case 'color_solid':
        newSource = {
          id,
          name: 'Dimmer Plate',
          type: 'color_solid',
          x: 0,
          y: 0,
          width: 1920,
          height: 1080,
          opacity: 0.55,
          zIndex: newZ,
          visible: true,
          locked: false,
          color: '#080605',
          borderRadius: 0,
        };
        break;
      case 'text':
        newSource = {
          id,
          name: 'Court Label',
          type: 'text',
          x: 80,
          y: 920,
          width: 600,
          height: 80,
          opacity: 1,
          zIndex: newZ,
          visible: true,
          locked: false,
          text: 'HOOP CULTURE CHAMPIONSHIPS • COURT 1',
          fontSize: 28,
          fontFamily: 'sans-serif',
          fontWeight: 'bold',
          color: '#ffffff',
          backgroundColor: '#e8430a',
          padding: 16,
          borderRadius: 10,
        };
        break;
      default:
        newSource = {
          id,
          name: 'Camera Feed',
          type: 'camera',
          x: 0,
          y: 0,
          width: 1920,
          height: 1080,
          opacity: 1,
          zIndex: newZ,
          visible: true,
          locked: false,
          fit: 'cover',
          facingMode: 'environment',
        };
    }

    const next = scenes.map((sc) => {
      if (sc.id === targetEditingSceneId) {
        return {
          ...sc,
          sources: [...sc.sources, newSource],
        };
      }
      return sc;
    });

    updateScenes(next);
    setSelectedSourceId(id);
  };

  const handleDeleteSource = (sourceId: string) => {
    const next = scenes.map((sc) => {
      if (sc.id === targetEditingSceneId) {
        return {
          ...sc,
          sources: sc.sources.filter((s) => s.id !== sourceId),
        };
      }
      return sc;
    });
    updateScenes(next);
    if (selectedSourceId === sourceId) {
      setSelectedSourceId(null);
    }
  };

  const handleToggleSourceVisibility = (sourceId: string) => {
    const next = scenes.map((sc) => {
      if (sc.id === targetEditingSceneId) {
        return {
          ...sc,
          sources: sc.sources.map((s) => (s.id === sourceId ? { ...s, visible: !s.visible } : s)),
        };
      }
      return sc;
    });
    updateScenes(next);
  };

  const handleToggleSourceLock = (sourceId: string) => {
    const next = scenes.map((sc) => {
      if (sc.id === targetEditingSceneId) {
        return {
          ...sc,
          sources: sc.sources.map((s) => (s.id === sourceId ? { ...s, locked: !s.locked } : s)),
        };
      }
      return sc;
    });
    updateScenes(next);
  };

  const handleMoveSourceOrder = (sourceId: string, direction: 'up' | 'down') => {
    const next = scenes.map((sc) => {
      if (sc.id !== targetEditingSceneId) return sc;
      const ordered = [...sc.sources].sort((a, b) => a.zIndex - b.zIndex);
      const idx = ordered.findIndex((s) => s.id === sourceId);
      if (idx === -1) return sc;
      const swapIdx = direction === 'up' ? idx + 1 : idx - 1;
      if (swapIdx < 0 || swapIdx >= ordered.length) return sc;

      const tempZ = ordered[idx].zIndex;
      ordered[idx] = { ...ordered[idx], zIndex: ordered[swapIdx].zIndex };
      ordered[swapIdx] = { ...ordered[swapIdx], zIndex: tempZ };

      return { ...sc, sources: ordered };
    });
    updateScenes(next);
  };

  const handleUpdateSourceTransform = useCallback(
    (id: string, transform: { x: number; y: number; width: number; height: number }) => {
      setScenes((prevScenes) => {
        const next = prevScenes.map((sc) => {
          if (sc.id === activeSceneId) {
            return {
              ...sc,
              sources: sc.sources.map((s) => (s.id === id ? { ...s, ...transform } : s)),
            };
          }
          return sc;
        });
        SceneStorage.saveScenes(next);
        const updatedActive = next.find((s) => s.id === activeSceneId);
        if (updatedActive && compositorRef.current) {
          compositorRef.current.updateCurrentScene(updatedActive);
        }
        if (user) {
          saveSessionState({ scenes: next });
        }
        return next;
      });
    },
    [activeSceneId, user, saveSessionState]
  );

  const handleOpenSourceProperties = (sourceId: string) => {
    const targetScene = scenes.find((s) => s.id === targetEditingSceneId) || activeScene;
    const src = targetScene.sources.find((s) => s.id === sourceId);
    if (src) {
      setEditingSource(src);
      setIsSourcePropsOpen(true);
    }
  };

  const handleSaveSourceProperties = (updated: Source) => {
    const next = scenes.map((sc) => {
      if (sc.id === targetEditingSceneId) {
        const updatedScene: Scene = {
          ...sc,
          sources: sc.sources.map((s) => (s.id === updated.id ? updated : s)),
        };
        return updatedScene;
      }
      return sc;
    });
    updateScenes(next);
  };

  // Scoreboard changes
  const handleScoreboardChange = (update: Partial<ScoreboardState>) => {
    setScoreboard((prev) => {
      const next = { ...prev, ...update };
      if (compositorRef.current) {
        compositorRef.current.updateScoreboard(next);
      }
      if (bridgeRef.current) {
        bridgeRef.current.broadcast(next);
      }
      if (user) {
        saveSessionState({ scoreboard: next });
      }
      return next;
    });
  };

  // Participant feeds
  const handleToggleOnStage = (id: string) => {
    setParticipants((prev) =>
      prev.map((p) => (p.id === id ? { ...p, onStage: !p.onStage } : p))
    );
  };

  const handleToggleParticipantMute = (id: string) => {
    setParticipants((prev) =>
      prev.map((p) => (p.id === id ? { ...p, muted: !p.muted } : p))
    );
  };

  // Chat
  const handleSendChatMessage = (text: string) => {
    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: user?.displayName || profile?.displayName || 'Court Producer',
      platform: 'facebook',
      message: text,
      timestamp: 'Just now',
    };
    setChatMessages((prev) => [newMsg, ...prev]);
  };

  // Recording
  const buildRecordingFilenamePrefix = useCallback(() => {
    const recCfg = { ...DEFAULT_RECORDING_SETTINGS, ...(settings.recordingSettings || {}) };
    const base = (recCfg.filenamePrefix || 'hoopculture')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '') || 'hoopculture';
    if (recCfg.includeTeamNames) {
      const away = (scoreboard.awayAbbr || scoreboard.awayName || scoreboard.awayTeam || 'AWAY')
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 6)
        .toUpperCase();
      const home = (scoreboard.homeAbbr || scoreboard.homeName || scoreboard.homeTeam || 'HOME')
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 6)
        .toUpperCase();
      return `${base}_${away}_vs_${home}`;
    }
    const courtTag = (profile?.assignedCourt || 'Court1').replace(/[^a-zA-Z0-9]/g, '_');
    return `${base}_${courtTag}`;
  }, [settings.recordingSettings, scoreboard, profile?.assignedCourt]);

  const handlePickSaveFolder = useCallback(async () => {
    if (!recorderRef.current) return;
    const picked = await recorderRef.current.pickSaveDirectory();
    if (picked) {
      setSaveFolderName(picked);
      showStudioToast(`Recordings will save to folder "${picked}"`, 'success');
    }
  }, [showStudioToast]);

  const handleClearSaveFolder = useCallback(() => {
    recorderRef.current?.clearSaveDirectory();
    setSaveFolderName('');
    showStudioToast('Recording save location reset to Browser Downloads', 'info');
  }, [showStudioToast]);

  const handleDownloadRecording = useCallback(async () => {
    if (!recorderRef.current) return;
    if (recorderRef.current.isLegacyAndroidWebViewWithoutSaveBridge()) {
      const shared = await recorderRef.current.shareRecording(buildRecordingFilenamePrefix());
      if (shared) {
        showStudioToast('Recording shared/saved!', 'success');
      } else {
        showStudioToast('Older APK blocks Downloads — open Settings → Recording to preview/share or open in Chrome.', 'warn');
      }
      return;
    }
    const saved = await recorderRef.current.saveRecording(buildRecordingFilenamePrefix());
    if (!saved) {
      showStudioToast('No recording available to save yet.', 'warn');
      return;
    }
    if (saved.location === 'android_downloads') {
      showStudioToast(`Saved ${saved.filename} to Downloads/HoopCulture`, 'success');
    } else if (saved.location === 'folder') {
      showStudioToast(`Saved ${saved.filename} to "${saveFolderName}"`, 'success');
    } else {
      showStudioToast(`Saved ${saved.filename} to Downloads`, 'success');
    }
  }, [buildRecordingFilenamePrefix, saveFolderName, showStudioToast]);

  const handleShareRecording = useCallback(async () => {
    if (!recorderRef.current) return;
    const ok = await recorderRef.current.shareRecording(buildRecordingFilenamePrefix());
    if (!ok) {
      showStudioToast('File sharing cancelled or unsupported on this browser.', 'info');
    }
  }, [buildRecordingFilenamePrefix, showStudioToast]);

  const handleToggleRecording = async () => {
    if (!recorderRef.current || !compositorRef.current) {
      showStudioToast('Recording engine is warming up — try again.', 'warn');
      return;
    }

    if (recordingState.isRecording) {
      const blob = await recorderRef.current.stop();
      setLastRecording(recorderRef.current.getLastRecordingInfo());
      if (blob) {
        if (settings.recordingSettings?.autoDownloadOnStop !== false) {
          await handleDownloadRecording();
        } else {
          showStudioToast('Recording ready — open Settings → Recording to preview & save', 'success');
        }
      } else {
        showStudioToast('Recording stopped.', 'info');
      }
    } else {
      compositorRef.current.resumeAudio();
      requestWakeLock();
      setLastRecording(null);
      const recResPref = settings.recordingSettings?.resolution || 'match';
      const targetRecRes =
        recResPref === '4k'
          ? { width: 3840, height: 2160 }
          : recResPref === '2k'
            ? { width: 2560, height: 1440 }
            : recResPref === '1080p' || (recResPref === 'match' && proCameraSettings.resolutionPreset.startsWith('1080'))
              ? { width: 1920, height: 1080 }
              : { width: 1280, height: 720 };
      const effectiveRecSettings =
        targetRecRes.width >= 3000 &&
        settings.recordingSettings?.quality !== 'uhd4k_25m' &&
        settings.recordingSettings?.quality !== 'uhd4k_35m'
          ? {
              ...(settings.recordingSettings || DEFAULT_RECORDING_SETTINGS),
              resolution: '4k' as const,
              quality: 'uhd4k_25m' as const,
            }
          : targetRecRes.width >= 2400 &&
              targetRecRes.width < 3000 &&
              (settings.recordingSettings?.quality === 'standard_4m' ||
                settings.recordingSettings?.quality === 'high_6m' ||
                !settings.recordingSettings?.quality)
            ? {
                ...(settings.recordingSettings || DEFAULT_RECORDING_SETTINGS),
                resolution: '2k' as const,
                quality: 'ultra_15m' as const,
              }
            : settings.recordingSettings;
      const { stream: recStream, cleanup } = compositorRef.current.createRecordingStream(
        mediaStreamRef.current,
        effectiveRecSettings?.audioDelayMs || 0,
        targetRecRes
      );
      const success = recorderRef.current.start(recStream, effectiveRecSettings, cleanup);
      if (!success) {
        showStudioToast('Recording unavailable on this browser — check camera permissions.', 'warn');
      } else {
        const resTag =
          targetRecRes.width >= 3000
            ? '4K UHD (3840×2160)'
            : targetRecRes.width >= 2400
              ? '2K QHD'
              : targetRecRes.width >= 1920
                ? '1080p Full HD'
                : '720p HD';
        showStudioToast(`Recording ${resTag} — tap REC again to stop & save`, 'success');
      }
    }
  };

  // Streaming to Facebook Live & YouTube Live (Multistreaming)
  const handleToggleStreaming = async () => {
    if (isStreaming) {
      if (typeof window !== 'undefined' && !confirm('Are you sure you want to end the live broadcast?')) {
        return;
      }
      // Ending stream
      const fb = settings.fbSettings;
      if (fb?.activeLiveVideoId) {
        try {
          const token = fb.selectedPageToken || fb.userToken || (typeof window !== 'undefined' ? localStorage.getItem('fb_user_access_token') : null);
          await fetch('/api/facebook/live', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'end_live',
              liveVideoId: fb.activeLiveVideoId,
              userAccessToken: token,
              pageAccessToken: fb?.selectedPageToken,
            }),
          });
        } catch (e) {
          console.warn('Facebook live end error:', e);
        }
      }
      stopRelayPipeline();
      setIsStreaming(false);
      isStreamingRef.current = false;
      const updatedEnd: StreamSettings = {
        ...settings,
        fbSettings: settings.fbSettings ? { ...settings.fbSettings, activeLiveVideoId: undefined } : settings.fbSettings,
      };
      handleSaveSettings(updatedEnd);
    } else {
      // Open Streamlabs-style Go Live Setup & Destination Selection Modal
      setIsGoLiveModalOpen(true);
    }
  };

  const handleConfirmGoLive = async (config: {
    title: string;
    description: string;
    facebookEnabled: boolean;
    facebookDestinationType: 'page' | 'group' | 'stream_key';
    facebookPageId?: string;
    facebookPageName?: string;
    facebookPageToken?: string;
    facebookGroupId?: string;
    facebookGroupName?: string;
    facebookKey: string;
    youtubeEnabled: boolean;
    youtubeKey: string;
    customRtmpEnabled?: boolean;
    customRtmpUrl?: string;
    customRtmpKey?: string;
    bandwidthPreset: StreamBandwidthPreset;
    bitrateKbps: number;
    fps: number;
    width?: number;
    height?: number;
  }) => {
    if (isStartingLiveRef.current) {
      return;
    }
    isStartingLiveRef.current = true;
    try {
    // Unlock Web Audio & Screen Wake Lock synchronously inside the user tap gesture (before any await fetch) for iOS/iPadOS Safari
    compositorRef.current?.resumeAudio();
    requestWakeLock();
    setIsGoLiveModalOpen(false);

    let resolvedFbKey = config.facebookKey;
    let resolvedRtmps = settings.rtmpsUrl;
    let liveVideoId: string | undefined = undefined;

    const isSingleUseKey = Boolean(config.facebookKey?.includes('?') || config.facebookKey?.includes('s_vt='));

    // Case A: Create Live Video on Facebook Page via Graph API
    // When a Facebook Page is chosen, ALWAYS generate a fresh, active live broadcast on that Page
    if (
      config.facebookEnabled &&
      config.facebookDestinationType === 'page' &&
      config.facebookPageId &&
      (!config.facebookKey || isSingleUseKey)
    ) {
      try {
        const token =
          config.facebookPageToken ||
          settings.fbSettings?.selectedPageToken ||
          (typeof window !== 'undefined' ? localStorage.getItem('fb_user_access_token') : null);

        console.log(`📡 Creating fresh Facebook Live broadcast on Page ${config.facebookPageName || config.facebookPageId}...`);
        const res = await fetch('/api/facebook/live', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create_live',
            targetType: 'page',
            targetId: config.facebookPageId,
            pageId: config.facebookPageId,
            pageAccessToken: config.facebookPageToken,
            userAccessToken: token,
            title: config.title || 'Hoop Culture Live Broadcast',
            description: config.description || 'Streaming live from Hoop Culture Broadcast Studio',
          }),
        });

        const data = await res.json();
        if (data.error) {
          alert(`Facebook Page Live Error: ${data.error}\n\nTip: You can paste your Page's Stream Key directly to stream without API delays.`);
          return;
        }

        resolvedRtmps = data.secure_stream_url || settings.rtmpsUrl;
        resolvedFbKey = data.stream_key || '';
        liveVideoId = data.id;
        console.log(`✅ Fresh Facebook Live video created! ID: ${liveVideoId}`);
      } catch (err: any) {
        console.error('Failed to create live video on Facebook Page:', err);
        alert(`Failed to start live stream on Facebook Page: ${err?.message || err}`);
        return;
      }
    } else if (
      config.facebookEnabled &&
      config.facebookDestinationType === 'group' &&
      config.facebookGroupId &&
      (!config.facebookKey || isSingleUseKey)
    ) {
      // Case B: Create Live Video on Facebook Group via Graph API
      try {
        const token = typeof window !== 'undefined' ? localStorage.getItem('fb_user_access_token') : null;
        console.log(`📡 Creating fresh Facebook Live broadcast on Group ${config.facebookGroupName || config.facebookGroupId}...`);
        const res = await fetch('/api/facebook/live', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create_live',
            targetType: 'group',
            targetId: config.facebookGroupId,
            groupId: config.facebookGroupId,
            userAccessToken: token,
            title: config.title || 'Hoop Culture Live Broadcast',
            description: config.description || 'Streaming live from Hoop Culture Broadcast Studio',
          }),
        });

        const data = await res.json();
        if (data.error) {
          alert(`Facebook Group Live Error: ${data.error}\n\nTip: Use Group Stream Key mode to stream directly.`);
          return;
        }

        resolvedRtmps = data.secure_stream_url || settings.rtmpsUrl;
        resolvedFbKey = data.stream_key || '';
        liveVideoId = data.id;
        console.log(`✅ Fresh Facebook Group live video created! ID: ${liveVideoId}`);
      } catch (err: any) {
        console.error('Failed to create live video on Facebook Group:', err);
        alert(`Failed to start live stream on Facebook Group: ${err?.message || err}`);
        return;
      }
    }

    const updatedSettings: StreamSettings = {
      ...settings,
      rtmpsUrl: resolvedRtmps,
      // Only persist manual keys, never ephemeral single-use session keys
      streamKey: config.facebookKey && !isSingleUseKey ? config.facebookKey : settings.streamKey,
      broadcastTitle: config.title,
      broadcastDescription: config.description,
      bandwidthPreset: config.bandwidthPreset,
      fbSettings: {
        ...(settings.fbSettings || {
          mode: 'auto',
          userToken: '',
          selectedPageId: '',
          selectedPageName: '',
          selectedPageToken: '',
          broadcastTitle: '',
          broadcastDescription: '',
        }),
        destinationType: config.facebookDestinationType,
        selectedPageId: config.facebookPageId || settings.fbSettings?.selectedPageId || '',
        selectedPageName: config.facebookPageName || settings.fbSettings?.selectedPageName || '',
        selectedPageToken: config.facebookPageToken || settings.fbSettings?.selectedPageToken || '',
        selectedGroupId: config.facebookGroupId || settings.fbSettings?.selectedGroupId,
        selectedGroupName: config.facebookGroupName || settings.fbSettings?.selectedGroupName,
        groupStreamKey: config.facebookKey && !isSingleUseKey ? config.facebookKey : settings.fbSettings?.groupStreamKey,
        activeLiveVideoId: liveVideoId,
      },
      ytSettings: {
        enabled: config.youtubeEnabled,
        streamKey: config.youtubeKey,
      },
      customRtmpSettings: {
        enabled: Boolean(config.customRtmpEnabled),
        serverUrl: config.customRtmpUrl || '',
        streamKey: config.customRtmpKey || '',
      },
    };
    handleSaveSettings(updatedSettings);

    const pageLabel = config.facebookPageName ? config.facebookPageName.split(' ')[0] : 'FB';
    const destLabels = [
      config.facebookEnabled ? pageLabel : '',
      config.youtubeEnabled ? 'YT' : '',
      config.customRtmpEnabled ? 'RTMP' : '',
    ].filter(Boolean);
    const summary = destLabels.join(' + ') || 'LIVE';
    setStreamDestinationsSummary(summary);

    startRelayPipeline({
      targetRtmps: resolvedRtmps,
      facebookKey: config.facebookEnabled ? resolvedFbKey : '',
      youtubeKey: config.youtubeEnabled ? config.youtubeKey : '',
      customRtmpUrl: config.customRtmpEnabled ? config.customRtmpUrl : '',
      customRtmpKey: config.customRtmpEnabled ? config.customRtmpKey : '',
      bitrateKbps: config.bitrateKbps,
      fps: config.fps,
      width: config.width,
      height: config.height,
    });

    setIsStreaming(true);
    isStreamingRef.current = true;
    } finally {
      isStartingLiveRef.current = false;
    }
  };

  const destinations: StreamDestinations = {
    facebook: {
      enabled: Boolean(settings.fbSettings?.selectedPageId || settings.fbSettings?.userToken || settings.streamKey),
      destinationType: settings.fbSettings?.destinationType || 'page',
      pageName: settings.fbSettings?.selectedPageName || 'Hoop Culture Live',
      pageId: settings.fbSettings?.selectedPageId || '',
      groupName: settings.fbSettings?.selectedGroupName || '',
      groupId: settings.fbSettings?.selectedGroupId || '',
      streamKey: settings.fbSettings?.groupStreamKey || settings.streamKey,
      permalinkUrl: settings.fbSettings?.permalinkUrl,
      connectedUserName: settings.fbSettings?.userName,
    },
    youtube: {
      enabled: Boolean(settings.ytSettings?.streamKey),
      title: settings.ytSettings?.channelTitle || 'YouTube Live',
      streamKey: settings.ytSettings?.streamKey,
    },
    twitch: {
      enabled: false,
      channel: 'HoopCulture',
    },
    customRtmp: {
      enabled: Boolean(settings.customRtmpSettings?.enabled && settings.customRtmpSettings?.serverUrl),
      url: settings.customRtmpSettings?.serverUrl || settings.rtmpsUrl,
      streamKey: settings.customRtmpSettings?.streamKey || settings.streamKey,
    },
  };

  const handleCycleZoom = useCallback(() => {
    const steps = [1, 2, 3, 5];
    setProCameraSettings((prev) => {
      const current = prev.zoom || 1;
      const next = steps.find((z) => z > current + 0.25) ?? 1;
      return { ...prev, zoom: next, ...(next === 1 ? { panX: 0, panY: 0 } : {}) };
    });
  }, []);

  if (user && commissionerAccess.checked && !commissionerAccess.approved) {
    const statusMsg =
      commissionerAccess.status === 'brand_account'
        ? 'This Google Brand Account has no commissioner email. Sign in with your commissioner email instead.'
        : commissionerAccess.status === 'rejected' || commissionerAccess.status === 'revoked'
          ? `Your commissioner request was ${commissionerAccess.status}. Contact the league Super Admin.`
          : 'This account is not yet approved as a Hoop Culture Commissioner.';
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#080605] text-[#f2ede8] font-sans z-10 p-4">
        <div className="w-full max-w-md rounded-2xl border border-[#3a2818] bg-[#140f0c] p-6 shadow-2xl text-center">
          <div className="text-[#e8430a] text-xs font-black tracking-[0.25em] uppercase mb-2">Hoop Culture Live</div>
          <h1 className="text-xl font-black mb-2">Commissioner Access Required</h1>
          <p className="text-sm text-slate-300 mb-3">{statusMsg}</p>
          <div className="text-xs font-mono bg-[#080605] border border-[#2a1e14] rounded-lg px-3 py-2 mb-4 break-all">
            Signed in as {user.email || 'unknown'}
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={isRecheckingAccess}
              onClick={async () => {
                setIsRecheckingAccess(true);
                try {
                  await recheckAccess();
                } finally {
                  setIsRecheckingAccess(false);
                }
              }}
              className="px-4 py-2.5 rounded-lg bg-[#e8430a] hover:bg-[#ff5a1f] text-white text-sm font-bold disabled:opacity-60"
            >
              {isRecheckingAccess ? 'Checking…' : 'Re-Check Approval'}
            </button>
            <a
              href="https://engine.hoopculture.ca"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-lg border border-[#3a2818] bg-[#1f1712] hover:bg-[#2a1e14] text-sm font-bold"
            >
              Apply / Manage on Commissioner Engine
            </a>
            <button
              type="button"
              onClick={() => signOut()}
              className="px-4 py-2.5 rounded-lg border border-[#3a2818] text-slate-300 hover:text-white text-sm font-bold"
            >
              Sign Out / Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }
  const resolvedSessionUser = resolveScoreboardSessionUser(settings.scoreboardSessionUser, user?.email);
  const guestRoomId = sanitizeGuestRoomId(resolvedSessionUser || user?.uid || 'hoopculture_court1');

  // Start Host-side WebRTC Guest Greenroom Signaling via Firebase RTDB (two-way video + audio)
  useEffect(() => {
    const host = new GuestHostSession(guestRoomId, {
      getHostStream: () => mediaStreamRef.current,
      onStateChange: (state, info) => {
        setGuestState(state);
        setGuestInfo(info);
        if (state === 'connected' && info) {
          showStudioToast(`${info.name} joined Backstage Greenroom`, 'success');
        } else if (state === 'disconnected' || state === 'waiting') {
          setGuestDisplayMode('off');
          if (state === 'disconnected') {
            showStudioToast('Remote guest disconnected', 'warn');
          }
        }
      },
      onRemoteStream: (stream) => {
        setGuestStream(stream);
        const vidEl = guestVideoRef.current;
        if (vidEl) {
          if (stream) {
            if (vidEl.srcObject !== stream) {
              vidEl.srcObject = stream;
            }
            vidEl.play().catch(() => {});
          } else {
            vidEl.srcObject = null;
          }
        }
        compositorRef.current?.setGuestSource(stream ? vidEl : null, stream);
      },
    });
    host.start();
    guestHostRef.current = host;

    return () => {
      host.destroy();
      if (guestHostRef.current === host) {
        guestHostRef.current = null;
      }
      compositorRef.current?.setGuestSource(null, null);
    };
  }, [guestRoomId, showStudioToast]);

  // Sync Guest layout, audio mute, and metadata into VideoCompositor + RTDB room meta
  useEffect(() => {
    const comp = compositorRef.current;
    if (comp) {
      comp.guestDisplayMode = guestDisplayMode;
      comp.guestAudioMuted = guestAudioMuted;
      comp.guestName = guestInfo?.name || '';
      comp.guestRole = guestInfo?.role || '';
      comp.updateGuestAudioGain();
      if (guestStream && guestVideoRef.current) {
        comp.setGuestSource(guestVideoRef.current, guestStream);
      }
    }
    guestHostRef.current?.setOnAirStatus(guestDisplayMode);
  }, [guestDisplayMode, guestAudioMuted, guestInfo, guestStream]);

  const handleChangeGuestMode = useCallback(
    (mode: GuestDisplayMode) => {
      setGuestDisplayMode(mode);
      if (mode === 'off') {
        showStudioToast('Guest returned to Backstage', 'info');
      } else {
        showStudioToast(
          `${guestInfo?.name || 'Guest'} ON AIR (${mode.toUpperCase()})`,
          'success'
        );
      }
    },
    [guestInfo, showStudioToast]
  );

  const handleKickGuest = useCallback(async () => {
    setGuestDisplayMode('off');
    await guestHostRef.current?.kickGuest();
    showStudioToast('Removed guest from Greenroom', 'info');
  }, [showStudioToast]);
  const isScoreboardConnected = scoreboard.syncSource !== undefined && scoreboard.syncSource !== 'manual';

  const handleSelectLeaguePack = (pack: LeaguePackId) => {
    const currentVariant = getSceneLeagueTemplate(activeScene)?.variant || 'live_nocam';
    const nextScenes = buildLeaguePackScenes(pack, activeScoreboardStyle, resolvedSessionUser);
    const matchingScene =
      nextScenes.find((s) => getSceneLeagueTemplate(s)?.variant === currentVariant) ||
      nextScenes.find((s) => s.id === getDefaultActiveSceneId(pack)) ||
      nextScenes[0];

    setActiveLeaguePack(pack);
    handleSaveSettings({ ...settings, activeLeaguePack: pack });
    updateScenes(nextScenes);
    setActiveSceneId(matchingScene.id);
    setPreviewSceneId(matchingScene.id);
    setSelectedSourceId(null);
    compositorRef.current?.setScene(
      matchingScene,
      settings.transitionDurationMs,
      settings.transitionType
    );
    showStudioToast(`Loaded ${LEAGUE_PACKS[pack].name} Broadcast Pack`, 'success');
  };

  const handleSelectScoreboardStyle = (style: ActiveScoreboardStyle) => {
    const nextScenes = applyScoreboardStyleToScenes(scenes, style, resolvedSessionUser);
    const label = SCOREBOARD_STYLES.find((s) => s.id === style)?.label || style;

    setActiveScoreboardStyle(style);
    handleSaveSettings({ ...settings, activeScoreboardStyle: style });
    updateScenes(nextScenes);
    const updatedActive = nextScenes.find((s) => s.id === activeSceneId);
    if (updatedActive && compositorRef.current) {
      compositorRef.current.updateCurrentScene(updatedActive);
    }
    showStudioToast(`Scoreboard: ${label}`, 'info');
  };

  const toggleTheaterFallback = () => {
    if (!isPhone) {
      const nextOpen = !isTabletSidebarOpen;
      setIsTabletSidebarOpen(nextOpen);
      showStudioToast(
        nextOpen ? 'Control dock restored' : 'Theater Mode ON — tap top-right dock toggle to restore',
        'info'
      );
    } else if (isPhoneLandscape) {
      const nextOpen = !isLandscapeDrawerOpen;
      setIsLandscapeDrawerOpen(nextOpen);
      showStudioToast(nextOpen ? 'Control rack shown' : 'Theater Mode ON', 'info');
    } else {
      showStudioToast('Rotate device for full-screen court view.', 'info');
    }
  };

  const handleToggleFullscreen = () => {
    if (typeof document !== 'undefined' && document.fullscreenEnabled) {
      if (!document.fullscreenElement) {
        document.documentElement
          .requestFullscreen()
          .then(() => showStudioToast('Full Screen enabled', 'success'))
          .catch(() => toggleTheaterFallback());
      } else {
        document
          .exitFullscreen()
          .then(() => showStudioToast('Exited Full Screen', 'info'))
          .catch(() => toggleTheaterFallback());
      }
      return;
    }
    toggleTheaterFallback();
  };

  const handleSelectStudioTab = (tab: StudioPanelTab) => {
    if (!isPhone) {
      if (tab === 'scenes') {
        setIsScenesDrawerOpen((v) => !v);
        return;
      }
      setActiveStudioTab(tab);
      setIsTabletSidebarOpen(true);
      return;
    }
    if (isPhonePortrait) {
      setActiveStudioTab(tab);
      return;
    }
    // Phone Landscape: tapping the active key toggles the slide-out left rack closed
    if (isLandscapeDrawerOpen && activeStudioTab === tab) {
      setIsLandscapeDrawerOpen(false);
    } else {
      setActiveStudioTab(tab);
      setIsLandscapeDrawerOpen(true);
    }
  };

  const handleOpenScoreboardQuick = () => {
    setActiveStudioTab('layers');
    setLayersSubMode('scoreboard');
    if (!isPhone) {
      setIsTabletSidebarOpen(true);
    } else if (isPhoneLandscape) {
      setIsLandscapeDrawerOpen(true);
    }
  };

  const hasPlatformConnected = Boolean(
    destinations.facebook.enabled || destinations.youtube.enabled || destinations.customRtmp.enabled
  );

  const handleCycleResolution = () => {
    const order: Array<'720p30' | '1080p30' | '1080p60'> = ['720p30', '1080p30', '1080p60'];
    const idx = order.indexOf(proCameraSettings.resolutionPreset);
    const next = order[(idx + 1) % order.length];
    handleSelectCameraResolutionStage(next);
    const label =
      next === '720p30'
        ? '720p • 30 FPS'
        : next === '1080p60'
          ? '1080p • 60 FPS'
          : '1080p • 30 FPS';
    showStudioToast(`Camera set to ${label}`, 'info');
  };

  const handleChangeMicVolume = (v: number) => {
    setMicVolume(v);
    compositorRef.current?.setMicGain(v, v === 0 ? true : micMuted);
    if (v === 0 && !micMuted) {
      handleToggleMicMute();
    } else if (v > 0 && micMuted) {
      handleToggleMicMute();
    }
  };

  const handleRetryMic = useCallback(() => {
    cameraLockRef.current = false;
    startCamera(
      facingModeRef.current,
      selectedVideoDeviceIdRef.current || undefined,
      selectedAudioDeviceIdRef.current || undefined
    );
    showStudioToast('Reconnecting microphone...', 'info');
  }, [startCamera, showStudioToast]);

  const renderStudioInspectorBody = () => (
    <CourtInspector
      activeTab={activeStudioTab}
      hasCamera={hasCamera}
      facingMode={facingMode}
      onSelectFacingMode={handleSelectFacingMode}
      isScreenSharing={isScreenSharing}
      videoDevices={videoDevices}
      audioDevices={audioDevices}
      selectedVideoDeviceId={selectedVideoDeviceId}
      selectedAudioDeviceId={selectedAudioDeviceId}
      onSelectVideoDevice={handleSelectVideoDeviceStage}
      onSelectAudioDevice={(id) => {
        setSelectedAudioDeviceId(id);
        startCamera(facingMode, selectedVideoDeviceId, id);
        showStudioToast('Switched microphone input', 'info');
      }}
      onRetryCamera={() => {
        handleRetryCameraStage();
        showStudioToast('Reconnecting camera...', 'info');
      }}
      onFlipCamera={handleFlipCamera}
      onToggleScreenShare={handleToggleScreenShare}
      cameraCapabilities={cameraCapabilities}
      proCameraSettings={proCameraSettings}
      onUpdateProCamera={handleUpdateProCamera}
      onSelectCameraResolution={(preset) => {
        handleSelectCameraResolutionStage(preset);
        const label =
          preset === '720p30'
            ? '720p • 30 FPS'
            : preset === '1080p60'
              ? '1080p • 60 FPS'
              : '1080p • 30 FPS';
        showStudioToast(`Camera set to ${label}`, 'info');
      }}
      showGrid={showStageGrid}
      onToggleGrid={() => setShowStageGrid((v) => !v)}
      sessionUser={resolvedSessionUser}
      activeLeaguePack={activeLeaguePack}
      onSelectLeaguePack={handleSelectLeaguePack}
      activeScoreboardStyle={activeScoreboardStyle}
      onSelectScoreboardStyle={handleSelectScoreboardStyle}
      layersSubMode={layersSubMode}
      onLayersSubModeChange={setLayersSubMode}
      scenes={scenes}
      activeSceneId={activeSceneId}
      editingSceneId={targetEditingSceneId}
      selectedSourceId={selectedSourceId}
      onSelectScene={handleSelectScene}
      onAddScene={handleAddScene}
      onDuplicateScene={handleDuplicateScene}
      onDeleteScene={handleDeleteScene}
      onSelectSource={setSelectedSourceId}
      onAddSource={handleAddSource}
      onDeleteSource={handleDeleteSource}
      onToggleSourceVisibility={handleToggleSourceVisibility}
      onToggleSourceLock={handleToggleSourceLock}
      onMoveSourceOrder={handleMoveSourceOrder}
      onOpenSourceProperties={handleOpenSourceProperties}
      transitionType={settings.transitionType || 'stinger'}
      transitionDurationMs={settings.transitionDurationMs || 2000}
      onChangeTransitionType={(t: TransitionType) => {
        const nextDuration =
          t === 'stinger'
            ? 2000
            : t === 'cut'
              ? 0
              : settings.transitionDurationMs > 1200 || settings.transitionDurationMs <= 0
                ? 450
                : settings.transitionDurationMs;
        handleSaveSettings({ ...settings, transitionType: t, transitionDurationMs: nextDuration });
      }}
      onChangeTransitionDuration={(ms: number) => handleSaveSettings({ ...settings, transitionDurationMs: ms })}
      onTriggerTransition={handleTriggerTransition}
      brandKit={brandKit}
      onUpdateBrandKit={handleUpdateBrandKit}
      audioLevel={audioLevel}
      hostMediaStream={hostMediaStream}
      hasAudio={hasAudio}
      micVolume={micVolume}
      micMuted={micMuted}
      onChangeMicVolume={handleChangeMicVolume}
      onToggleMicMute={handleToggleMicMute}
      onRetryMic={handleRetryMic}
      onTriggerInstantReplay={handleTriggerInstantReplay}
      recordingState={recordingState}
      onDownloadRecording={handleDownloadRecording}
      chatMessages={chatMessages}
      highlightedChat={highlightedChat}
      onHighlightChat={setHighlightedChat}
      onSendChatMessage={handleSendChatMessage}
      tickerConfig={tickerConfig}
      onUpdateTicker={setTickerConfig}
      activeBanner={activeBanner}
      onToggleBanner={setActiveBanner}
      guestState={guestState}
      guestInfo={guestInfo}
      guestStream={guestStream}
      guestDisplayMode={guestDisplayMode}
      guestAudioMuted={guestAudioMuted}
      guestMonitorAudio={guestMonitorAudio}
      onChangeGuestMode={handleChangeGuestMode}
      onToggleGuestAudioMuted={() => setGuestAudioMuted((v) => !v)}
      onToggleGuestMonitorAudio={() => setGuestMonitorAudio((v) => !v)}
      onOpenGuestInvite={() => setIsGuestInviteOpen(true)}
      onKickGuest={handleKickGuest}
    />
  );

  return (
    <div className="fixed inset-0 h-[100dvh] w-full flex flex-col bg-[#080605] overflow-hidden font-sans select-none text-[#f2ede8] z-10">
      {/* Floating In-Studio Toast Pill */}
      {studioToast && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-[70] pointer-events-none px-4 max-w-[92vw]"
          style={{ top: 'calc(4rem + env(safe-area-inset-top))' }}
        >
          <div
            className={`px-4 py-2 rounded-lg backdrop-blur-xl shadow-2xl border text-[12px] font-bold text-center whitespace-nowrap ${
              studioToast.tone === 'success'
                ? 'bg-[#121912]/95 border-emerald-500/60 text-emerald-200'
                : studioToast.tone === 'warn'
                  ? 'bg-[#20140a]/95 border-[#fbbf24]/65 text-[#fde68a]'
                  : 'bg-[#1a120c]/95 border-[#ff6b1a]/60 text-[#f2ede8]'
            }`}
          >
            {studioToast.message}
          </div>
        </div>
      )}

      {/* Hidden Source Elements (sized 32x18 at opacity 0.01 so browser hardware decoders never freeze/throttle) */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{ position: 'fixed', width: '32px', height: '18px', opacity: 0.01, pointerEvents: 'none', bottom: 0, right: 0, zIndex: -1 }}
      />
      <video
        ref={screenShareVideoRef}
        autoPlay
        playsInline
        muted
        style={{ position: 'fixed', width: '32px', height: '18px', opacity: 0.01, pointerEvents: 'none', bottom: 0, right: 0, zIndex: -1 }}
      />
      <video
        ref={guestVideoRef}
        autoPlay
        playsInline
        muted={!guestMonitorAudio}
        style={{ position: 'fixed', width: '32px', height: '18px', opacity: 0.01, pointerEvents: 'none', bottom: 0, right: 0, zIndex: -1 }}
      />
      {/* Silent looping keep-awake MP4 so iOS Home-Screen PWAs keep the screen awake (WebKit Bug #254545) */}
      <video
        ref={noSleepVideoRef}
        src="/nosleep.mp4"
        loop
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        style={{ position: 'fixed', width: '2px', height: '2px', opacity: 0.01, pointerEvents: 'none', bottom: 0, left: 0, zIndex: 1 }}
      />

      {/* Main Switcher Grid — stageWorkspace stays FIRST DOM child across all form factors so <canvas> never unmounts! */}
      <div className={`flex-1 min-h-0 flex overflow-hidden relative ${isPhonePortrait ? 'flex-col' : 'flex-row'}`}>
        {/* SLOT 0: PRIMARY WORKSPACE (Top Action Bar + Persistent 16:9 Stage + Bottom Scenes Drawer / Phone Portrait Lower Panel) */}
        <div
          className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden relative"
          style={{
            background: 'radial-gradient(ellipse at 50% 42%, rgba(232,67,10,0.06) 0%, #080605 72%)',
          }}
        >
          <CourtTopActionBar
            compact={isPhoneLandscape}
            showSidebarToggle={!isPhone}
            isSidebarOpen={isTabletSidebarOpen}
            onToggleSidebar={() => setIsTabletSidebarOpen((v) => !v)}
            assignedCourt={profile?.assignedCourt || 'Court 1 — Championship Hardwood'}
            isScoreboardConnected={isScoreboardConnected}
            isStreaming={isStreaming}
            recordingState={recordingState}
            relayStats={relayStats}
            resolutionPreset={proCameraSettings.resolutionPreset}
            hasPlatformConnected={hasPlatformConnected}
            isPopoverOpen={isPopoverOpen}
            onOpenScoreboard={handleOpenScoreboardQuick}
            onTriggerInstantReplay={handleTriggerInstantReplay}
            onToggleRecording={handleToggleRecording}
            onToggleStreaming={handleToggleStreaming}
            onCycleResolution={handleCycleResolution}
            onOpenPlatforms={() => setIsPlatformsModalOpen(true)}
            onTogglePopover={() => setIsPopoverOpen((v) => !v)}
          />

          {/* PERSISTENT 16:9 MONITOR */}
          <div
            key="persistent-court-stage"
            className={
              isPhonePortrait
                ? 'w-full shrink-0 flex flex-col bg-[#080605] p-1.5'
                : 'flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden'
            }
            style={
              isPhonePortrait
                ? undefined
                : isPhoneLandscape
                  ? {
                      paddingTop: '0.35rem',
                      paddingBottom: 'calc(0.35rem + env(safe-area-inset-bottom))',
                      paddingLeft: '0.4rem',
                      paddingRight: 'calc(0.45rem + env(safe-area-inset-right))',
                    }
                  : {
                      padding: '0.5rem',
                      containerType: 'size',
                    }
            }
          >
            <PreviewStage
              canvasRef={canvasRef}
              videoRef={videoRef}
              activeScene={activeScene}
              selectedSourceId={selectedSourceId}
              onSelectSource={setSelectedSourceId}
              onUpdateSourceTransform={handleUpdateSourceTransform}
              hasCamera={hasCamera}
              isScreenSharing={isScreenSharing}
              cameraError={cameraError}
              videoDevices={videoDevices}
              selectedVideoDeviceId={selectedVideoDeviceId}
              onSelectVideoDevice={handleSelectVideoDeviceStage}
              onRetryCamera={handleRetryCameraStage}
              onToggleScreenShare={handleToggleScreenShare}
              onFlipCamera={handleFlipCamera}
              onTriggerInstantReplay={handleTriggerInstantReplay}
              onOpenScoreboardControl={handleOpenScoreboardQuick}
              isStreaming={isStreaming}
              isCanvasOverlayActive={isStreaming || recordingState.isRecording || isTransitioning}
              cameraCapabilities={cameraCapabilities}
              proCameraSettings={proCameraSettings}
              onUpdateProCamera={handleUpdateProCamera}
              onSelectCameraResolution={handleSelectCameraResolutionStage}
              hideStageHeader
              compactPhonePortrait={isPhonePortrait}
              isPhoneMode={isPhone}
              externalShowGrid={showStageGrid}
              externalProCamOpen={isPhone ? proCamOpen : undefined}
              onExternalProCamToggle={isPhone ? setProCamOpen : undefined}
            />
          </div>

          {/* FOLD, TABLET & DESKTOP: Collapsible Bottom Scenes Drawer */}
          {!isPhone && (
            <CourtBottomScenesDrawer
              isOpen={isScenesDrawerOpen}
              onToggleOpen={() => setIsScenesDrawerOpen((v) => !v)}
              scenes={scenes}
              activeSceneId={activeSceneId}
              onSelectScene={handleSelectScene}
              onAddScene={handleAddScene}
              activeLeaguePack={activeLeaguePack}
              onSelectLeaguePack={handleSelectLeaguePack}
              activeScoreboardStyle={activeScoreboardStyle}
              onSelectScoreboardStyle={handleSelectScoreboardStyle}
              hasLeftSidebar={isTabletSidebarOpen}
            />
          )}

          {/* PHONE PORTRAIT: Lower Panel + Non-Overlapping Docked 5-Key Bottom Footer */}
          {isPhonePortrait && (
            <div className="flex-1 min-h-0 flex flex-col bg-[#0d0907] border-t-2 border-t-[#e8430a]/55 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-hidden">
                {renderStudioInspectorBody()}
              </div>
              <CourtPhoneDock
                orientation="horizontal"
                activeTab={activeStudioTab}
                onSelectTab={handleSelectStudioTab}
              />
            </div>
          )}
        </div>

        {/* SLOT 1: LEFT COLLAPSIBLE SIDEBAR (FOLD, TABLET & DESKTOP) — visually ordered left via `order-first` */}
        {!isPhone && isTabletSidebarOpen && (
          <aside
            className="order-first shrink-0 h-full w-[264px] md:w-[288px] lg:w-[336px] bg-[#0d0907] border-r border-[#2a1e15] flex flex-col overflow-hidden z-20"
            style={{
              paddingLeft: 'env(safe-area-inset-left)',
              paddingBottom: 'env(safe-area-inset-bottom)',
            }}
          >
            <CourtLeftSidebarHeader
              activeTab={activeStudioTab}
              onSelectTab={handleSelectStudioTab}
              onCollapseSidebar={() => setIsTabletSidebarOpen(false)}
            />
            <div className="flex-1 min-h-0 overflow-hidden">
              {renderStudioInspectorBody()}
            </div>
          </aside>
        )}

        {/* SLOT 1: LEFT VERTICAL 5-KEY RAIL + SLIDE-OUT PANEL (PHONE LANDSCAPE) — visually ordered left via `order-first` */}
        {isPhoneLandscape && (
          <div className="order-first shrink-0 h-full flex flex-row z-20">
            <CourtPhoneDock
              orientation="vertical"
              activeTab={activeStudioTab}
              isDrawerOpen={isLandscapeDrawerOpen}
              onSelectTab={handleSelectStudioTab}
            />
            {isLandscapeDrawerOpen && (
              <aside
                className="shrink-0 h-full w-[min(300px,46vw)] bg-[#0d0907] border-r border-[#e8430a]/45 flex flex-col overflow-hidden"
                style={{
                  paddingTop: 'env(safe-area-inset-top)',
                  paddingBottom: 'env(safe-area-inset-bottom)',
                }}
              >
                <div className="flex-1 min-h-0 overflow-hidden">
                  {renderStudioInspectorBody()}
                </div>
              </aside>
            )}
          </div>
        )}
      </div>

      {/* SHARED: Hoop Culture Broadcast Console Popover Menu */}
      <CourtSettingsPopover
        isOpen={isPopoverOpen}
        onClose={() => setIsPopoverOpen(false)}
        user={user}
        assignedCourt={profile?.assignedCourt || 'Court 1 — Championship Hardwood'}
        courtOptions={COURT_OPTIONS}
        isScoreboardConnected={isScoreboardConnected}
        scoreboardSyncUser={resolvedSessionUser}
        destinations={destinations}
        recordingState={recordingState}
        onToggleFullscreen={handleToggleFullscreen}
        onOpenScenesGallery={() => {
          if (!isPhone) {
            setIsScenesDrawerOpen(true);
          } else if (isPhonePortrait) {
            setActiveStudioTab('scenes');
          } else {
            setActiveStudioTab('scenes');
            setIsLandscapeDrawerOpen(true);
          }
        }}
        onOpenBrandPanel={() => {
          setActiveStudioTab('brand');
          if (!isPhone) setIsTabletSidebarOpen(true);
          else if (isPhoneLandscape) setIsLandscapeDrawerOpen(true);
        }}
        onTriggerInstantReplay={handleTriggerInstantReplay}
        onOpenPlatforms={() => setIsPlatformsModalOpen(true)}
        onUpdateAssignedCourt={updateAssignedCourt}
        onOpenGuestInvite={() => setIsGuestInviteOpen(true)}
        onDownloadRecording={handleDownloadRecording}
        onOpenSettingsModal={() => setIsSettingsOpen(true)}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        onSignOut={() => signOut()}
      />

      {/* Guest Invite Modal */}
      <GuestInviteModal
        isOpen={isGuestInviteOpen}
        onClose={() => setIsGuestInviteOpen(false)}
        roomId={guestRoomId}
        guestState={guestState}
        guestInfo={guestInfo}
        guestDisplayMode={guestDisplayMode}
        onChangeGuestMode={handleChangeGuestMode}
        onKickGuest={handleKickGuest}
      />

      {/* Source Properties Modal */}
      <SourcePropertiesModal
        source={editingSource}
        isOpen={isSourcePropsOpen}
        onClose={() => setIsSourcePropsOpen(false)}
        onSave={handleSaveSourceProperties}
      />

      {/* Streamlabs-style Go Live Setup & Destination Selection Modal */}
      <GoLiveModal
        isOpen={isGoLiveModalOpen}
        onClose={() => setIsGoLiveModalOpen(false)}
        settings={settings}
        scoreboard={scoreboard}
        onSaveSettings={handleSaveSettings}
        onConfirmGoLive={handleConfirmGoLive}
      />

      {/* Streamlabs Connected Platforms Modal */}
      <ConnectedPlatformsModal
        isOpen={isPlatformsModalOpen}
        onClose={() => setIsPlatformsModalOpen(false)}
        settings={settings}
        onSaveSettings={handleSaveSettings}
      />

      {/* Studio Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onSaveSettings={handleSaveSettings}
        videoDevices={videoDevices}
        audioDevices={audioDevices}
        selectedVideoDeviceId={selectedVideoDeviceId}
        selectedAudioDeviceId={selectedAudioDeviceId}
        recordingState={recordingState}
        lastRecording={lastRecording}
        saveFolderName={saveFolderName}
        supportsCustomFolder={typeof window !== 'undefined' && 'showDirectoryPicker' in window}
        onPickSaveFolder={handlePickSaveFolder}
        onClearSaveFolder={handleClearSaveFolder}
        onDownloadRecording={handleDownloadRecording}
        onShareRecording={handleShareRecording}
        canShareRecording={Boolean(recorderRef.current?.canShareFile())}
        isLegacyAndroidApk={Boolean(recorderRef.current?.isLegacyAndroidWebViewWithoutSaveBridge())}
        onSelectVideoDevice={(id) => {
          setSelectedVideoDeviceId(id);
          startCamera(facingMode, id, selectedAudioDeviceId);
        }}
        onSelectAudioDevice={(id) => {
          setSelectedAudioDeviceId(id);
          startCamera(facingMode, selectedVideoDeviceId, id);
        }}
        onExportScenes={() => {
          const json = SceneStorage.exportSceneCollection(scenes);
          const blob = new Blob([json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `hoopculture_scenes_${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
        }}
        onImportScenes={(json) => {
          const imported = SceneStorage.importSceneCollection(json);
          if (imported) {
            updateScenes(imported);
            handleSelectScene(imported[0].id);
          }
        }}
        onResetScenes={() => {
          const defaults = SceneStorage.resetToDefaultScenes();
          updateScenes(defaults);
          handleSelectScene(defaults[0].id);
        }}
      />

      {/* Auth Modal */}
      {isAuthModalOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-3 pl-[calc(0.75rem+env(safe-area-inset-left))] pr-[calc(0.75rem+env(safe-area-inset-right))] pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="bg-[#140f0c] border border-[#3a2818] rounded-2xl max-w-sm w-full max-h-[92dvh] overflow-y-auto p-5 sm:p-6 text-center shadow-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hc-live-app-icon.png" alt="Hoop Culture Live" className="w-16 h-16 rounded-2xl object-contain mx-auto mb-3 drop-shadow-lg" />
            <h3 className="text-lg font-black text-[#f2ede8] uppercase tracking-wide">
              Operator Sign In
            </h3>
            <div className="text-[11px] font-bold text-[#ff6b1a] uppercase tracking-wider mb-3">
              Hoop Culture Ecosystem
            </div>

            {/* Error Banner */}
            {authError && (
              <div className="p-3 bg-red-950/70 border border-red-500/50 rounded-xl text-left text-xs text-red-200 mb-4">
                <p className="font-semibold">{authError}</p>
              </div>
            )}

            <div className="space-y-2.5">
              <button
                onClick={async () => {
                  try {
                    await signInGoogle();
                    setIsAuthModalOpen(false);
                  } catch (e) {
                    // handled by authError
                  }
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-white text-slate-900 rounded-xl font-bold text-xs hover:bg-slate-100 transition shadow"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Continue with Google</span>
              </button>

              <button
                onClick={async () => {
                  try {
                    await signInFacebook();
                    setIsAuthModalOpen(false);
                  } catch (e) {
                    // handled by authError
                  }
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#1877F2] text-white rounded-xl font-bold text-xs hover:bg-[#166fe5] transition shadow"
              >
                <svg className="w-4 h-4 fill-white" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
                <span>Continue with Facebook</span>
              </button>
            </div>

            <div className="flex items-center my-4">
              <div className="flex-1 border-b border-[#2a1e14]"></div>
              <span className="px-3 text-[10px] uppercase font-bold text-slate-500 tracking-wider">or league credentials</span>
              <div className="flex-1 border-b border-[#2a1e14]"></div>
            </div>

            {/* League Email & Password Login */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSubmitting(true);
                try {
                  const u = await signInWithCredentials(leagueEmail, leaguePassword);
                  if (u) {
                    setIsAuthModalOpen(false);
                  }
                } catch (err) {
                  // error handled by authError
                } finally {
                  setIsSubmitting(false);
                }
              }}
              className="space-y-3 text-left"
            >
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1 uppercase tracking-wide">
                  League Email
                </label>
                <input
                  type="email"
                  required
                  value={leagueEmail}
                  onChange={(e) => setLeagueEmail(e.target.value)}
                  placeholder="admin@hoopculture.ca"
                  className="w-full bg-black/60 border border-[#3a2818] rounded-xl px-3 py-2 text-xs text-[#f2ede8] focus:outline-none focus:border-[#e8430a]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1 uppercase tracking-wide">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={leaguePassword}
                  onChange={(e) => setLeaguePassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-black/60 border border-[#3a2818] rounded-xl px-3 py-2 text-xs text-[#f2ede8] focus:outline-none focus:border-[#e8430a]"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !leagueEmail || !leaguePassword}
                className="w-full py-2.5 px-4 bg-gradient-to-r from-[#e8430a] to-[#ff6b1a] hover:from-[#ff6b1a] hover:to-[#ff8c00] disabled:opacity-40 text-white rounded-xl font-black text-xs uppercase tracking-wide transition shadow"
              >
                {isSubmitting ? 'Signing In...' : 'Sign In to Studio'}
              </button>
            </form>

            <button
              onClick={() => {
                clearAuthError();
                setIsAuthModalOpen(false);
              }}
              className="mt-4 text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
