import { LeagueTemplateSource, PerformanceProfile, Scene, ScoreboardSource, ScoreboardState, Source, TransitionType, VideoMediaSource } from '@/types/broadcast';
import { BrandKit, ChatMessage, NewsTickerConfig, StageLayout, StreamlabsBanner } from '@/types/streamlabs';
import { GuestDisplayMode } from '@/services/guestRtc';
import {
  DEFAULT_STINGER_CUT_MS,
  DEFAULT_STINGER_DURATION_MS,
  DEFAULT_STINGER_URL,
  LEAGUE_PACKS,
  getSceneLeagueTemplate,
} from '@/services/leagueTemplates';

export class VideoCompositor {
  private canvas: HTMLCanvasElement;
  private previewCtx: CanvasRenderingContext2D;
  private activeCtx: CanvasRenderingContext2D;

  private get ctx(): CanvasRenderingContext2D {
    return this.activeCtx;
  }

  private videoElement: HTMLVideoElement | null = null;
  private screenShareElement: HTMLVideoElement | null = null;
  private lastVideoResumeAttempt: number = 0;
  private hostMicStream: MediaStream | null = null;
  private micVolumePercent: number = 100;
  private isMicMuted: boolean = false;
  private guestVideoElement: HTMLVideoElement | null = null;
  private guestMediaStream: MediaStream | null = null;
  private guestAudioSourceNode: MediaStreamAudioSourceNode | null = null;
  private guestGainNode: GainNode | null = null;
  public guestDisplayMode: GuestDisplayMode = 'off';
  public guestAudioMuted: boolean = false;
  public guestName: string = '';
  public guestRole: string = '';
  private animationFrameId: number | null = null;
  private targetFps: number = 30; // Default 30 FPS for universal smoothness across integrated GPUs, phones & tablets
  private width: number = 1920;   // Logical coordinate system (sources are always positioned in 1920x1080 space)
  private height: number = 1080;
  // Physical canvas backing store resolution (auto-scales to 1280x720 on Lite/Balanced or 1920x1080 on Pro)
  private renderWidth: number = 1280;
  private renderHeight: number = 720;
  public performanceProfile: PerformanceProfile = 'auto';
  public resolvedProfile: 'lite' | 'balanced' | 'pro' = 'balanced';
  private lowCpuMode: boolean = false;

  // Scene transition state
  private currentScene: Scene;
  private previousScene: Scene | null = null;
  private transitionAlpha: number = 1;
  private isTransitioning: boolean = false;
  private transitionStartTime: number = -1;
  private transitionDuration: number = DEFAULT_STINGER_DURATION_MS; // ms
  private transitionType: TransitionType = 'stinger';
  private stingerCutMs: number = DEFAULT_STINGER_CUT_MS;
  private stingerVideo: HTMLVideoElement | null = null;
  private stingerVideoUrl: string = DEFAULT_STINGER_URL;
  private stingerVideoSupported: boolean = false;
  private stingerFrameReady: boolean = false;
  private stingerLastTime: number = -1;
  private stingerAdvanced: boolean = false;
  public onTransitionStateChange?: (isTransitioning: boolean) => void;

  // Audio Context and destination stream
  private audioContext: AudioContext | null = null;
  private audioSourceNode: MediaStreamAudioSourceNode | null = null;
  private audioDestinationNode: MediaStreamAudioDestinationNode | null = null;
  private micGainNode: GainNode | null = null;
  private liveClonedMicTrack: MediaStreamTrack | null = null;
  private compositeStream: MediaStream | null = null;

  // Camera Digital/Optical Fallback Zoom & Image Filters (Fold 8 Ultra / Pro Camera Controls)
  public cameraZoom: number = 1;
  public cameraPanX: number = 0; // -1 to 1
  public cameraPanY: number = 0; // -1 to 1
  public cameraBrightness: number = 100; // 50 to 150 (%)
  public cameraContrast: number = 100;   // 50 to 150 (%)
  public cameraSaturation: number = 100; // 50 to 150 (%)
  public cameraMirror: boolean = false;
  private videoMediaCache: Map<string, HTMLVideoElement> = new Map();
  private instantReplayVideo: HTMLVideoElement | null = null;
  public isReplaying: boolean = false;
  public isBroadcastingOrRecording: boolean = false;

  // Streamlabs Features (clean defaults, no demo text)
  public layout: StageLayout = 'solo';
  public highlightedChat: ChatMessage | null = null;
  public tickerConfig: NewsTickerConfig = {
    enabled: false,
    text: '',
    speed: 120, // px per second
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    textColor: '#f8fafc',
    fontSize: 20,
  };
  public activeBanner: StreamlabsBanner | null = null;
  public brandKit: BrandKit = {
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

  // Scoreboard state reference
  private scoreboard: ScoreboardState;

  // Image cache
  private imageCache: Map<string, HTMLImageElement> = new Map();
  private lastStreamSlotImage: Map<string, HTMLImageElement> = new Map();
  private pendingStreamSlotSrc: Map<string, string> = new Map();

  // Metrics
  private frameCount: number = 0;
  private lastFpsUpdateTime: number = performance.now();
  public currentFps: number = 0;

  // Ticker offset tracking
  private tickerOffset: number = 0;
  private lastTickerTimestamp: number = performance.now();
  private lastRenderFrameTime: number = 0;

  private isAndroidDevice: boolean = false;
  private isIphone: boolean = false;
  private isIosDevice: boolean = false;
  private basePreviewWidth: number = 1280;
  private basePreviewHeight: number = 720;
  private lastDrawnVideoTime: number = -1;
  private lastIdleDrawMs: number = 0;

  constructor(
    canvas: HTMLCanvasElement,
    initialScene: Scene,
    initialScoreboard: ScoreboardState,
    profile: PerformanceProfile = 'auto'
  ) {
    this.canvas = canvas;
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const platform = typeof navigator !== 'undefined' ? navigator.platform || '' : '';
    const maxTouch = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
    this.isAndroidDevice = /Android|EZLiveAndroidApp/i.test(ua);
    this.isIphone = /iPhone|iPod/i.test(ua);
    this.isIosDevice =
      this.isIphone || /iPad/i.test(ua) || (platform === 'MacIntel' && maxTouch > 1);
    // desynchronized: true is Android-only; on iOS Safari WebKit it can increase GPU Process memory pressure
    const context = this.isAndroidDevice
      ? (canvas.getContext('2d', {
          alpha: false,
          desynchronized: true,
        } as CanvasRenderingContext2DSettings) as CanvasRenderingContext2D | null) ||
        canvas.getContext('2d', { alpha: false })
      : canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Failed to obtain 2D rendering context from canvas');
    }
    this.previewCtx = context;
    this.activeCtx = context;
    this.currentScene = initialScene;
    this.scoreboard = initialScoreboard;
    this.setPerformanceProfile(profile);
    if (typeof document !== 'undefined') {
      this.preloadStingerVideo(this.stingerVideoUrl);
    }
  }

  private preloadStingerVideo(url: string) {
    if (typeof document === 'undefined') return;
    this.stingerVideoUrl = url;
    this.stingerFrameReady = false;
    this.stingerAdvanced = false;
    this.stingerLastTime = -1;

    // Pre-warm Hoop Culture logo for zero-delay iOS/Safari Canvas 2D stinger fallback
    this.getOrLoadImage('/league-packs/hoopculture/logo.png');

    if (this.stingerVideo) {
      try {
        this.stingerVideo.pause();
        this.stingerVideo.removeAttribute('src');
        this.stingerVideo.load();
      } catch {}
      this.stingerVideo = null;
    }

    const vid = document.createElement('video');
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.crossOrigin = 'anonymous';
    vid.loop = false;

    const canVp9 = Boolean(
      vid.canPlayType('video/webm; codecs="vp9"') ||
      vid.canPlayType('video/webm; codecs="vp8"')
    );
    this.stingerVideoSupported = canVp9;

    if (!canVp9) {
      // Browser (e.g. iOS/iPad Safari without WebM VP9 alpha) uses native Canvas 2D Hoop Culture Stinger fallback
      this.stingerVideo = null;
      return;
    }

    vid.addEventListener('loadeddata', () => {
      this.stingerFrameReady = true;
    });
    vid.addEventListener('canplay', () => {
      this.stingerFrameReady = true;
    });
    vid.addEventListener('error', () => {
      this.stingerVideoSupported = false;
      this.stingerFrameReady = false;
    });
    vid.src = url;
    try {
      vid.load();
    } catch {}
    this.stingerVideo = vid;
  }

  public static detectOptimalProfile(): 'lite' | 'balanced' | 'pro' {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'balanced';
    const cores = navigator.hardwareConcurrency || 4;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const memory = (navigator as any).deviceMemory || 4;
    const ua = navigator.userAgent || '';
    const isMobileOrTablet = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);

    // Check WebGL renderer string for Intel integrated graphics, software renderers, or flagship Snapdragon/Apple GPUs
    let isIntegratedOrWeakGpu = false;
    let isFlagshipMobileGpu = false;
    try {
      const testCanvas = document.createElement('canvas');
      const gl = (testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
      if (gl) {
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (debugInfo) {
          const renderer = (gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
          if (
            renderer.includes('intel') ||
            renderer.includes('uhd') ||
            renderer.includes('hd graphics') ||
            renderer.includes('iris') ||
            renderer.includes('swiftshader') ||
            renderer.includes('llvmpipe') ||
            renderer.includes('microsoft basic') ||
            renderer.includes('mali-g5') ||
            renderer.includes('adreno (tm) 61')
          ) {
            isIntegratedOrWeakGpu = true;
          }
          if (
            renderer.includes('adreno (tm) 7') ||
            renderer.includes('adreno (tm) 8') ||
            renderer.includes('adreno 7') ||
            renderer.includes('adreno 8') ||
            renderer.includes('immortalis') ||
            renderer.includes('apple m') ||
            renderer.includes('apple a1')
          ) {
            isFlagshipMobileGpu = true;
          }
        }
      }
    } catch {}

    // Flagship foldables & phones (Samsung Galaxy Z Fold / S Ultra, iPad Pro) get full Pro 1080p60 capability
    if (isFlagshipMobileGpu || /SM-F9|Fold|Ultra|iPad/i.test(ua) || (cores >= 8 && memory >= 8 && !isIntegratedOrWeakGpu)) {
      return 'pro';
    }
    if (cores <= 4 || memory <= 4 || isIntegratedOrWeakGpu) {
      return 'lite';
    }
    if (isMobileOrTablet || cores <= 8) {
      return 'balanced';
    }
    return 'pro';
  }

  public setPerformanceProfile(profile: PerformanceProfile) {
    this.performanceProfile = profile;
    const resolved = profile === 'auto' ? VideoCompositor.detectOptimalProfile() : profile;
    this.resolvedProfile = resolved;

    if (this.isAndroidDevice) {
      // Android / Galaxy Z Fold fast-path: disable Skia 2D shadowBlur stalls, keep full 60 FPS fluidity & light 720p preview
      // (Recording & streaming automatically scale up to 1080p / 4K UHD when started)
      this.basePreviewWidth = 1280;
      this.basePreviewHeight = 720;
      this.renderWidth = 1280;
      this.renderHeight = 720;
      this.targetFps = 60;
      this.lowCpuMode = true;
    } else if (this.isIphone) {
      // iPhone Safari WebKit memory guard: 720p @ 30 FPS with shadowBlur disabled avoids Jetsam OOM kills
      this.basePreviewWidth = 1280;
      this.basePreviewHeight = 720;
      this.renderWidth = 1280;
      this.renderHeight = 720;
      this.targetFps = 30;
      this.lowCpuMode = true;
    } else if (resolved === 'lite') {
      // Lite / Eco Mode: 720p @ 30 FPS, no expensive canvas shadow blurs, single-pass render
      this.basePreviewWidth = 1280;
      this.basePreviewHeight = 720;
      this.renderWidth = 1280;
      this.renderHeight = 720;
      this.targetFps = 30;
      this.lowCpuMode = true;
    } else if (resolved === 'balanced') {
      // Balanced Mode (Phones, Tablets & Mid-Range Laptops): 720p @ 30 FPS with crisp shadows
      this.basePreviewWidth = 1280;
      this.basePreviewHeight = 720;
      this.renderWidth = 1280;
      this.renderHeight = 720;
      this.targetFps = 30;
      this.lowCpuMode = false;
    } else {
      // Pro GPU Mode (iPad Apple Silicon & Desktop GPUs): 1080p @ 60 FPS
      this.basePreviewWidth = 1920;
      this.basePreviewHeight = 1080;
      this.renderWidth = 1920;
      this.renderHeight = 1080;
      this.targetFps = 60;
      this.lowCpuMode = false;
    }

    if (this.canvas) {
      this.canvas.width = this.renderWidth;
      this.canvas.height = this.renderHeight;
    }
    if (this.previewCtx) {
      this.previewCtx.imageSmoothingEnabled = true;
      this.previewCtx.imageSmoothingQuality = this.lowCpuMode ? 'low' : 'medium';
    }
    this.resetCompositeStream();
  }

  public syncCameraFps(fps: number) {
    const clamped = Math.max(24, Math.min(60, Math.round(fps || 30)));
    if (this.targetFps !== clamped) {
      this.targetFps = clamped;
    }
  }

  public setVideoSource(video: HTMLVideoElement | null) {
    this.videoElement = video;
  }

  public setScreenShareSource(video: HTMLVideoElement | null) {
    this.screenShareElement = video;
  }

  public setMicSource(stream: MediaStream | null) {
    this.hostMicStream = stream;
    this.reconnectHostMicNode();
  }

  public resumeAudio() {
    if (typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!this.audioContext || this.audioContext.state === 'closed') {
        this.audioContext = new AudioCtx();
      }
      if (this.audioContext.state === 'suspended') {
        this.audioContext.resume().catch(() => {});
      }
    } catch {}
  }

  private reconnectHostMicNode() {
    if (this.audioSourceNode) {
      try {
        this.audioSourceNode.disconnect();
      } catch {}
      this.audioSourceNode = null;
    }
    if (!this.audioContext || !this.audioDestinationNode) return;
    if (!this.micGainNode) {
      this.micGainNode = this.audioContext.createGain();
      this.micGainNode.connect(this.audioDestinationNode);
    }
    const targetGain = this.isMicMuted
      ? 0
      : Math.max(0, Math.min(2, this.micVolumePercent / 100));
    try {
      this.micGainNode.gain.setTargetAtTime(targetGain, this.audioContext.currentTime, 0.02);
    } catch {
      this.micGainNode.gain.value = targetGain;
    }
    const hasLiveAudio = Boolean(
      this.hostMicStream &&
        this.hostMicStream.getAudioTracks().some((t) => t.readyState === 'live')
    );
    if (hasLiveAudio && this.hostMicStream) {
      try {
        const micSrc = this.audioContext.createMediaStreamSource(this.hostMicStream);
        micSrc.connect(this.micGainNode);
        this.audioSourceNode = micSrc;
      } catch (err) {
        console.warn('Host mic Web Audio mix connect failed:', err);
      }
    }
  }

  public setGuestSource(video: HTMLVideoElement | null, stream: MediaStream | null = null) {
    this.guestVideoElement = video;
    this.guestMediaStream = stream;
    this.reconnectGuestAudioNode();
    this.updateGuestAudioGain();
  }

  private reconnectGuestAudioNode() {
    if (this.guestAudioSourceNode) {
      try {
        this.guestAudioSourceNode.disconnect();
      } catch {}
      this.guestAudioSourceNode = null;
    }
    if (!this.audioContext || !this.audioDestinationNode) return;
    if (!this.guestGainNode) {
      this.guestGainNode = this.audioContext.createGain();
      this.guestGainNode.connect(this.audioDestinationNode);
    }
    if (this.guestMediaStream && this.guestMediaStream.getAudioTracks().length > 0) {
      try {
        const src = this.audioContext.createMediaStreamSource(this.guestMediaStream);
        src.connect(this.guestGainNode);
        this.guestAudioSourceNode = src;
      } catch (err) {
        console.warn('Guest Web Audio mix connect failed:', err);
      }
    }
  }

  public updateGuestAudioGain() {
    if (!this.guestGainNode || !this.audioContext) return;
    const shouldHear = !this.guestAudioMuted && this.guestDisplayMode !== 'off';
    const target = shouldHear ? 1 : 0;
    try {
      this.guestGainNode.gain.setTargetAtTime(target, this.audioContext.currentTime, 0.03);
    } catch {
      this.guestGainNode.gain.value = target;
    }
  }

  public updateScoreboard(scoreboard: ScoreboardState) {
    this.scoreboard = scoreboard;
  }

  public setTargetFps(fps: number) {
    const maxAllowedFps = this.resolvedProfile === 'lite' ? 30 : 60;
    const newFps = Math.min(maxAllowedFps, fps > 0 ? fps : 30);
    if (this.targetFps !== newFps) {
      this.targetFps = newFps;
      this.resetCompositeStream();
    }
  }

  public resetCompositeStream() {
    if (this.compositeStream) {
      try {
        this.compositeStream.getTracks().forEach((t) => t.stop());
      } catch {}
      this.compositeStream = null;
    }
  }

  public setScene(
    scene: Scene,
    durationMs: number = DEFAULT_STINGER_DURATION_MS,
    type: TransitionType = 'stinger'
  ) {
    if (this.currentScene.id === scene.id) {
      this.currentScene = scene;
      return;
    }
    if (type === 'cut' || (type !== 'stinger' && durationMs <= 0)) {
      this.transitionType = type;
      this.currentScene = scene;
      this.previousScene = null;
      this.isTransitioning = false;
      this.transitionAlpha = 1;
      if (this.stingerVideo && !this.stingerVideo.paused) {
        try {
          this.stingerVideo.pause();
        } catch {}
      }
      this.onTransitionStateChange?.(false);
      return;
    }

    this.previousScene = this.currentScene;
    this.currentScene = scene;
    this.transitionType = type;

    if (type === 'stinger') {
      const videoDurMs =
        this.stingerVideo &&
        Number.isFinite(this.stingerVideo.duration) &&
        this.stingerVideo.duration > 0.5
          ? Math.round(this.stingerVideo.duration * 1000)
          : DEFAULT_STINGER_DURATION_MS;
      this.transitionDuration = videoDurMs;
      this.stingerCutMs = Math.round(videoDurMs / 2);
      this.stingerAdvanced = false;
      this.stingerLastTime = -1;

      if (this.stingerVideo && this.stingerVideoSupported) {
        try {
          this.stingerVideo.pause();
          this.stingerVideo.currentTime = 0;
          const playPromise = this.stingerVideo.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              this.stingerVideoSupported = false;
            });
          }
        } catch {
          this.stingerVideoSupported = false;
        }
      }
    } else {
      this.transitionDuration = Math.max(100, durationMs);
      if (this.stingerVideo && !this.stingerVideo.paused) {
        try {
          this.stingerVideo.pause();
        } catch {}
      }
    }

    // Use -1 sentinel so first rAF tick initializes transitionStartTime from the exact same clock domain
    this.transitionStartTime = -1;
    this.isTransitioning = true;
    this.transitionAlpha = 0;
    this.onTransitionStateChange?.(true);
  }

  public setMicGain(volumePercent: number, muted: boolean) {
    this.micVolumePercent = Number.isFinite(volumePercent) ? volumePercent : 100;
    this.isMicMuted = muted;
    if (this.liveClonedMicTrack && this.liveClonedMicTrack.readyState === 'live') {
      this.liveClonedMicTrack.enabled = !muted && this.micVolumePercent > 0;
    }
    if (this.micGainNode && this.audioContext) {
      const target = muted ? 0 : Math.max(0, Math.min(2, this.micVolumePercent / 100));
      try {
        this.micGainNode.gain.setTargetAtTime(target, this.audioContext.currentTime, 0.02);
      } catch {
        this.micGainNode.gain.value = target;
      }
    }
  }

  public playInstantReplay(blobUrl: string) {
    if (typeof document === 'undefined') return;
    if (this.instantReplayVideo) {
      this.instantReplayVideo.pause();
      this.instantReplayVideo.src = '';
    }
    const vid = document.createElement('video');
    vid.src = blobUrl;
    vid.muted = true;
    vid.playsInline = true;
    vid.playbackRate = 0.85;
    vid.onended = () => {
      this.isReplaying = false;
      this.instantReplayVideo = null;
      URL.revokeObjectURL(blobUrl);
    };
    vid.play().then(() => {
      this.instantReplayVideo = vid;
      this.isReplaying = true;
    }).catch(() => {
      this.isReplaying = false;
    });
  }

  public stopInstantReplay() {
    if (this.instantReplayVideo) {
      this.instantReplayVideo.pause();
      this.instantReplayVideo = null;
    }
    this.isReplaying = false;
  }

  public updateCurrentScene(scene: Scene) {
    this.currentScene = scene;
  }

  public start() {
    if (this.animationFrameId !== null) return;
    const renderLoop = (timestamp: number) => {
      this.render(timestamp);
      this.animationFrameId = requestAnimationFrame(renderLoop);
    };
    this.animationFrameId = requestAnimationFrame(renderLoop);
  }

  public stop() {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    if (this.guestAudioSourceNode) {
      try {
        this.guestAudioSourceNode.disconnect();
      } catch {}
      this.guestAudioSourceNode = null;
    }
    if (this.guestGainNode) {
      try {
        this.guestGainNode.disconnect();
      } catch {}
      this.guestGainNode = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
    if (this.stingerVideo) {
      try {
        this.stingerVideo.pause();
        this.stingerVideo.removeAttribute('src');
        this.stingerVideo.load();
      } catch {}
      this.stingerVideo = null;
    }
  }

  private ensureLiveAudioDestination(): MediaStreamTrack | null {
    try {
      this.resumeAudio();
      const ctx = this.audioContext;
      if (!ctx) return null;

      const existingTrack = this.audioDestinationNode?.stream.getAudioTracks()[0];
      if (!this.audioDestinationNode || !existingTrack || existingTrack.readyState !== 'live') {
        if (this.micGainNode) {
          try {
            this.micGainNode.disconnect();
          } catch {}
          this.micGainNode = null;
        }
        if (this.guestGainNode) {
          try {
            this.guestGainNode.disconnect();
          } catch {}
          this.guestGainNode = null;
        }
        this.audioDestinationNode = ctx.createMediaStreamDestination();
        // Silent keepalive oscillator ensures continuous 48kHz audio clock for RTMP/MP4 even when mics are muted
        const osc = ctx.createOscillator();
        const silentGain = ctx.createGain();
        silentGain.gain.value = 0;
        osc.connect(silentGain);
        silentGain.connect(this.audioDestinationNode);
        osc.start();
      }

      this.reconnectHostMicNode();
      this.reconnectGuestAudioNode();
      this.updateGuestAudioGain();

      return (
        this.audioDestinationNode.stream.getAudioTracks().find((t) => t.readyState === 'live') ||
        null
      );
    } catch (err) {
      console.warn('AudioContext mixer fallback:', err);
      return null;
    }
  }

  public getCompositeStream(micStream?: MediaStream | null): MediaStream {
    if (micStream !== undefined) {
      this.hostMicStream = micStream;
    }

    // If previous compositeStream tracks are still active and have audio, reuse and keep nodes synced
    if (this.compositeStream) {
      const vTrack = this.compositeStream.getVideoTracks()[0];
      const aTrack = this.compositeStream.getAudioTracks()[0];
      if (vTrack && vTrack.readyState === 'live' && aTrack && aTrack.readyState === 'live') {
        this.ensureLiveAudioDestination();
        return this.compositeStream;
      }
    }

    const canvasWithCapture = this.canvas as HTMLCanvasElement & {
      captureStream?(fps?: number): MediaStream;
      mozCaptureStream?(fps?: number): MediaStream;
    };

    const streamFps = this.targetFps || 30;
    const canvasStream = canvasWithCapture.captureStream
      ? canvasWithCapture.captureStream(streamFps)
      : canvasWithCapture.mozCaptureStream
        ? canvasWithCapture.mozCaptureStream(streamFps)
        : new MediaStream();

    const videoTrack = canvasStream.getVideoTracks()[0];
    const tracks: MediaStreamTrack[] = videoTrack ? [videoTrack] : [];

    // Clone the master destination track so resetCompositeStream() can never permanently end audioDestinationNode
    const mixedTrack = this.ensureLiveAudioDestination();
    if (mixedTrack) {
      tracks.push(mixedTrack.clone());
    } else if (micStream) {
      const liveMic = micStream.getAudioTracks().find((t) => t.readyState === 'live');
      if (liveMic) tracks.push(liveMic.clone());
    }

    this.compositeStream = new MediaStream(tracks);
    return this.compositeStream;
  }

  /**
   * Builds a dedicated live streaming MediaStream isolated from preview/replay resets.
   * Uses the original live hardware mic track directly (no .clone()) when no WebRTC guest audio
   * is active, avoiding an iOS Safari WebKit bug where cloned mic tracks emit zero audio samples
   * inside MediaRecorder.
   */
  public createLiveStream(micStream?: MediaStream | null): {
    stream: MediaStream;
    hasAudio: boolean;
    audioDebug: string;
    cleanup: () => void;
  } {
    if (micStream !== undefined) {
      this.hostMicStream = micStream;
    }

    const prevLowCpu = this.lowCpuMode;
    const prevSmooth = this.previewCtx.imageSmoothingQuality;
    const prevW = this.renderWidth;
    const prevH = this.renderHeight;
    const prevFps = this.targetFps;

    // Prevent iOS WebKit GPU Process pixel-buffer backlog & CoreGraphics shadowBlur VRAM spikes while live
    if (this.isIosDevice) {
      this.lowCpuMode = true;
      this.previewCtx.imageSmoothingQuality = 'low';
    }
    if (this.isIphone) {
      this.targetFps = 30;
      if (this.renderWidth > 1280 || this.renderHeight > 720) {
        this.renderWidth = 1280;
        this.renderHeight = 720;
        if (this.canvas) {
          this.canvas.width = 1280;
          this.canvas.height = 720;
        }
      }
    }

    const canvasWithCapture = this.canvas as HTMLCanvasElement & {
      captureStream?(fps?: number): MediaStream;
      mozCaptureStream?(fps?: number): MediaStream;
    };

    const streamFps = this.isIphone ? 30 : this.targetFps || 60;
    const canvasStream = canvasWithCapture.captureStream
      ? canvasWithCapture.captureStream(streamFps)
      : canvasWithCapture.mozCaptureStream
        ? canvasWithCapture.mozCaptureStream(streamFps)
        : new MediaStream();

    const videoTrack = canvasStream.getVideoTracks()[0];
    const tracks: MediaStreamTrack[] = videoTrack ? [videoTrack] : [];

    const activeMicStream = this.hostMicStream || micStream;
    const liveMicTrack =
      activeMicStream?.getAudioTracks().find((t) => t.readyState === 'live') || null;
    const hasLiveGuestAudio = Boolean(
      this.guestMediaStream?.getAudioTracks().some((t) => t.readyState === 'live')
    );

    let liveAudioTrack: MediaStreamTrack | null = null;
    let ownsAudioTrack = false;
    let audioDebug = 'none';

    if (!hasLiveGuestAudio && liveMicTrack) {
      liveMicTrack.enabled = !this.isMicMuted && (this.micVolumePercent ?? 100) > 0;
      liveAudioTrack = liveMicTrack;
      ownsAudioTrack = false;
      audioDebug = `direct:${liveMicTrack.readyState}:en=${liveMicTrack.enabled}:muted=${this.isMicMuted}`;
    } else {
      const mixedTrack = this.ensureLiveAudioDestination();
      if (mixedTrack) {
        liveAudioTrack = mixedTrack.clone();
        ownsAudioTrack = true;
        audioDebug = `webaudio:${liveAudioTrack.readyState}:guest=${hasLiveGuestAudio}`;
      } else if (liveMicTrack) {
        liveMicTrack.enabled = !this.isMicMuted && (this.micVolumePercent ?? 100) > 0;
        liveAudioTrack = liveMicTrack;
        ownsAudioTrack = false;
        audioDebug = `direct-fallback:${liveMicTrack.readyState}:en=${liveMicTrack.enabled}`;
      }
    }

    if (liveAudioTrack) {
      tracks.push(liveAudioTrack);
    }

    const hasAudio = tracks.some((t) => t.kind === 'audio' && t.readyState === 'live');
    return {
      stream: new MediaStream(tracks),
      hasAudio,
      audioDebug,
      cleanup: () => {
        try {
          videoTrack?.stop();
        } catch {}
        if (ownsAudioTrack && liveAudioTrack) {
          try {
            liveAudioTrack.stop();
          } catch {}
          if (this.liveClonedMicTrack === liveAudioTrack) {
            this.liveClonedMicTrack = null;
          }
        }
        this.lowCpuMode = prevLowCpu;
        this.previewCtx.imageSmoothingQuality = prevSmooth;
        this.targetFps = prevFps;
        if (this.renderWidth !== prevW || this.renderHeight !== prevH) {
          this.renderWidth = prevW;
          this.renderHeight = prevH;
          if (this.canvas) {
            this.canvas.width = prevW;
            this.canvas.height = prevH;
          }
        }
      },
    };
  }

  /**
   * Builds a dedicated, fresh recording stream at t=0 so audio and video timestamps stay tightly locked.
   * Uses a zero-latency cloned mic track when no WebRTC guest or lip-sync delay is active.
   */
  public createRecordingStream(
    micStream?: MediaStream | null,
    audioDelayMs: number = 0,
    targetRes?: { width: number; height: number }
  ): { stream: MediaStream; cleanup: () => void } {
    const prevW = this.renderWidth;
    const prevH = this.renderHeight;
    const prevLowCpu = this.lowCpuMode;
    const prevSmooth = this.previewCtx.imageSmoothingQuality;
    let resizedForRecord = false;
    const is4kRecord = Boolean(targetRes && targetRes.width >= 3000);
    const is2kRecord = Boolean(targetRes && targetRes.width >= 2400 && targetRes.width < 3000);
    const recFps = this.targetFps || 60;

    if (targetRes && targetRes.width >= 1280 && targetRes.height >= 720) {
      const nextW = Math.min(3840, Math.round(targetRes.width));
      const nextH = Math.min(2160, Math.round(targetRes.height));
      if (this.renderWidth !== nextW || this.renderHeight !== nextH) {
        this.renderWidth = nextW;
        this.renderHeight = nextH;
        if (this.canvas) {
          this.canvas.width = nextW;
          this.canvas.height = nextH;
        }
        resizedForRecord = true;
      }
    }

    // 4K/2K recording fast-path: disable heavy Skia shadowBlur on large framebuffers while preserving full camera FPS
    if (is4kRecord || is2kRecord) {
      this.lowCpuMode = true;
      this.previewCtx.imageSmoothingQuality = 'low';
    }

    const restoreCanvasSize = () => {
      if (resizedForRecord) {
        this.renderWidth = prevW;
        this.renderHeight = prevH;
        if (this.canvas) {
          this.canvas.width = prevW;
          this.canvas.height = prevH;
        }
      }
      this.lowCpuMode = prevLowCpu;
      this.previewCtx.imageSmoothingQuality = prevSmooth;
    };

    const canvasWithCapture = this.canvas as HTMLCanvasElement & {
      captureStream?(fps?: number): MediaStream;
      mozCaptureStream?(fps?: number): MediaStream;
    };

    const streamFps = recFps;
    const canvasStream = canvasWithCapture.captureStream
      ? canvasWithCapture.captureStream(streamFps)
      : canvasWithCapture.mozCaptureStream
        ? canvasWithCapture.mozCaptureStream(streamFps)
        : new MediaStream();

    const videoTrack = canvasStream.getVideoTracks()[0];
    const tracks: MediaStreamTrack[] = videoTrack ? [videoTrack] : [];
    const delaySec = Math.max(0, Math.min(0.8, (audioDelayMs || 0) / 1000));

    const liveMicTrack =
      micStream?.getAudioTracks().find((t) => t.readyState === 'live') || null;
    const hasLiveGuestAudio = Boolean(
      this.guestMediaStream?.getAudioTracks().some((t) => t.readyState === 'live')
    );

    // Fast zero-latency direct path: no Web Audio re-buffering when solo host mic at 100% and 0ms delay
    if (
      !hasLiveGuestAudio &&
      delaySec === 0 &&
      !this.isMicMuted &&
      Math.abs((this.micVolumePercent ?? 100) - 100) < 1 &&
      liveMicTrack
    ) {
      const clonedMic = liveMicTrack.clone();
      tracks.push(clonedMic);
      return {
        stream: new MediaStream(tracks),
        cleanup: () => {
          try {
            videoTrack?.stop();
          } catch {}
          try {
            clonedMic.stop();
          } catch {}
          restoreCanvasSize();
        },
      };
    }

    // Dedicated fresh AudioContext for this recording (avoids drifted clock from long-running preview ctx)
    let recCtx: AudioContext | null = null;
    let osc: OscillatorNode | null = null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      recCtx = new AudioCtx({ latencyHint: 'interactive' });
      recCtx.resume().catch(() => {});

      const dest = recCtx.createMediaStreamDestination();
      const delayNode = recCtx.createDelay(1.0);
      delayNode.delayTime.value = delaySec;
      delayNode.connect(dest);

      // Silent keepalive clock ensures MP4/WebM muxer always receives continuous audio frames
      osc = recCtx.createOscillator();
      const silentGain = recCtx.createGain();
      silentGain.gain.value = 0;
      osc.connect(silentGain);
      silentGain.connect(dest);
      osc.start();

      if (liveMicTrack && micStream) {
        const micSrc = recCtx.createMediaStreamSource(new MediaStream([liveMicTrack]));
        const micGain = recCtx.createGain();
        micGain.gain.value = this.isMicMuted
          ? 0
          : Math.max(0, Math.min(2, (this.micVolumePercent ?? 100) / 100));
        micSrc.connect(micGain);
        micGain.connect(delayNode);
      }

      if (hasLiveGuestAudio && this.guestMediaStream) {
        const guestAudioTracks = this.guestMediaStream
          .getAudioTracks()
          .filter((t) => t.readyState === 'live');
        if (guestAudioTracks.length > 0) {
          const guestSrc = recCtx.createMediaStreamSource(new MediaStream([guestAudioTracks[0]]));
          const guestGain = recCtx.createGain();
          guestGain.gain.value =
            !this.guestAudioMuted && this.guestDisplayMode !== 'off' ? 1 : 0;
          guestSrc.connect(guestGain);
          guestGain.connect(delayNode);
        }
      }

      const mixedTrack = dest.stream.getAudioTracks()[0];
      if (mixedTrack) {
        tracks.push(mixedTrack);
      }
    } catch (err) {
      console.warn('Recording AudioContext mixer fallback:', err);
      if (liveMicTrack) {
        tracks.push(liveMicTrack.clone());
      }
    }

    return {
      stream: new MediaStream(tracks),
      cleanup: () => {
        try {
          videoTrack?.stop();
        } catch {}
        try {
          osc?.stop();
        } catch {}
        if (recCtx && recCtx.state !== 'closed') {
          recCtx.close().catch(() => {});
        }
        restoreCanvasSize();
      },
    };
  }

  private render(timestamp: number) {
    // Throttle frame loop to targetFps (e.g. 60 FPS on Fold/iPad, 30 FPS on Lite/Balanced)
    const targetIntervalMs = 1000 / (this.targetFps || 60);
    if (timestamp - this.lastRenderFrameTime < targetIntervalMs - 2) {
      return;
    }
    this.lastRenderFrameTime = timestamp;

    this.frameCount++;
    if (timestamp - this.lastFpsUpdateTime >= 1000) {
      this.currentFps = Math.round((this.frameCount * 1000) / (timestamp - this.lastFpsUpdateTime));
      this.frameCount = 0;
      this.lastFpsUpdateTime = timestamp;
    }

    if (this.isTransitioning) {
      if (this.transitionStartTime < 0) {
        this.transitionStartTime = timestamp;
      }
      const elapsed = Math.max(0, timestamp - this.transitionStartTime);
      const rawProgress = Math.min(1, elapsed / Math.max(1, this.transitionDuration));
      // Smooth ease-in-out for fade/slide/zoom; linear timeline for stinger so cut point hits exact 1000ms
      this.transitionAlpha =
        this.transitionType === 'stinger'
          ? rawProgress
          : rawProgress < 0.5
            ? 2 * rawProgress * rawProgress
            : 1 - Math.pow(-2 * rawProgress + 2, 2) / 2;

      if (this.transitionType === 'stinger' && this.stingerVideo) {
        const ct = this.stingerVideo.currentTime;
        if (this.stingerLastTime >= 0 && ct > this.stingerLastTime + 0.001) {
          this.stingerAdvanced = true;
        }
        this.stingerLastTime = ct;
      }

      const stingerEnded =
        this.transitionType === 'stinger' &&
        Boolean(this.stingerVideo) &&
        this.stingerAdvanced &&
        Boolean(this.stingerVideo?.ended);

      if (rawProgress >= 1 || stingerEnded) {
        this.isTransitioning = false;
        this.previousScene = null;
        this.transitionAlpha = 1;
        if (this.stingerVideo && !this.stingerVideo.paused) {
          try {
            this.stingerVideo.pause();
          } catch {}
        }
        this.onTransitionStateChange?.(false);
      }
    }

    // Unified Single-Pass Render: scale 1920x1080 logical coordinates onto the active canvas backing resolution (1280x720 or 1920x1080)
    this.activeCtx = this.previewCtx;
    this.previewCtx.save();
    if (this.renderWidth !== this.width || this.renderHeight !== this.height) {
      this.previewCtx.scale(this.renderWidth / this.width, this.renderHeight / this.height);
    }
    this.renderStage(true, timestamp);
    this.previewCtx.restore();
  }

  public setStreamResolution(width: number, height: number) {
    // Respect Lite profile ceiling on integrated GPUs; allow up to 4K UHD (3840x2160) on balanced/pro
    const maxW = this.resolvedProfile === 'lite' ? 1280 : Math.min(3840, width);
    const maxH = this.resolvedProfile === 'lite' ? 720 : Math.min(2160, height);
    if (this.renderWidth !== maxW || this.renderHeight !== maxH) {
      this.renderWidth = maxW;
      this.renderHeight = maxH;
      if (this.canvas) {
        this.canvas.width = maxW;
        this.canvas.height = maxH;
      }
      this.resetCompositeStream();
    }
  }

  private renderStage(isStream: boolean, timestamp: number) {
    const { ctx, width, height } = this;

    // 1. Base Stage Background
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, width, height);

    // 2 & 3. Render Scene Layer(s) with Fixed Transition Effects
    if (this.isTransitioning && this.previousScene) {
      if (this.transitionType === 'stinger') {
        // OBS Stinger Cut: show previousScene before cutPointMs, currentScene at/after cutPointMs
        const cutProgress = this.stingerCutMs / Math.max(1, this.transitionDuration);
        const sceneToDraw = this.transitionAlpha < cutProgress ? this.previousScene : this.currentScene;
        this.renderSceneSources(sceneToDraw, isStream, timestamp);
      } else if (this.transitionType === 'slide') {
        ctx.save();
        ctx.translate(-width * this.transitionAlpha, 0);
        this.renderSceneSources(this.previousScene, isStream, timestamp);
        ctx.restore();

        ctx.save();
        ctx.translate(width * (1 - this.transitionAlpha), 0);
        this.renderSceneSources(this.currentScene, isStream, timestamp);
        ctx.restore();
      } else if (this.transitionType === 'zoom') {
        ctx.save();
        const prevScale = 1 + 0.08 * this.transitionAlpha;
        ctx.translate((width * (1 - prevScale)) / 2, (height * (1 - prevScale)) / 2);
        ctx.scale(prevScale, prevScale);
        ctx.globalAlpha = 1 - this.transitionAlpha;
        this.renderSceneSources(this.previousScene, isStream, timestamp);
        ctx.restore();

        ctx.save();
        const curScale = 0.88 + 0.12 * this.transitionAlpha;
        ctx.translate((width * (1 - curScale)) / 2, (height * (1 - curScale)) / 2);
        ctx.scale(curScale, curScale);
        ctx.globalAlpha = this.transitionAlpha;
        this.renderSceneSources(this.currentScene, isStream, timestamp);
        ctx.restore();
      } else {
        // Clean Cross-Dissolve ('fade'): keep previous scene at full alpha underneath so there is zero dark dip
        ctx.save();
        ctx.globalAlpha = 1;
        this.renderSceneSources(this.previousScene, isStream, timestamp);
        ctx.restore();

        ctx.save();
        ctx.globalAlpha = this.transitionAlpha;
        this.renderSceneSources(this.currentScene, isStream, timestamp);
        ctx.restore();
      }
    } else {
      this.renderSceneSources(this.currentScene, isStream, timestamp);
    }

    // 3.5 Instant Replay Slow-Mo Overlay (OBS Replay Buffer)
    if (this.isReplaying && this.instantReplayVideo && this.instantReplayVideo.readyState >= 2) {
      this.drawInstantReplayOverlay(timestamp);
    }

    // 4. Streamlabs Overlay Layer: Active Banners
    if (this.activeBanner && this.activeBanner.enabled) {
      this.drawStreamlabsBanner(this.activeBanner);
    }

    // 5. Streamlabs Overlay Layer: "Show on Stream" Highlighted Chat Comment
    if (this.highlightedChat) {
      this.drawHighlightedChatCard(this.highlightedChat);
    }

    // 6. Streamlabs Overlay Layer: Brand Kit Logo Watermark (skip when league template provides full broadcast branding)
    if (this.brandKit.logoEnabled !== false && this.brandKit.logoUrl && !getSceneLeagueTemplate(this.currentScene)) {
      this.drawBrandLogo();
    }

    // 7. Streamlabs Overlay Layer: Smooth Scrolling News Ticker
    if (this.tickerConfig.enabled) {
      this.drawScrollingTicker(timestamp);
    }

    // 8. Hoop Culture Logo Stinger Transition Overlay (ALWAYS drawn on top of everything)
    if (this.isTransitioning && this.transitionType === 'stinger') {
      this.drawStingerTransitionOverlay(this.transitionAlpha);
    }
  }

  private renderSceneSources(scene: Scene, isStream: boolean, timestamp: number) {
    const sorted = [...scene.sources].sort((a, b) => a.zIndex - b.zIndex);
    for (const source of sorted) {
      if (!source.visible) continue;
      this.renderSource(source, isStream, timestamp);
    }
  }

  private renderSource(source: Source, isStream: boolean, timestamp: number) {
    const { ctx } = this;
    ctx.save();
    // Multiply rather than overwrite so scene-level transition globalAlpha works on every source
    ctx.globalAlpha *= Math.max(0, Math.min(1, source.opacity ?? 1));

    switch (source.type) {
      case 'camera':
        this.drawCameraSource(source);
        break;
      case 'video_media':
        this.drawVideoMediaSource(source as VideoMediaSource);
        break;
      case 'scoreboard':
        this.drawScoreboardSource(source);
        break;
      case 'text':
        this.drawTextSource(source);
        break;
      case 'image':
        this.drawImageSource(source);
        break;
      case 'color_solid':
        this.drawColorSolidSource(source);
        break;
      case 'league_template':
        this.drawLeagueTemplateSource(source, timestamp);
        break;
      case 'browser_url':
        if (this.isBroadcastingOrRecording || this.isTransitioning) {
          this.drawBrowserSourcePlaceholder(source);
        }
        break;
    }

    ctx.restore();
  }

  // --- Camera Rendering with Multi-Layout Support (Solo, Split, PIP) ---
  private drawCameraSource(source: Source) {
    if (source.type !== 'camera') return;
    const { ctx } = this;

    // Keepalive guard: if OS audio events or WebRTC renegotiation pause a live source <video>, resume gently
    const nowMs = performance.now();
    if (nowMs - this.lastVideoResumeAttempt > 2000) {
      if (this.videoElement && this.videoElement.srcObject && this.videoElement.paused) {
        this.lastVideoResumeAttempt = nowMs;
        this.videoElement.play().catch(() => {});
      } else if (this.guestVideoElement && this.guestVideoElement.srcObject && this.guestVideoElement.paused) {
        this.lastVideoResumeAttempt = nowMs;
        this.guestVideoElement.play().catch(() => {});
      }
    }

    const hasCameraFeed =
      this.videoElement &&
      (this.videoElement.videoWidth > 0 || this.videoElement.readyState >= 2);

    const hasScreenShareFeed =
      this.screenShareElement &&
      (this.screenShareElement.videoWidth > 0 || this.screenShareElement.readyState >= 2);

    // If laptop/phone has no physical camera active, but Screen Share is active, draw the Screen Share feed!
    const primaryVideo = hasCameraFeed
      ? this.videoElement
      : hasScreenShareFeed
        ? this.screenShareElement
        : null;

    const hasGuestFeed =
      Boolean(this.guestVideoElement) &&
      ((this.guestVideoElement?.videoWidth || 0) > 0 || (this.guestVideoElement?.readyState || 0) >= 2);

    // Remote WebRTC Guest Display Modes (Intermission / Interview / Live Game)
    if (hasGuestFeed && this.guestVideoElement && this.guestDisplayMode !== 'off') {
      if (this.guestDisplayMode === 'full') {
        this.drawVideoAspectFit(
          this.guestVideoElement,
          source.x,
          source.y,
          source.width,
          source.height,
          'cover'
        );
        return;
      }

      if (this.guestDisplayMode === 'split') {
        const divider = 8;
        const halfW = Math.floor((source.width - divider) / 2);

        // Left: Host Camera
        if (primaryVideo) {
          this.drawVideoAspectFit(primaryVideo, source.x, source.y, halfW, source.height, 'cover');
        } else {
          ctx.fillStyle = '#0c0806';
          ctx.fillRect(source.x, source.y, halfW, source.height);
        }

        // Right: Remote WebRTC Guest
        const rightX = source.x + halfW + divider;
        this.drawVideoAspectFit(
          this.guestVideoElement,
          rightX,
          source.y,
          source.width - halfW - divider,
          source.height,
          'cover'
        );

        // Obsidian divider + Fire -> Gold broadcast line
        ctx.fillStyle = '#080605';
        ctx.fillRect(source.x + halfW, source.y, divider, source.height);
        const divGrad = ctx.createLinearGradient(0, source.y, 0, source.y + source.height);
        divGrad.addColorStop(0, '#e8430a');
        divGrad.addColorStop(0.5, '#fbbf24');
        divGrad.addColorStop(1, '#e8430a');
        ctx.fillStyle = divGrad;
        ctx.fillRect(source.x + halfW + 3, source.y, 2, source.height);

        // Compact speaker tags (placed below top-left bug when full-screen)
        const tagY = source.y + (source.height >= 900 ? 74 : 14);
        this.drawGuestNameTag('HOST', source.x + 22, tagY, '#1f2937');
        this.drawGuestNameTag(
          (this.guestName || 'REMOTE GUEST').toUpperCase(),
          rightX + 18,
          tagY,
          '#e8430a'
        );
        return;
      }

      if (this.guestDisplayMode === 'pip') {
        if (primaryVideo) {
          this.drawVideoAspectFit(primaryVideo, source.x, source.y, source.width, source.height, source.fit);
        } else {
          ctx.fillStyle = '#090d16';
          ctx.fillRect(source.x, source.y, source.width, source.height);
        }

        const pipW = Math.round(source.width * 0.25);
        const pipH = Math.round((pipW * 9) / 16);
        const pipX = source.x + source.width - pipW - 28;
        const bottomSafe = source.height >= 900 ? 156 : 24;
        const pipY = source.y + source.height - pipH - bottomSafe;

        ctx.save();
        if (!this.lowCpuMode) {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
          ctx.shadowBlur = 24;
          ctx.shadowOffsetY = 6;
        }
        ctx.fillStyle = '#080605';
        this.roundRect(ctx, pipX, pipY, pipW, pipH, 12);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;

        ctx.save();
        this.roundRect(ctx, pipX, pipY, pipW, pipH, 12);
        ctx.clip();
        this.drawVideoAspectFit(this.guestVideoElement, pipX, pipY, pipW, pipH, 'cover');
        ctx.restore();

        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        this.roundRect(ctx, pipX, pipY, pipW, pipH, 12);
        ctx.stroke();

        this.drawGuestNameTag(
          (this.guestName || 'GUEST').toUpperCase(),
          pipX + 10,
          pipY + pipH - 34,
          '#e8430a'
        );
        ctx.restore();
        return;
      }
    }

    if (!primaryVideo) {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(source.x, source.y, source.width, source.height);
      return;
    }

    // Layout Mode: SOLO
    if (this.layout === 'solo') {
      this.drawVideoAspectFit(primaryVideo, source.x, source.y, source.width, source.height, source.fit);
      return;
    }

    // Layout Mode: SPLIT (Two equal side-by-side feeds)
    if (this.layout === 'split') {
      const halfW = source.width / 2 - 12;
      // Feed 1 (Host Camera)
      this.drawVideoAspectFit(primaryVideo, source.x + 8, source.y + 40, halfW, source.height - 80, 'cover');

      // Feed 2 (Screen share or secondary guest feed)
      const feed2 = this.screenShareElement && this.screenShareElement.readyState >= 2 ? this.screenShareElement : primaryVideo;
      this.drawVideoAspectFit(feed2, source.x + halfW + 24, source.y + 40, halfW, source.height - 80, 'cover');
      return;
    }

    // Layout Mode: PIP (Picture-In-Picture in corner)
    if (this.layout === 'pip') {
      // Main background (e.g. court or screen)
      const bgVideo = this.screenShareElement && this.screenShareElement.readyState >= 2 ? this.screenShareElement : primaryVideo;
      this.drawVideoAspectFit(bgVideo, source.x, source.y, source.width, source.height, 'cover');

      // Corner Host Camera Box
      const pipW = 480;
      const pipH = 270;
      const pipX = source.x + source.width - pipW - 40;
      const pipY = source.y + source.height - pipH - 80;

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
      ctx.shadowBlur = 24;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      this.roundRect(ctx, pipX, pipY, pipW, pipH, 16);
      ctx.stroke();
      ctx.clip();
      this.drawVideoAspectFit(primaryVideo, pipX, pipY, pipW, pipH, 'cover');
      ctx.restore();
      return;
    }

    // Default Fallback
    this.drawVideoAspectFit(primaryVideo, source.x, source.y, source.width, source.height, source.fit);
  }

  private drawVideoAspectFit(
    video: HTMLVideoElement,
    x: number,
    y: number,
    w: number,
    h: number,
    fit: 'cover' | 'contain' | 'fill' = 'cover'
  ) {
    const { ctx } = this;
    const vWidth = video.videoWidth || 1920;
    const vHeight = video.videoHeight || 1080;

    let sx = 0,
      sy = 0,
      sWidth = vWidth,
      sHeight = vHeight;

    if (fit === 'cover') {
      const vAspect = vWidth / vHeight;
      const tAspect = w / h;
      if (vAspect > tAspect) {
        sWidth = vHeight * tAspect;
        sx = (vWidth - sWidth) / 2;
      } else {
        sHeight = vWidth / tAspect;
        sy = (vHeight - sHeight) / 2;
      }
    }

    // Apply digital/software zoom & pan (smoothly augments or replaces hardware optical zoom across all lenses)
    const zoom = Math.max(0.5, Math.min(10, this.cameraZoom || 1));
    if (zoom > 1.01 && video === this.videoElement) {
      const zoomedW = sWidth / zoom;
      const zoomedH = sHeight / zoom;
      const maxOffsetX = (sWidth - zoomedW) / 2;
      const maxOffsetY = (sHeight - zoomedH) / 2;
      sx += maxOffsetX + (this.cameraPanX || 0) * maxOffsetX;
      sy += maxOffsetY + (this.cameraPanY || 0) * maxOffsetY;
      sWidth = zoomedW;
      sHeight = zoomedH;
    }

    ctx.save();
    if (video === this.videoElement) {
      const hasColorAdjust =
        this.cameraBrightness !== 100 ||
        this.cameraContrast !== 100 ||
        this.cameraSaturation !== 100;
      if (hasColorAdjust) {
        ctx.filter = `brightness(${this.cameraBrightness}%) contrast(${this.cameraContrast}%) saturate(${this.cameraSaturation}%)`;
      }
      if (this.cameraMirror) {
        ctx.translate(x + w, y);
        ctx.scale(-1, 1);
        ctx.drawImage(video, sx, sy, sWidth, sHeight, 0, 0, w, h);
        ctx.restore();
        return;
      }
    }

    ctx.drawImage(video, sx, sy, sWidth, sHeight, x, y, w, h);
    ctx.restore();
  }

  private drawVideoMediaSource(source: VideoMediaSource) {
    if (!source.url || typeof document === 'undefined') return;
    let vid = this.videoMediaCache.get(source.url);
    if (!vid) {
      vid = document.createElement('video');
      vid.crossOrigin = 'anonymous';
      vid.src = source.url;
      vid.loop = source.loop ?? true;
      vid.muted = source.muted ?? true;
      vid.playsInline = true;
      vid.play().catch(() => {});
      this.videoMediaCache.set(source.url, vid);
    } else {
      vid.loop = source.loop ?? true;
      vid.muted = source.muted ?? true;
      if (vid.paused) vid.play().catch(() => {});
    }

    if (vid.readyState >= 2) {
      this.drawVideoAspectFit(vid, source.x, source.y, source.width, source.height, source.fit || 'cover');
    }
  }

  private drawInstantReplayOverlay(timestamp: number) {
    if (!this.instantReplayVideo) return;
    const { ctx, width, height } = this;
    ctx.save();
    this.drawVideoAspectFit(this.instantReplayVideo, 0, 0, width, height, 'cover');

    // Replay Broadcast Border & Pill
    ctx.strokeStyle = '#ff6b1a';
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, width - 12, height - 12);

    const pulse = Math.sin(timestamp / 180) > 0;
    ctx.fillStyle = 'rgba(12, 9, 7, 0.92)';
    this.roundRect(ctx, 60, 50, 380, 64, 14);
    ctx.fill();
    ctx.strokeStyle = '#ff6b1a';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (pulse) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(98, 82, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('INSTANT REPLAY • 0.85x', 124, 83);
    ctx.restore();
  }

  // --- Scoreboard HUD Source (With 5 Hoop Culture Themes) ---
  private drawScoreboardSource(source: Source) {
    if (source.type !== 'scoreboard') return;

    const sbSource = source as ScoreboardSource;
    switch (sbSource.theme) {
      case 'scripps':
        this.drawScrippsTheme(sbSource);
        break;
      case 'nbaoverlay2':
      case 'nba_neon':
        this.drawNbaOverlay2Theme(sbSource);
        break;
      case 'fullscreen_bar':
        this.drawFullscreenBarTheme(sbSource);
        break;
      case 'nba_classic':
        this.drawNbaClassicTheme(sbSource);
        break;
      case 'nbc':
      default:
        this.drawNbcTheme(sbSource);
        break;
    }
  }

  private isLightColor(hex?: string | null): boolean {
    if (!hex || hex[0] !== '#') return false;
    let clean = hex.slice(1);
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    if (clean.length < 6) return false;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (isNaN(r) || isNaN(g) || isNaN(b)) return false;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 175;
  }

  private formatOverlayPeriod(period: number | string): string {
    if (typeof period === 'string') return period.toUpperCase();
    if (period === 5) return 'OT';
    if (period === 6) return '2OT';
    if (period === 7) return '3OT';
    const labels = ['1ST', '2ND', '3RD', '4TH', 'OT', '2OT', '3OT'];
    return labels[(period || 1) - 1] || `Q${period}`;
  }

  private formatOverlayClock(sb: ScoreboardState): string {
    if (typeof sb.gameSeconds === 'number') {
      if (sb.gameSeconds < 60 && sb.gameSeconds > 0 && sb.isClockRunning) {
        return `${sb.gameSeconds}.0`;
      }
      const m = Math.floor(sb.gameSeconds / 60);
      const sec = Math.floor(sb.gameSeconds % 60);
      return `${m}:${sec.toString().padStart(2, '0')}`;
    }
    return sb.gameClock || '10:00';
  }

  private getOrLoadStreamSlotImage(slotKey: string, url: string): HTMLImageElement | null {
    const currentImg = this.lastStreamSlotImage.get(slotKey) || null;
    if (currentImg && currentImg.src === url && currentImg.complete && currentImg.naturalWidth > 0) {
      return currentImg;
    }

    if (this.pendingStreamSlotSrc.get(slotKey) !== url) {
      this.pendingStreamSlotSrc.set(slotKey, url);
      const staging = new Image();
      staging.crossOrigin = 'anonymous';
      staging.onload = () => {
        if (this.pendingStreamSlotSrc.get(slotKey) === url && staging.naturalWidth > 0) {
          this.lastStreamSlotImage.set(slotKey, staging);
        }
      };
      staging.src = url;
      if (staging.complete && staging.naturalWidth > 0) {
        this.lastStreamSlotImage.set(slotKey, staging);
        return staging;
      }
    }

    return currentImg && currentImg.complete && currentImg.naturalWidth > 0 ? currentImg : null;
  }

  private drawOpticalStreamImg(
    url: string | null | undefined,
    cx: number,
    cy: number,
    maxW: number,
    maxH: number,
    invert?: boolean,
    slotKey: string = 'default'
  ): boolean {
    if (!this.scoreboard.aiSyncEnabled || !this.scoreboard.aiSyncActive || !url) return false;
    const img = this.getOrLoadStreamSlotImage(slotKey, url);
    if (!img) return false;
    const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    let drawW = maxW;
    let drawH = drawW / aspect;
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * aspect;
    }
    this.ctx.save();
    this.ctx.globalCompositeOperation = invert ? 'screen' : 'multiply';
    this.ctx.filter = invert ? 'contrast(2.4) brightness(1.25)' : 'contrast(2.4) brightness(1.1)';
    this.ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    this.ctx.restore();
    return true;
  }

  // ?? THEME 0: Stadium Pill Broadcast Scorebug (/scripps) ???????????????????
  private drawScrippsTheme(source: ScoreboardSource) {
    const { ctx } = this;
    const sb = this.scoreboard;
    const scale = source.scale || 1;

    const pillH = Math.round(92 * scale);
    const radius = pillH / 2;

    const rawBc = (sb.rp1Value ?? sb.broadcast ?? '').trim();
    const rawVn = (sb.rp2Value ?? sb.venue ?? '').trim();
    const hasVenueCap =
      (rawBc.length > 0 && rawBc !== '—' && rawBc !== '-') ||
      (rawVn.length > 0 && rawVn !== '—' && rawVn !== '-');

    const venueW = hasVenueCap ? Math.round(284 * scale) : 0;
    const teamW = Math.round(330 * scale);
    const capsuleW = Math.round(336 * scale);
    const clockW = Math.round(284 * scale);
    const totalW = venueW + teamW + capsuleW + teamW + clockW;

    const pillX = source.x && source.x > 0 ? source.x : Math.round((this.width - totalW) / 2);
    const pillY = source.y && source.y > 0 && source.y < this.height - pillH ? source.y : Math.round(this.height - pillH - 38 * scale);

    const awayColor = sb.awayColor || '#c8102e';
    const homeColor = sb.homeColor || '#f5c842';

    const drawTeamLabel = (
      rawName: string,
      align: 'left' | 'right',
      xAnchor: number,
      maxW: number,
      uniformFontPx: number
    ) => {
      const clean = rawName.trim().toUpperCase();
      const canSplit = clean.includes(' ') && clean.length > 7;
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 5 * scale;
      ctx.shadowOffsetY = 2 * scale;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.round(uniformFontPx)}px 'Barlow Condensed', sans-serif`;

      if (canSplit) {
        const spaceIdx = clean.search(/\s+/);
        const line1 = clean.slice(0, spaceIdx).trim();
        const line2 = clean.slice(spaceIdx).trim();
        const lineGap = Math.round(uniformFontPx * 0.48);
        ctx.fillText(line1, xAnchor, pillY + pillH / 2 - lineGap, maxW);
        ctx.fillText(line2, xAnchor, pillY + pillH / 2 + lineGap, maxW);
      } else {
        ctx.fillText(clean, xAnchor, pillY + pillH / 2 + 2 * scale, maxW);
      }
      ctx.restore();
    };

    ctx.save();
    if (!this.lowCpuMode) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
      ctx.shadowBlur = 28 * scale;
      ctx.shadowOffsetY = 8 * scale;
    }

    // Outer metallic dark shell
    ctx.fillStyle = '#07080c';
    this.roundRect(ctx, pillX, pillY, totalW, pillH, radius);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    // Clip to outer pill
    ctx.save();
    this.roundRect(ctx, pillX, pillY, totalW, pillH, radius);
    ctx.clip();

    let curX = pillX;

    // 1. Left End Cap: BROADCAST & VENUE (Inline 2-row layout matching scripps.html)
    if (hasVenueCap) {
      const capGrad = ctx.createLinearGradient(0, pillY, 0, pillY + pillH);
      capGrad.addColorStop(0, '#101524');
      capGrad.addColorStop(1, '#060910');
      ctx.fillStyle = capGrad;
      ctx.fillRect(curX, pillY, venueW + 24 * scale, pillH);

      const textX = curX + 28 * scale;
      const rightLimit = curX + venueW - 14 * scale;

      if (rawBc && rawBc !== '—' && rawBc !== '-') {
        const row1Y = pillY + pillH * 0.34;
        ctx.fillStyle = '#ff3b30';
        ctx.beginPath();
        ctx.arc(textX + 4 * scale, row1Y, 4 * scale, 0, Math.PI * 2);
        ctx.fill();

        const bcTag = (sb.rp1Title || 'BROADCAST').toUpperCase();
        ctx.fillStyle = '#ffaa00';
        ctx.font = `800 ${Math.round(10 * scale)}px 'Barlow Condensed', sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const tagX = textX + 13 * scale;
        ctx.fillText(bcTag, tagX, row1Y);
        const bcValX = tagX + ctx.measureText(bcTag).width + 7 * scale;

        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.round(20 * scale)}px 'Barlow Condensed', sans-serif`;
        ctx.fillText(rawBc.toUpperCase(), bcValX, row1Y + 1 * scale, Math.max(40, rightLimit - bcValX));
      }

      if (rawVn && rawVn !== '—' && rawVn !== '-') {
        const row2Y = pillY + pillH * 0.68;
        const vnTag = (sb.rp2Title || 'VENUE').toUpperCase();
        ctx.fillStyle = '#ffaa00';
        ctx.font = `800 ${Math.round(10 * scale)}px 'Barlow Condensed', sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(vnTag, textX, row2Y);
        const vnValX = textX + ctx.measureText(vnTag).width + 7 * scale;

        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.round(20 * scale)}px 'Barlow Condensed', sans-serif`;
        ctx.fillText(rawVn.toUpperCase(), vnValX, row2Y + 1 * scale, Math.max(40, rightLimit - vnValX));
      }
      curX += venueW;
    }

    const awayLabel = (sb.awayAbbr && sb.awayAbbr !== 'AWAY' ? sb.awayAbbr : sb.awayName || sb.awayTeam || 'AWAY').toUpperCase();
    const homeLabel = (sb.homeAbbr && sb.homeAbbr !== 'HOME' ? sb.homeAbbr : sb.homeName || sb.homeTeam || 'HOME').toUpperCase();
    const maxLen = Math.max(awayLabel.length, homeLabel.length);
    let uniformFontPx = 28 * scale;
    if (maxLen <= 4) uniformFontPx = 36 * scale;
    else if (maxLen <= 7) uniformFontPx = 28 * scale;
    else if (maxLen <= 9) uniformFontPx = 24 * scale;
    else if (maxLen <= 11) uniformFontPx = 20 * scale;
    else uniformFontPx = 17.5 * scale;

    // 2. Left Team Pill (AWAY)
    ctx.save();
    this.roundRect(ctx, curX, pillY, teamW + capsuleW / 2, pillH, [radius, 0, 0, radius]);
    ctx.clip();
    const awayGrad = ctx.createLinearGradient(0, pillY, 0, pillY + pillH);
    awayGrad.addColorStop(0, awayColor);
    awayGrad.addColorStop(1, this.darkenColor(awayColor, 0.72));
    ctx.fillStyle = awayGrad;
    ctx.fillRect(curX, pillY, teamW + capsuleW / 2, pillH);
    ctx.restore();

    const awayLogoImg = this.getOrLoadImage(sb.awayLogo || '/overlays/away-thumb.png');
    const logoSize = Math.round(66 * scale);
    const awayLogoCx = curX + 46 * scale;
    const logoCy = pillY + pillH / 2;
    if (awayLogoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(awayLogoCx, logoCy, logoSize / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(awayLogoImg, awayLogoCx - logoSize / 2, logoCy - logoSize / 2, logoSize, logoSize);
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.arc(awayLogoCx, logoCy, logoSize / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(18 * scale)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(awayLabel.slice(0, 3), awayLogoCx, logoCy);
    }

    drawTeamLabel(awayLabel, 'left', curX + 90 * scale, teamW - 118 * scale, uniformFontPx);

    if (sb.possession === 'away') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(curX + teamW - 10 * scale, logoCy);
      ctx.lineTo(curX + teamW - 22 * scale, logoCy - 8 * scale);
      ctx.lineTo(curX + teamW - 22 * scale, logoCy + 8 * scale);
      ctx.closePath();
      ctx.fill();
    }
    curX += teamW;

    // 3. Center Score Capsule + Home Color right backdrop
    ctx.save();
    this.roundRect(ctx, curX + capsuleW / 2, pillY, capsuleW / 2 + teamW, pillH, [0, radius, radius, 0]);
    ctx.clip();
    const homeGrad = ctx.createLinearGradient(0, pillY, 0, pillY + pillH);
    homeGrad.addColorStop(0, homeColor);
    homeGrad.addColorStop(1, this.darkenColor(homeColor, 0.72));
    ctx.fillStyle = homeGrad;
    ctx.fillRect(curX + capsuleW / 2, pillY, capsuleW / 2 + teamW, pillH);
    ctx.restore();

    // Dark recessed center score capsule
    const capPadY = Math.round(10 * scale);
    const capH = pillH - capPadY * 2;
    const capGrad = ctx.createRadialGradient(
      curX + capsuleW / 2,
      logoCy,
      10 * scale,
      curX + capsuleW / 2,
      logoCy,
      capsuleW * 0.65
    );
    capGrad.addColorStop(0, '#1b202c');
    capGrad.addColorStop(0.65, '#0d0f17');
    capGrad.addColorStop(1, '#050608');
    ctx.fillStyle = capGrad;
    this.roundRect(ctx, curX, pillY + capPadY, capsuleW, capH, capH / 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.5 * scale;
    ctx.stroke();

    // Away Score inside capsule (optical crop or numeric)
    const awayScoreCx = curX + Math.round(62 * scale);
    if (!this.drawOpticalStreamImg(sb.awayScoreStream, awayScoreCx, logoCy, 84 * scale, capH - 12 * scale, sb.invertStates?.away, 'away')) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(56 * scale)}px 'Teko', 'Barlow Condensed', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${sb.awayScore}`, awayScoreCx, logoCy + 4 * scale);
    }

    // Home Score inside capsule (optical crop or numeric)
    const homeScoreCx = curX + capsuleW - Math.round(62 * scale);
    if (!this.drawOpticalStreamImg(sb.homeScoreStream, homeScoreCx, logoCy, 84 * scale, capH - 12 * scale, sb.invertStates?.home, 'home')) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(56 * scale)}px 'Teko', 'Barlow Condensed', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${sb.homeScore}`, homeScoreCx, logoCy + 4 * scale);
    }

    // Center Hoop Culture Chrome Medallion
    const medCx = curX + capsuleW / 2;
    const medR = Math.round(39 * scale);
    const chromeGrad = ctx.createLinearGradient(medCx - medR, logoCy - medR, medCx + medR, logoCy + medR);
    chromeGrad.addColorStop(0, '#ffffff');
    chromeGrad.addColorStop(0.4, '#cbd5e1');
    chromeGrad.addColorStop(0.75, '#94a3b8');
    chromeGrad.addColorStop(1, '#475569');
    ctx.fillStyle = chromeGrad;
    ctx.beginPath();
    ctx.arc(medCx, logoCy, medR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(medCx, logoCy, medR - 3 * scale, 0, Math.PI * 2);
    ctx.fill();

    const hcLogoImg = this.getOrLoadImage('/hoop-culture-logo2.png');
    if (hcLogoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(medCx, logoCy, medR - 4 * scale, 0, Math.PI * 2);
      ctx.clip();
      const logoDim = (medR - 4 * scale) * 1.75;
      ctx.drawImage(hcLogoImg, medCx - logoDim / 2, logoCy - logoDim / 2, logoDim, logoDim);
      ctx.restore();
    }

    curX += capsuleW;

    // 4. Right Team Pill (HOME)
    if (sb.possession === 'home') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(curX + 10 * scale, logoCy);
      ctx.lineTo(curX + 22 * scale, logoCy - 8 * scale);
      ctx.lineTo(curX + 22 * scale, logoCy + 8 * scale);
      ctx.closePath();
      ctx.fill();
    }

    drawTeamLabel(homeLabel, 'right', curX + teamW - 90 * scale, teamW - 118 * scale, uniformFontPx);

    const homeLogoImg = this.getOrLoadImage(sb.homeLogo || '/overlays/home-thumb.png');
    const homeLogoCx = curX + teamW - 46 * scale;
    if (homeLogoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(homeLogoCx, logoCy, logoSize / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(homeLogoImg, homeLogoCx - logoSize / 2, logoCy - logoSize / 2, logoSize, logoSize);
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.arc(homeLogoCx, logoCy, logoSize / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(18 * scale)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(homeLabel.slice(0, 3), homeLogoCx, logoCy);
    }
    curX += teamW;

    // 5. Right Clock & Shot Clock End Cap (with Scripps White Period Pod)
    const clkGrad = ctx.createLinearGradient(0, pillY, 0, pillY + pillH);
    clkGrad.addColorStop(0, '#101524');
    clkGrad.addColorStop(1, '#060910');
    ctx.fillStyle = clkGrad;
    ctx.fillRect(curX, pillY, clockW, pillH);

    // Subtle divider
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(curX, pillY + 14 * scale, 1.5, pillH - 28 * scale);

    // Period text directly on dark clock capsule (matching scripps.html)
    if (!sb.periodDisabled) {
      const perCx = curX + 44 * scale;
      if (!this.drawOpticalStreamImg(sb.periodStream, perCx, logoCy, 46 * scale, 29 * scale, sb.invertStates?.period, 'period')) {
        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.round(28 * scale)}px 'Barlow Condensed', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.formatOverlayPeriod(sb.quarter ?? sb.period), perCx, logoCy + 1 * scale);
      }
    }

    // Game Clock
    const clkCx = curX + (sb.shotClockDisabled ? 174 * scale : 138 * scale);
    if (!this.drawOpticalStreamImg(sb.gameClockStream, clkCx, logoCy, 108 * scale, 48 * scale, sb.invertStates?.clock, 'clock')) {
      const clkWarn = sb.gameSeconds !== undefined && sb.gameSeconds <= 30;
      ctx.fillStyle = clkWarn ? '#ff5f5f' : '#ffffff';
      ctx.font = `700 ${Math.round(46 * scale)}px 'Teko', 'Barlow Condensed', monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.formatOverlayClock(sb), clkCx, logoCy + 3 * scale);
    }

    // Shot Clock
    if (!sb.shotClockDisabled) {
      const scCx = curX + clockW - 50 * scale;
      if (!this.drawOpticalStreamImg(sb.shotClockStream, scCx, logoCy, 64 * scale, 48 * scale, sb.invertStates?.shot, 'shot')) {
        const scNum = sb.shotSeconds ?? sb.shotClock ?? 24;
        ctx.fillStyle = scNum <= 5 ? '#ff3b30' : '#ffffff';
        ctx.font = `700 ${Math.round(46 * scale)}px 'Teko', 'Barlow Condensed', monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${scNum}`, scCx, logoCy + 3 * scale);
      }
    }

    ctx.restore(); // end outer clip

    // Outer metallic pill rim
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2 * scale;
    this.roundRect(ctx, pillX, pillY, totalW, pillH, radius);
    ctx.stroke();

    ctx.restore();
  }

  private darkenColor(hex: string, pct = 0.5): string {
    if (!hex || hex[0] !== '#' || hex.length < 7) return '#111111';
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgb(${Math.round(r * pct)}, ${Math.round(g * pct)}, ${Math.round(b * pct)})`;
  }

  private resolveAssetUrl(url?: string | null): string | null {
    if (!url) return null;
    if (
      url === 'home-thumb.png' ||
      url === 'away-thumb.png' ||
      url === 'home-full.png' ||
      url === 'away-full.png' ||
      url === 'brand-logo-fallback.png'
    ) {
      return `/overlays/${url}`;
    }
    if (url === 'hoop-culture-logo2.png' || url === 'hoop-culture-logo.jpg') {
      return `/${url}`;
    }
    return url;
  }

  private getOrLoadImage(url?: string | null): HTMLImageElement | null {
    const resolved = this.resolveAssetUrl(url);
    if (!resolved) return null;
    let img = this.imageCache.get(resolved);
    if (!img) {
      img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = resolved;
      this.imageCache.set(resolved, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  // ?? THEME 1: NBC / NBA Pro Broadcast Bug (/nbc) ???????????????????????????
  private drawNbcTheme(source: ScoreboardSource) {
    const { ctx } = this;
    const sb = this.scoreboard;
    const scale = source.scale || 1;
    const mainH = Math.round(92 * scale);
    const stripH = Math.round(24 * scale);
    const barWidth = Math.round(1040 * scale);
    const barHeight = mainH + stripH;
    const barX = Math.round((this.width - barWidth) / 2);
    const barY = Math.round(this.height - barHeight - 36 * scale);
    const radius = Math.round(28 * scale);

    const homeColor = sb.homeColor || '#888888';
    const awayColor = sb.awayColor || '#c8102e';
    const hTextColor = this.isLightColor(homeColor) ? '#111111' : '#ffffff';
    const aTextColor = this.isLightColor(awayColor) ? '#111111' : '#ffffff';

    ctx.save();
    if (!this.lowCpuMode) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
      ctx.shadowBlur = 24 * scale;
      ctx.shadowOffsetY = 6 * scale;
    }

    // Outer container background
    ctx.fillStyle = '#05070d';
    this.roundRect(ctx, barX, barY, barWidth, barHeight, radius);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    ctx.save();
    this.roundRect(ctx, barX, barY, barWidth, barHeight, radius);
    ctx.clip();

    const centerW = Math.round(210 * scale);
    const logoZoneW = Math.round(180 * scale);
    const scoreZoneW = Math.round(118 * scale);
    const braceW = Math.round(36 * scale);
    const sideW = (barWidth - centerW) / 2;

    // 1. HOME LEFT SIDE (Dark logo wrapper + stacked abbr + brace/fouls + score seg)
    ctx.fillStyle = this.darkenColor(homeColor, 0.58);
    ctx.fillRect(barX, barY, logoZoneW, mainH);

    ctx.fillStyle = homeColor;
    ctx.fillRect(barX + logoZoneW, barY, sideW - logoZoneW, mainH);

    // Home Logo Circle
    const homeLogoImg = this.getOrLoadImage(sb.homeLogo);
    const logoSize = Math.round(58 * scale);
    const hLogoCx = barX + 54 * scale;
    const rowCy = barY + mainH / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.arc(hLogoCx, rowCy, logoSize / 2, 0, Math.PI * 2);
    ctx.fill();
    if (homeLogoImg) {
      ctx.clip();
      ctx.drawImage(homeLogoImg, hLogoCx - logoSize / 2, rowCy - logoSize / 2, logoSize, logoSize);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(14 * scale)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sb.homeTeam.slice(0, 3).toUpperCase(), hLogoCx, rowCy);
    }
    ctx.restore();

    // Stacked vertical abbreviation (matching #hAbbr)
    const homeLetters = (sb.homeAbbr || sb.homeTeam || 'HOME').toUpperCase().slice(0, 4).split('');
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(14 * scale)}px 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    homeLetters.forEach((ch, idx) => {
      const ly = barY + mainH / 2 + (idx - (homeLetters.length - 1) / 2) * (15 * scale);
      ctx.fillText(ch, barX + 126 * scale, ly);
    });

    // Home fouls & divider inside brace column
    ctx.strokeStyle = hTextColor;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.5 * scale;
    ctx.beginPath();
    ctx.moveTo(barX + logoZoneW + braceW / 2, barY + 14 * scale);
    ctx.lineTo(barX + logoZoneW + braceW / 2, barY + mainH - 14 * scale);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if ((sb.homeFouls || 0) > 0) {
      ctx.fillStyle = hTextColor;
      ctx.font = `900 ${Math.round(15 * scale)}px 'Barlow Condensed', sans-serif`;
      ctx.fillText(`${sb.homeFouls}`, barX + logoZoneW + braceW / 2, barY + 26 * scale);
    }

    // Home Score
    const hScoreCx = barX + sideW - scoreZoneW / 2 - 20 * scale;
    if (!this.drawOpticalStreamImg(sb.homeScoreStream, hScoreCx, rowCy, 96 * scale, 64 * scale, sb.invertStates?.home, 'home')) {
      ctx.fillStyle = hTextColor;
      ctx.font = `italic 900 ${Math.round(52 * scale)}px 'Barlow Condensed', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${sb.homeScore}`, hScoreCx, rowCy + 2 * scale);
    }

    // 2. CENTER BLACK PANEL (Hoop Culture logo + Red Game Clock + Period & Shot Clock)
    const centerBlockX = barX + sideW;
    ctx.fillStyle = '#000000';
    ctx.fillRect(centerBlockX, barY, centerW, mainH);

    const hcLogoImg = this.getOrLoadImage('/hoop-culture-logo2.png');
    if (hcLogoImg) {
      const imgH = Math.round(20 * scale);
      const imgW = Math.round((hcLogoImg.naturalWidth / Math.max(1, hcLogoImg.naturalHeight)) * imgH);
      ctx.drawImage(hcLogoImg, centerBlockX + (centerW - Math.min(130 * scale, imgW)) / 2, barY + 8 * scale, Math.min(130 * scale, imgW), imgH);
    }

    if (!this.drawOpticalStreamImg(sb.gameClockStream, centerBlockX + centerW / 2, barY + 46 * scale, 120 * scale, 28 * scale, sb.invertStates?.clock, 'clock')) {
      ctx.fillStyle = '#ff3344';
      ctx.font = `900 ${Math.round(30 * scale)}px 'Barlow Condensed', monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.formatOverlayClock(sb), centerBlockX + centerW / 2, barY + 47 * scale);
    }

    // Period & Shot Clock Row
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(16 * scale)}px 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.formatOverlayPeriod(sb.quarter ?? sb.period), centerBlockX + centerW / 2 - 8 * scale, barY + 75 * scale);

    const scNum = sb.shotSeconds ?? sb.shotClock ?? 24;
    ctx.fillStyle = scNum <= 5 ? '#ff3344' : '#ffe885';
    ctx.textAlign = 'left';
    ctx.fillText(`${scNum}`, centerBlockX + centerW / 2 + 8 * scale, barY + 75 * scale);

    // 3. AWAY RIGHT SIDE
    const awayStartX = centerBlockX + centerW;
    ctx.fillStyle = awayColor;
    ctx.fillRect(awayStartX, barY, sideW - logoZoneW, mainH);

    ctx.fillStyle = this.darkenColor(awayColor, 0.58);
    ctx.fillRect(barX + barWidth - logoZoneW, barY, logoZoneW, mainH);

    const aScoreCx = awayStartX + scoreZoneW / 2 + 20 * scale;
    if (!this.drawOpticalStreamImg(sb.awayScoreStream, aScoreCx, rowCy, 96 * scale, 64 * scale, sb.invertStates?.away, 'away')) {
      ctx.fillStyle = aTextColor;
      ctx.font = `italic 900 ${Math.round(52 * scale)}px 'Barlow Condensed', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${sb.awayScore}`, aScoreCx, rowCy + 2 * scale);
    }

    if ((sb.awayFouls || 0) > 0) {
      ctx.fillStyle = aTextColor;
      ctx.font = `900 ${Math.round(15 * scale)}px 'Barlow Condensed', sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`${sb.awayFouls}`, barX + barWidth - logoZoneW - braceW / 2, barY + 26 * scale);
    }

    const awayLetters = (sb.awayAbbr || sb.awayTeam || 'AWAY').toUpperCase().slice(0, 4).split('');
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(14 * scale)}px 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'center';
    awayLetters.forEach((ch, idx) => {
      const ly = barY + mainH / 2 + (idx - (awayLetters.length - 1) / 2) * (15 * scale);
      ctx.fillText(ch, barX + barWidth - 126 * scale, ly);
    });

    const awayLogoImg = this.getOrLoadImage(sb.awayLogo);
    const aLogoCx = barX + barWidth - 54 * scale;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.arc(aLogoCx, rowCy, logoSize / 2, 0, Math.PI * 2);
    ctx.fill();
    if (awayLogoImg) {
      ctx.clip();
      ctx.drawImage(awayLogoImg, aLogoCx - logoSize / 2, rowCy - logoSize / 2, logoSize, logoSize);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(14 * scale)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sb.awayTeam.slice(0, 3).toUpperCase(), aLogoCx, rowCy);
    }
    ctx.restore();

    // 4. BOTTOM INFORMATION STRIP (matching #strip)
    const stripY = barY + mainH;
    ctx.fillStyle = '#000000';
    ctx.fillRect(barX, stripY, barWidth, stripH);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(barX, stripY, barWidth, 1);

    const rawBc = (sb.rp1Value ?? sb.broadcast ?? '').trim();
    const rawVn = (sb.rp2Value ?? sb.venue ?? '').trim();
    const cleanBc = rawBc === '—' || rawBc === '-' ? '' : rawBc;
    const cleanVn = rawVn === '—' || rawVn === '-' ? '' : rawVn;
    let stripLabel = 'HOOP CULTURE NETWORK';
    if (cleanBc && cleanVn) {
      stripLabel = `LIVE: ${cleanBc}   •   VENUE: ${cleanVn}`;
    } else if (cleanBc) {
      stripLabel = `LIVE: ${cleanBc}`;
    } else if (cleanVn) {
      stripLabel = `VENUE: ${cleanVn}`;
    } else if (sb.bannerText) {
      stripLabel = sb.bannerText;
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(13 * scale)}px 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stripLabel.toUpperCase(), barX + barWidth / 2, stripY + stripH / 2 + 1);

    ctx.restore(); // end clip

    // Metallic pill border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2 * scale;
    this.roundRect(ctx, barX, barY, barWidth, barHeight, radius);
    ctx.stroke();

    ctx.restore();
  }

  // ?? THEME 2: Classic NBA Scorebug (/nbaoverlay) ???????????????????????????
  private drawNbaClassicTheme(source: ScoreboardSource) {
    const { ctx } = this;
    const sb = this.scoreboard;
    const scale = source.scale || 1;
    const topH = Math.round(35 * scale);
    const mainH = Math.round(110 * scale);
    const barWidth = Math.round(920 * scale);
    const totalH = topH + mainH;
    const barX = Math.round((this.width - barWidth) / 2);
    const barY = Math.round(this.height - totalH - 29 * scale);
    const radius = Math.round(8 * scale);

    const homeColor = sb.homeColor || '#f5c842';
    const awayColor = sb.awayColor || '#c8102e';
    const barColor = sb.barColor || '#c8102e';

    ctx.save();
    if (!this.lowCpuMode) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
      ctx.shadowBlur = 22 * scale;
      ctx.shadowOffsetY = 6 * scale;
    }

    // Main outer backdrop
    ctx.fillStyle = '#0d1117';
    this.roundRect(ctx, barX, barY, barWidth, totalH, radius);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    // Clip inner segments
    ctx.save();
    this.roundRect(ctx, barX, barY, barWidth, totalH, radius);
    ctx.clip();

    // Top Header Bar (● LIVE: broadcast • VENUE: venue)
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(barX, barY, barWidth, topH);
    ctx.fillStyle = barColor;
    ctx.fillRect(barX, barY, barWidth, Math.round(3.5 * scale));

    const rawBc = (sb.rp1Value ?? sb.broadcast ?? '').trim();
    const rawVn = (sb.rp2Value ?? sb.venue ?? '').trim();
    const cleanBc = rawBc === '—' || rawBc === '-' ? '' : rawBc;
    const cleanVn = rawVn === '—' || rawVn === '-' ? '' : rawVn;
    const topLabel = cleanBc || cleanVn
      ? `${cleanBc ? `LIVE: ${cleanBc}` : ''}${cleanBc && cleanVn ? '   •   ' : ''}${cleanVn ? `VENUE: ${cleanVn}` : ''}`
      : (sb.bannerText || 'HOOP CULTURE NETWORK');

    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(barX + 26 * scale, barY + topH / 2 + 1, 4.5 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = `900 ${Math.round(14 * scale)}px 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(topLabel.toUpperCase(), barX + barWidth / 2, barY + topH / 2 + 1.5);

    const mainY = barY + topH;
    const cy = mainY + mainH / 2;
    const scoreW = Math.round(90 * scale);
    const centerW = Math.round(150 * scale);
    const teamW = Math.round((barWidth - scoreW * 2 - centerW) / 2);

    // Home Segment (Left)
    const homeBg = ctx.createLinearGradient(barX, mainY, barX + teamW, mainY);
    homeBg.addColorStop(0, this.darkenColor(homeColor, 0.45));
    homeBg.addColorStop(1, '#0d1117');
    ctx.fillStyle = homeBg;
    ctx.fillRect(barX, mainY, teamW, mainH);

    const homeLogoImg = this.getOrLoadImage(sb.homeLogo);
    const logoR = Math.round(46 * scale);
    const hLogoCx = barX + 58 * scale;
    ctx.save();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(hLogoCx, cy, logoR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2.5 * scale;
    ctx.stroke();
    if (homeLogoImg) {
      ctx.clip();
      ctx.drawImage(homeLogoImg, hLogoCx - logoR * 0.85, cy - logoR * 0.85, logoR * 1.7, logoR * 1.7);
    }
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(25 * scale)}px 'Teko', 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText((sb.homeAbbr || sb.homeTeam || 'HOME').toUpperCase(), barX + 116 * scale, cy - 8 * scale, teamW - 145 * scale);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = `700 ${Math.round(11 * scale)}px 'Barlow Condensed', sans-serif`;
    ctx.fillText(`${sb.homeRecord || '0-0'} • FLS ${sb.homeFouls || 0}`, barX + 116 * scale, cy + 16 * scale);

    if (sb.possession === 'home') {
      ctx.fillStyle = '#ffaa00';
      ctx.beginPath();
      ctx.moveTo(barX + teamW - 22 * scale, cy);
      ctx.lineTo(barX + teamW - 8 * scale, cy - 8 * scale);
      ctx.lineTo(barX + teamW - 8 * scale, cy + 8 * scale);
      ctx.closePath();
      ctx.fill();
    }

    // Home Score Block
    const hScoreX = barX + teamW;
    ctx.fillStyle = '#161b26';
    ctx.fillRect(hScoreX, mainY, scoreW, mainH);
    if (!this.drawOpticalStreamImg(sb.homeScoreStream, hScoreX + scoreW / 2, cy, scoreW - 16 * scale, mainH - 20 * scale, sb.invertStates?.home, 'home')) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(68 * scale)}px 'Teko', monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(`${sb.homeScore}`, hScoreX + scoreW / 2, cy + 4 * scale);
    }

    // Center Clock Block
    const cX = hScoreX + scoreW;
    ctx.fillStyle = '#161b26';
    ctx.fillRect(cX, mainY, centerW, mainH);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(cX, mainY, 1, mainH);
    ctx.fillRect(cX + centerW - 1, mainY, 1, mainH);

    if (!sb.periodDisabled) {
      if (!this.drawOpticalStreamImg(sb.periodStream, cX + centerW / 2, mainY + 22 * scale, 60 * scale, 22 * scale, sb.invertStates?.period, 'period')) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.font = `800 ${Math.round(13 * scale)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(this.formatOverlayPeriod(sb.quarter ?? sb.period), cX + centerW / 2, mainY + 22 * scale);
      }
    }

    if (!this.drawOpticalStreamImg(sb.gameClockStream, cX + centerW / 2, mainY + 56 * scale, centerW - 18 * scale, 40 * scale, sb.invertStates?.clock, 'clock')) {
      ctx.fillStyle = sb.gameSeconds !== undefined && sb.gameSeconds <= 30 ? '#ff5f5f' : '#ffffff';
      ctx.font = `700 ${Math.round(46 * scale)}px 'Teko', monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(this.formatOverlayClock(sb), cX + centerW / 2, mainY + 58 * scale);
    }

    if (!sb.shotClockDisabled) {
      const scNum = sb.shotSeconds ?? sb.shotClock ?? 24;
      if (!this.drawOpticalStreamImg(sb.shotClockStream, cX + centerW / 2, mainY + 89 * scale, 54 * scale, 22 * scale, sb.invertStates?.shot, 'shot')) {
        ctx.fillStyle = scNum <= 5 ? '#e84040' : '#f5c842';
        ctx.font = `700 ${Math.round(22 * scale)}px 'Teko', monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(`SHOT ${scNum}`, cX + centerW / 2, mainY + 90 * scale);
      }
    }

    // Away Score Block
    const aScoreX = cX + centerW;
    ctx.fillStyle = '#161b26';
    ctx.fillRect(aScoreX, mainY, scoreW, mainH);
    if (!this.drawOpticalStreamImg(sb.awayScoreStream, aScoreX + scoreW / 2, cy, scoreW - 16 * scale, mainH - 20 * scale, sb.invertStates?.away, 'away')) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(68 * scale)}px 'Teko', monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(`${sb.awayScore}`, aScoreX + scoreW / 2, cy + 4 * scale);
    }

    // Away Segment (Right)
    const awayX = aScoreX + scoreW;
    const awayBg = ctx.createLinearGradient(awayX, mainY, awayX + teamW, mainY);
    awayBg.addColorStop(0, '#0d1117');
    awayBg.addColorStop(1, this.darkenColor(awayColor, 0.45));
    ctx.fillStyle = awayBg;
    ctx.fillRect(awayX, mainY, teamW, mainH);

    if (sb.possession === 'away') {
      ctx.fillStyle = '#ffaa00';
      ctx.beginPath();
      ctx.moveTo(awayX + 22 * scale, cy);
      ctx.lineTo(awayX + 8 * scale, cy - 8 * scale);
      ctx.lineTo(awayX + 8 * scale, cy + 8 * scale);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(25 * scale)}px 'Teko', 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText((sb.awayAbbr || sb.awayTeam || 'AWAY').toUpperCase(), awayX + teamW - 116 * scale, cy - 8 * scale, teamW - 145 * scale);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = `700 ${Math.round(11 * scale)}px 'Barlow Condensed', sans-serif`;
    ctx.fillText(`FLS ${sb.awayFouls || 0} • ${sb.awayRecord || '0-0'}`, awayX + teamW - 116 * scale, cy + 16 * scale);

    const awayLogoImg = this.getOrLoadImage(sb.awayLogo);
    const aLogoCx = awayX + teamW - 58 * scale;
    ctx.save();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(aLogoCx, cy, logoR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2.5 * scale;
    ctx.stroke();
    if (awayLogoImg) {
      ctx.clip();
      ctx.drawImage(awayLogoImg, aLogoCx - logoR * 0.85, cy - logoR * 0.85, logoR * 1.7, logoR * 1.7);
    }
    ctx.restore();

    // Bottom crimson accent border
    ctx.fillStyle = barColor;
    ctx.fillRect(barX, mainY + mainH - Math.round(3.5 * scale), barWidth, Math.round(3.5 * scale));

    ctx.restore();
    ctx.restore();
  }

  // --- THEME 1 / MAIN OVERLAY: NBA Scorebug 2 (/nbaoverlay2) ---
  // Exact 1:1 pixel-perfect replica of https://scoreboard.hoopculture.ca/nbaoverlay2
  private drawNbaOverlay2Theme(source: ScoreboardSource) {
    const { ctx } = this;
    const sb = this.scoreboard;
    const scale = source.scale || 1;

    // Height in CSS is 5.5vw. On 1920 width, 1vw = 19.2px -> 5.5vw = ~106px
    const barHeight = Math.round((source.height || 106) * scale);
    const radius = Math.round(10 * scale);

    const homeColor = sb.homeColor || '#f5c842';
    const awayColor = sb.awayColor || '#b4283c';

    // Segment widths proportional to basketball-nbaoverlay2.html
    const logoW = Math.round(116 * scale);
    const scoreW = Math.round(96 * scale);
    const infoW = Math.round(180 * scale);
    const totalW = logoW + scoreW + logoW + scoreW + infoW; // ~604px

    // Placement: centered horizontally by default, bottom margin 38px (bottom: 2vw in CSS)
    const barX = source.x !== undefined ? source.x : Math.round((this.width - totalW) / 2);
    const barY = source.y !== undefined ? source.y : Math.round(this.height - barHeight - (38 * scale));

    ctx.save();

    // 1. Box Shadow (0 0.4vw 2.5vw rgba(0,0,0,0.85))
    if (!this.lowCpuMode) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = Math.round(25 * scale);
      ctx.shadowOffsetY = Math.round(8 * scale);
    }

    // Rounded Pill Base
    ctx.beginPath();
    this.roundRect(ctx, barX, barY, totalW, barHeight, radius);
    ctx.fillStyle = '#16202e';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    // Clip to rounded pill container
    ctx.save();
    ctx.beginPath();
    this.roundRect(ctx, barX, barY, totalW, barHeight, radius);
    ctx.clip();

    let curX = barX;

    // --- SEGMENT 1: HOME LOGO (darkened home color) ---
    const hDarkBg = this.darkenColor(homeColor, 0.35);
    ctx.fillStyle = hDarkBg;
    ctx.fillRect(curX, barY, logoW, barHeight);

    // Right border with homeColor accent (0.18vw solid ${homeColor}88)
    ctx.fillStyle = homeColor + '88';
    ctx.fillRect(curX + logoW - Math.round(3.5 * scale), barY, Math.round(3.5 * scale), barHeight);

    // Home Logo Image
    const homeLogoImg = this.getOrLoadImage(sb.homeLogo);
    if (homeLogoImg && homeLogoImg.complete && homeLogoImg.naturalWidth > 0) {
      const maxDim = Math.round(102 * scale);
      const aspect = homeLogoImg.naturalWidth / homeLogoImg.naturalHeight;
      let drawW = maxDim;
      let drawH = maxDim;
      if (aspect > 1) {
        drawH = maxDim / aspect;
      } else {
        drawW = maxDim * aspect;
      }
      const imgX = curX + (logoW - drawW) / 2;
      const imgY = barY + (barHeight - drawH) / 2;
      ctx.drawImage(homeLogoImg, imgX, imgY, drawW, drawH);
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.font = `700 ${Math.round(10 * scale)}px 'Barlow Condensed', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LOGO', curX + logoW / 2, barY + barHeight / 2);
    }
    curX += logoW;

    // --- SEGMENT 2: HOME SCORE BLOCK (homeColor background) ---
    ctx.fillStyle = homeColor;
    ctx.fillRect(curX, barY, scoreW, barHeight);

    // Possession Dot (0.4vw dot with white glow)
    if (sb.possession === 'home') {
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 6 * scale;
      ctx.beginPath();
      ctx.arc(curX + (12 * scale), barY + (20 * scale), 4 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
    }

    // Score Number (Teko 700 bold, 3.6vw = 69px)
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(69 * scale)}px 'Teko', 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`${sb.homeScore}`, curX + scoreW / 2, barY + Math.round(barHeight * 0.70));

    // Fouls Label (0.62vw = 12px, font-weight 800)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = `800 ${Math.round(12 * scale)}px 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`FOULS: ${sb.homeFouls || 0}`, curX + scoreW / 2, barY + Math.round(barHeight * 0.88));
    curX += scoreW;

    // --- SEGMENT 3: CENTER DIVIDER / AWAY LOGO (darkened away color) ---
    const aDarkBg = this.darkenColor(awayColor, 0.35);
    ctx.fillStyle = aDarkBg;
    ctx.fillRect(curX, barY, logoW, barHeight);

    // Left and Right Borders with awayColor accent (0.18vw solid ${awayColor}88)
    ctx.fillStyle = awayColor + '88';
    ctx.fillRect(curX, barY, Math.round(3.5 * scale), barHeight);
    ctx.fillRect(curX + logoW - Math.round(3.5 * scale), barY, Math.round(3.5 * scale), barHeight);

    // Away Logo Image
    const awayLogoImg = this.getOrLoadImage(sb.awayLogo);
    if (awayLogoImg && awayLogoImg.complete && awayLogoImg.naturalWidth > 0) {
      const maxDim = Math.round(102 * scale);
      const aspect = awayLogoImg.naturalWidth / awayLogoImg.naturalHeight;
      let drawW = maxDim;
      let drawH = maxDim;
      if (aspect > 1) {
        drawH = maxDim / aspect;
      } else {
        drawW = maxDim * aspect;
      }
      const imgX = curX + (logoW - drawW) / 2;
      const imgY = barY + (barHeight - drawH) / 2;
      ctx.drawImage(awayLogoImg, imgX, imgY, drawW, drawH);
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.font = `700 ${Math.round(10 * scale)}px 'Barlow Condensed', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LOGO', curX + logoW / 2, barY + barHeight / 2);
    }
    curX += logoW;

    // --- SEGMENT 4: AWAY SCORE BLOCK (awayColor background) ---
    ctx.fillStyle = awayColor;
    ctx.fillRect(curX, barY, scoreW, barHeight);

    // Possession Dot (0.4vw dot with white glow)
    if (sb.possession === 'away') {
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 6 * scale;
      ctx.beginPath();
      ctx.arc(curX + scoreW - (12 * scale), barY + (20 * scale), 4 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
    }

    // Score Number (Teko 700 bold, 3.6vw = 69px)
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(69 * scale)}px 'Teko', 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`${sb.awayScore}`, curX + scoreW / 2, barY + Math.round(barHeight * 0.70));

    // Fouls Label (0.62vw = 12px, font-weight 800)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = `800 ${Math.round(12 * scale)}px 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`FOULS: ${sb.awayFouls || 0}`, curX + scoreW / 2, barY + Math.round(barHeight * 0.88));
    curX += scoreW;

    // --- SEGMENT 5: RIGHT INFO SEGMENT (#16202e) ---
    ctx.fillStyle = '#16202e';
    ctx.fillRect(curX, barY, infoW, barHeight);

    const PERIODS = ['1ST', '2ND', '3RD', '4TH', 'OT', '2OT'];
    const pIdx = (sb.quarter ?? sb.period) - 1;
    const periodText = pIdx >= 0 && pIdx < PERIODS.length ? PERIODS[pIdx] : (sb.period > 0 ? `Q${sb.period}` : '1ST');

    // Left sub-column: Period & Clock (stacked vertically, exact basketball-nbaoverlay2 layout)
    const pX = curX + Math.round(25 * scale);

    // Period Text (italic bold Barlow Condensed 900, 1.45vw = 28px)
    ctx.fillStyle = '#ffffff';
    ctx.font = `italic 900 ${Math.round(28 * scale)}px 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(periodText, pX, barY + Math.round(barHeight * 0.42));

    // Game Clock (Teko 700 tabular-nums, 2.3vw = 44px, directly underneath period)
    ctx.fillStyle = (sb.gameSeconds !== undefined && sb.gameSeconds <= 30) ? '#ff5f5f' : '#ffffff';
    ctx.font = `700 ${Math.round(44 * scale)}px 'Teko', 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(sb.gameClock, pX, barY + Math.round(barHeight * 0.86));

    // Vertical Divider Line (60% height, centered)
    const divX = curX + Math.round(112 * scale);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.fillRect(divX, barY + Math.round(barHeight * 0.20), 1, Math.round(barHeight * 0.60));

    // Right sub-column: Shot Clock
    const sX = curX + Math.round(146 * scale);

    // SHOT Label (0.45vw = 9px, letter-spacing, uppercase)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
    ctx.font = `800 ${Math.round(9 * scale)}px 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('SHOT', sX, barY + Math.round(barHeight * 0.34));

    // SHOT Number (Teko 700 tabular-nums, 2.9vw = 56px)
    const shotSec = sb.shotSeconds !== undefined ? sb.shotSeconds : sb.shotClock;
    ctx.fillStyle = shotSec <= 5 ? '#e84040' : '#f5c842';
    ctx.font = `700 ${Math.round(56 * scale)}px 'Teko', 'Barlow Condensed', sans-serif`;
    ctx.fillText(`${shotSec}`, sX, barY + Math.round(barHeight * 0.86));

    ctx.restore(); // restore clipping
    ctx.restore(); // restore outer canvas state
  }

  // Backward compatibility alias
  private drawNbaNeonTheme(source: ScoreboardSource) {
    this.drawNbaOverlay2Theme(source);
  }


  private drawFullscreenBarTheme(source: ScoreboardSource) {
    const { ctx } = this;
    const sb = this.scoreboard;
    const scale = source.scale || 1;
    const barWidth = 1920;
    const barHeight = Math.round(120 * scale);
    const barX = 0;
    const barY = Math.round(this.height - barHeight - 32 * scale);
    const barColor = sb.barColor || '#c8102e';
    const cy = barY + barHeight / 2;

    ctx.save();

    // Main #0d1117 Fullscreen Bar matching fullscreen.html
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(barX, barY, barWidth, barHeight);

    ctx.fillStyle = barColor;
    ctx.fillRect(barX, barY, barWidth, Math.round(4 * scale));
    ctx.fillRect(barX, barY + barHeight - Math.round(4 * scale), barWidth, Math.round(4 * scale));

    const midX = 760 * scale;
    const scoreW = Math.round(110 * scale);
    const centerW = Math.round(200 * scale);
    const centerX = midX - centerW / 2;

    // ── HOME TEAM (Left of center) ──
    ctx.fillStyle = '#8a95a8';
    ctx.font = `700 ${Math.round(13 * scale)}px 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sb.homeRecord || '0-0', 54 * scale, cy);

    const homeLogoImg = this.getOrLoadImage(sb.homeLogo);
    const logoR = Math.round(68 * scale);
    const hLogoCx = 160 * scale;
    ctx.save();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(hLogoCx, cy, logoR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 4 * scale;
    ctx.stroke();
    if (homeLogoImg) {
      ctx.clip();
      ctx.drawImage(homeLogoImg, hLogoCx - logoR * 0.88, cy - logoR * 0.88, logoR * 1.76, logoR * 1.76);
    }
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(32 * scale)}px 'Teko', 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText((sb.homeAbbr || sb.homeTeam || 'HOME').toUpperCase(), 244 * scale, cy + 2 * scale, centerX - scoreW - 280 * scale);

    if (sb.possession === 'home') {
      ctx.fillStyle = '#ff8800';
      ctx.beginPath();
      ctx.moveTo(centerX - scoreW - 24 * scale, cy);
      ctx.lineTo(centerX - scoreW - 6 * scale, cy - 10 * scale);
      ctx.lineTo(centerX - scoreW - 6 * scale, cy + 10 * scale);
      ctx.closePath();
      ctx.fill();
    }

    // Home Score Block (#161b26)
    const hScoreX = centerX - scoreW;
    ctx.fillStyle = '#161b26';
    ctx.fillRect(hScoreX, barY + 4 * scale, scoreW, barHeight - 8 * scale);
    if (!this.drawOpticalStreamImg(sb.homeScoreStream, hScoreX + scoreW / 2, cy, scoreW - 18 * scale, barHeight - 24 * scale, sb.invertStates?.home, 'home')) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(78 * scale)}px 'Teko', monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(`${sb.homeScore}`, hScoreX + scoreW / 2, cy + 5 * scale);
    }

    // Center Clock / Period / Shot Clock (#161b26)
    ctx.fillStyle = '#161b26';
    ctx.fillRect(centerX, barY + 4 * scale, centerW, barHeight - 8 * scale);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(centerX, barY, 1, barHeight);
    ctx.fillRect(centerX + centerW, barY, 1, barHeight);

    if (!sb.periodDisabled) {
      if (!this.drawOpticalStreamImg(sb.periodStream, midX, barY + 24 * scale, 70 * scale, 24 * scale, sb.invertStates?.period, 'period')) {
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.font = `800 ${Math.round(13 * scale)}px 'Barlow Condensed', sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(this.formatOverlayPeriod(sb.quarter ?? sb.period), midX, barY + 24 * scale);
      }
    }

    if (!this.drawOpticalStreamImg(sb.gameClockStream, midX, cy + 2 * scale, centerW - 24 * scale, 48 * scale, sb.invertStates?.clock, 'clock')) {
      ctx.fillStyle = sb.gameSeconds !== undefined && sb.gameSeconds <= 30 ? '#ff5f5f' : '#ffffff';
      ctx.font = `700 ${Math.round(54 * scale)}px 'Teko', monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(this.formatOverlayClock(sb), midX, cy + 4 * scale);
    }

    if (!sb.shotClockDisabled) {
      const scNum = sb.shotSeconds ?? sb.shotClock ?? 24;
      if (!this.drawOpticalStreamImg(sb.shotClockStream, midX, barY + barHeight - 20 * scale, 64 * scale, 24 * scale, sb.invertStates?.shot, 'shot')) {
        ctx.fillStyle = scNum <= 5 ? '#e84040' : '#f5c842';
        ctx.font = `700 ${Math.round(24 * scale)}px 'Teko', monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(`SHOT  ${scNum}`, midX, barY + barHeight - 18 * scale);
      }
    }

    // Away Score Block (#161b26)
    const aScoreX = centerX + centerW;
    ctx.fillStyle = '#161b26';
    ctx.fillRect(aScoreX, barY + 4 * scale, scoreW, barHeight - 8 * scale);
    if (!this.drawOpticalStreamImg(sb.awayScoreStream, aScoreX + scoreW / 2, cy, scoreW - 18 * scale, barHeight - 24 * scale, sb.invertStates?.away, 'away')) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(78 * scale)}px 'Teko', monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(`${sb.awayScore}`, aScoreX + scoreW / 2, cy + 5 * scale);
    }

    if (sb.possession === 'away') {
      ctx.fillStyle = '#ff8800';
      ctx.beginPath();
      ctx.moveTo(aScoreX + scoreW + 24 * scale, cy);
      ctx.lineTo(aScoreX + scoreW + 6 * scale, cy - 10 * scale);
      ctx.lineTo(aScoreX + scoreW + 6 * scale, cy + 10 * scale);
      ctx.closePath();
      ctx.fill();
    }

    // ── AWAY TEAM (Right of center) ──
    const awayLogoImg = this.getOrLoadImage(sb.awayLogo);
    const aLogoCx = 1230 * scale;
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(32 * scale)}px 'Teko', 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText((sb.awayAbbr || sb.awayTeam || 'AWAY').toUpperCase(), aLogoCx - logoR - 14 * scale, cy + 2 * scale, aLogoCx - logoR - (aScoreX + scoreW + 34 * scale));

    ctx.save();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(aLogoCx, cy, logoR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 4 * scale;
    ctx.stroke();
    if (awayLogoImg) {
      ctx.clip();
      ctx.drawImage(awayLogoImg, aLogoCx - logoR * 0.88, cy - logoR * 0.88, logoR * 1.76, logoR * 1.76);
    }
    ctx.restore();

    ctx.fillStyle = '#8a95a8';
    ctx.font = `700 ${Math.round(13 * scale)}px 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(sb.awayRecord || '0-0', 1338 * scale, cy);

    // ── RIGHT PANEL: LIVE | BROADCAST | VENUE ──
    const rpX = 1388 * scale;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(rpX, barY, 1, barHeight);

    ctx.fillStyle = '#e84040';
    ctx.beginPath();
    ctx.arc(rpX + 20 * scale, cy, 4 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = `800 ${Math.round(11 * scale)}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText('LIVE', rpX + 30 * scale, cy + 1);

    const rpSegW = (barWidth - (rpX + 82 * scale)) / 2;
    const rp1X = rpX + 82 * scale;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(rp1X, barY, 1, barHeight);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = `800 ${Math.round(10 * scale)}px sans-serif`;
    ctx.fillText((sb.rp1Title || 'BROADCAST').toUpperCase(), rp1X + 16 * scale, cy - 14 * scale);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(28 * scale)}px 'Teko', 'Barlow Condensed', sans-serif`;
    ctx.fillText(((sb.rp1Value ?? sb.broadcast) || '—').toUpperCase(), rp1X + 16 * scale, cy + 12 * scale, rpSegW - 24 * scale);

    const rp2X = rp1X + rpSegW;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(rp2X, barY, 1, barHeight);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = `800 ${Math.round(10 * scale)}px sans-serif`;
    ctx.fillText((sb.rp2Title || 'VENUE').toUpperCase(), rp2X + 16 * scale, cy - 14 * scale);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(28 * scale)}px 'Teko', 'Barlow Condensed', sans-serif`;
    ctx.fillText(((sb.rp2Value ?? sb.venue) || '—').toUpperCase(), rp2X + 16 * scale, cy + 12 * scale, rpSegW - 24 * scale);

    ctx.restore();
  }


  // --- Text Source ---
  private drawTextSource(source: Source) {
    if (source.type !== 'text') return;
    const { ctx } = this;
    ctx.save();

    if (source.backgroundColor && source.backgroundColor !== 'transparent') {
      ctx.fillStyle = source.backgroundColor;
      this.roundRect(ctx, source.x, source.y, source.width, source.height, source.borderRadius || 0);
      ctx.fill();
    }

    ctx.fillStyle = source.color || '#ffffff';
    const weight = source.fontWeight || 'bold';
    const size = source.fontSize || 24;
    const family = source.fontFamily || 'sans-serif';
    ctx.font = `${weight} ${size}px ${family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillText(
      source.text,
      source.x + source.width / 2,
      source.y + source.height / 2
    );

    ctx.restore();
  }

  // --- Image Source ---
  private drawImageSource(source: Source) {
    if (source.type !== 'image' || !source.url) return;
    let img = this.imageCache.get(source.url);

    if (!img) {
      img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = source.url;
      this.imageCache.set(source.url, img);
    }

    if (!img.complete || img.naturalWidth === 0) return;

    const { ctx } = this;
    ctx.save();
    ctx.drawImage(img, source.x, source.y, source.width, source.height);
    ctx.restore();
  }

  // --- Color Solid Source ---
  private drawColorSolidSource(source: Source) {
    if (source.type !== 'color_solid') return;
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = source.color;
    if (source.borderRadius) {
      this.roundRect(ctx, source.x, source.y, source.width, source.height, source.borderRadius);
      ctx.fill();
    } else {
      ctx.fillRect(source.x, source.y, source.width, source.height);
    }
    ctx.restore();
  }

  // --- Browser Source (Vercel URL Overlay) ---
  private drawBrowserSourcePlaceholder(source: Source) {
    if (source.type !== 'browser_url') return;
    if (source.syncDataBridge) {
      const u = (source.url || '').toLowerCase();
      // Frontcam / Standalone OBS Camera Frames (/frontcam, /cam1..5) have no scoreboard bar
      if (u.includes('frontcam') || u.includes('front-cam') || /\/cam[1-5](?:[/?#]|$)/.test(u)) {
        return;
      }

      let theme: ScoreboardSource['theme'] = 'scripps';
      if (u.includes('scripps') || u.includes('overlay3') || u.includes('pill')) {
        theme = 'scripps';
      } else if (u.includes('nbaoverlay2')) {
        theme = 'nbaoverlay2';
      } else if (u.includes('fullscreen')) {
        theme = 'fullscreen_bar';
      } else if (u.includes('nbaoverlay')) {
        theme = 'nba_classic';
      } else if (u.includes('nbc')) {
        theme = 'nbc';
      }

      let width = 1564;
      let height = 92;
      let x = Math.round((this.width - width) / 2);
      let y = Math.round(this.height - height - 38);

      if (theme === 'nbaoverlay2') {
        width = 604;
        height = 106;
        x = Math.round((this.width - width) / 2);
        y = Math.round(this.height - height - 38);
      } else if (theme === 'fullscreen_bar') {
        width = 1920;
        height = 120;
        x = 0;
        y = Math.round(this.height - height - 32);
      } else if (theme === 'nbc') {
        width = 1040;
        height = 116;
        x = Math.round((this.width - width) / 2);
        y = Math.round(this.height - height - 36);
      } else if (theme === 'nba_classic') {
        width = 920;
        height = 145;
        x = Math.round((this.width - width) / 2);
        y = Math.round(this.height - height - 29);
      }

      const mockScoreboardSource: Source = {
        id: `${source.id}-hud`,
        name: 'Synced HUD',
        type: 'scoreboard',
        visible: true,
        locked: true,
        x,
        y,
        width,
        height,
        opacity: 1,
        zIndex: source.zIndex,
        theme,
        scale: 1,
      };

      const tpl = getSceneLeagueTemplate(this.currentScene);
      if (tpl && (tpl.variant === 'live_pip' || tpl.variant === 'live_pip_small')) {
        const pipLeft = tpl.variant === 'live_pip' ? 1920 - 36 - 448 : 1920 - 36 - 320;
        const centeredMaxW = Math.max(480, (pipLeft - 20 - this.width / 2) * 2);
        const fitScale = width > centeredMaxW ? centeredMaxW / width : 1;
        const nativeBottom =
          this.height -
          (theme === 'fullscreen_bar' ? 32 : theme === 'nbc' ? 36 : theme === 'nba_classic' ? 29 : 38);
        this.ctx.save();
        this.ctx.translate((this.width / 2) * (1 - fitScale), nativeBottom * (1 - fitScale));
        this.ctx.scale(fitScale, fitScale);
        this.drawScoreboardSource(mockScoreboardSource);
        this.ctx.restore();
      } else {
        this.drawScoreboardSource(mockScoreboardSource);
      }
    }
  }

  // --- STREAMLABS FEATURE: Smooth Scrolling News Ticker ---
  private drawScrollingTicker(timestamp: number) {
    const { ctx, width, height } = this;
    const tickerH = 46;
    const tickerY = height - tickerH;

    const dt = (timestamp - this.lastTickerTimestamp) / 1000;
    this.lastTickerTimestamp = timestamp;

    this.tickerOffset -= this.tickerConfig.speed * dt;

    ctx.save();
    // Ticker Background Bar
    ctx.fillStyle = this.tickerConfig.backgroundColor;
    ctx.fillRect(0, tickerY, width, tickerH);

    // Accent line
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, tickerY, width, 3);

    // Badge on left
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, tickerY, 140, tickerH);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LIVE UPDATES', 70, tickerY + tickerH / 2);

    // Scrolling text in clipped region
    ctx.save();
    ctx.beginPath();
    ctx.rect(150, tickerY, width - 150, tickerH);
    ctx.clip();

    ctx.fillStyle = this.tickerConfig.textColor;
    ctx.font = `bold ${this.tickerConfig.fontSize}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    const textWidth = ctx.measureText(this.tickerConfig.text).width;
    const cycleWidth = textWidth + 300;

    if (this.tickerOffset < -cycleWidth) {
      this.tickerOffset = width - 150;
    }

    ctx.fillText(this.tickerConfig.text, 150 + this.tickerOffset, tickerY + tickerH / 2 + 1);
    // Draw duplicate for smooth continuous loop
    ctx.fillText(this.tickerConfig.text, 150 + this.tickerOffset + cycleWidth, tickerY + tickerH / 2 + 1);

    ctx.restore();
    ctx.restore();
  }

  // --- STREAMLABS FEATURE: "Show on Stream" Highlighted Chat Comment ---
  private drawHighlightedChatCard(chat: ChatMessage) {
    const { ctx, width, height } = this;
    const cardW = 720;
    const cardH = 110;
    const cardX = (width - cardW) / 2;
    const cardY = height - cardH - 70; // Positioned right above ticker

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 6;

    // Card background
    ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
    this.roundRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    // Platform accent stripe (Facebook = blue, YouTube = red, Twitch = purple)
    const stripeColor =
      chat.platform === 'facebook'
        ? '#1877f2'
        : chat.platform === 'youtube'
          ? '#ff0000'
          : chat.platform === 'twitch'
            ? '#9146ff'
            : '#38bdf8';

    ctx.fillStyle = stripeColor;
    this.roundRect(ctx, cardX, cardY, 12, cardH, [16, 0, 0, 16]);
    ctx.fill();

    // Border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.stroke();

    // Sender Name
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(chat.sender, cardX + 32, cardY + 18);

    // Platform Tag
    ctx.fillStyle = stripeColor;
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(chat.platform.toUpperCase(), cardX + cardW - 110, cardY + 22);

    // Message text
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 20px sans-serif';
    ctx.fillText(chat.message, cardX + 32, cardY + 54);

    ctx.restore();
  }

  // --- STREAMLABS FEATURE: Static Lower-Third Banner ---
  private drawStreamlabsBanner(banner: StreamlabsBanner) {
    const { ctx, height } = this;
    const boxW = 860;
    const boxH = 120;
    const boxX = 80;
    const boxY = height - boxH - 70; // Above ticker

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
    ctx.shadowBlur = 24;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
    this.roundRect(ctx, boxX, boxY, boxW, boxH, 16);
    ctx.fill();

    ctx.fillStyle = '#f59e0b';
    this.roundRect(ctx, boxX, boxY, 14, boxH, [16, 0, 0, 16]);
    ctx.fill();

    ctx.shadowColor = 'transparent';

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(banner.title, boxX + 36, boxY + 22);

    if (banner.subtitle) {
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(banner.subtitle, boxX + 36, boxY + 68);
    }

    ctx.restore();
  }

  // --- League Broadcast Template Source (60 FPS Native Canvas 2D) ---
  private drawImageCover(
    img: HTMLImageElement,
    x: number,
    y: number,
    w: number,
    h: number,
    zoom = 1,
    panX = 0,
    panY = 0
  ) {
    const { ctx } = this;
    const iw = img.naturalWidth || 1920;
    const ih = img.naturalHeight || 1080;
    const iAspect = iw / Math.max(1, ih);
    const tAspect = w / Math.max(1, h);
    let sw = iw;
    let sh = ih;
    let sx = 0;
    let sy = 0;
    if (iAspect > tAspect) {
      sw = ih * tAspect;
      sx = (iw - sw) / 2;
    } else {
      sh = iw / tAspect;
      sy = (ih - sh) / 2;
    }
    if (zoom > 1.001) {
      const zW = sw / zoom;
      const zH = sh / zoom;
      sx += (sw - zW) / 2 + panX * ((sw - zW) / 2);
      sy += (sh - zH) / 2 + panY * ((sh - zH) / 2);
      sw = zW;
      sh = zH;
    }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  private drawImageContain(img: HTMLImageElement, x: number, y: number, w: number, h: number) {
    const { ctx } = this;
    const iw = img.naturalWidth || 1;
    const ih = img.naturalHeight || 1;
    const aspect = iw / Math.max(1, ih);
    let dw = w;
    let dh = dw / aspect;
    if (dh > h) {
      dh = h;
      dw = dh * aspect;
    }
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  private drawCornerBrackets(
    x: number,
    y: number,
    w: number,
    h: number,
    len: number,
    thickness: number,
    color: string
  ) {
    const { ctx } = this;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.lineCap = 'square';
    ctx.beginPath();
    // Top-left
    ctx.moveTo(x, y + len);
    ctx.lineTo(x, y);
    ctx.lineTo(x + len, y);
    // Top-right
    ctx.moveTo(x + w - len, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + len);
    // Bottom-right
    ctx.moveTo(x + w, y + h - len);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + w - len, y + h);
    // Bottom-left
    ctx.moveTo(x + len, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + h - len);
    ctx.stroke();
    ctx.restore();
  }

  private drawLeagueTemplateSource(source: LeagueTemplateSource, timestamp: number) {
    const pack = LEAGUE_PACKS[source.leagueId] || LEAGUE_PACKS.hoopculture;
    switch (source.variant) {
      case 'intro':
        this.drawLeagueIntroTemplate(source, pack, timestamp);
        break;
      case 'intermission':
        this.drawLeagueIntermissionTemplate(source, pack, timestamp);
        break;
      case 'interview':
        this.drawLeagueInterviewTemplate(source, pack, timestamp);
        break;
      case 'live_pip':
        this.drawLeagueLiveChrome(pack, timestamp);
        this.drawLeaguePipBox(source, pack, timestamp, 448, 252);
        break;
      case 'live_pip_small':
        this.drawLeagueLiveChrome(pack, timestamp);
        this.drawLeaguePipBox(source, pack, timestamp, 320, 180);
        break;
      case 'live_nocam':
      default:
        this.drawLeagueLiveChrome(pack, timestamp);
        break;
    }
  }

  private drawLeagueIntroTemplate(
    source: LeagueTemplateSource,
    pack: (typeof LEAGUE_PACKS)[keyof typeof LEAGUE_PACKS],
    timestamp: number
  ) {
    const { ctx, width, height } = this;
    const sb = this.scoreboard;
    const bgImg = this.getOrLoadImage(pack.introBgUrl);

    ctx.save();
    // Base obsidian hardwood fill
    const baseGrad = ctx.createRadialGradient(width / 2, height * 0.42, 120, width / 2, height / 2, width * 0.72);
    baseGrad.addColorStop(0, '#1e110a');
    baseGrad.addColorStop(0.55, '#0d0806');
    baseGrad.addColorStop(1, '#080605');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    // Slow Ken Burns background image
    if (bgImg) {
      const kbZoom = 1.03 + 0.045 * (0.5 + 0.5 * Math.sin(timestamp / 9000));
      const panX = 0.25 * Math.sin(timestamp / 13000);
      const panY = 0.2 * Math.cos(timestamp / 15000);
      ctx.save();
      ctx.globalAlpha = 0.72;
      this.drawImageCover(bgImg, 0, 0, width, height, kbZoom, panX, panY);
      ctx.restore();
    }

    // Dark cinematic vignette
    const vig = ctx.createRadialGradient(width / 2, height * 0.45, height * 0.22, width / 2, height / 2, width * 0.68);
    vig.addColorStop(0, 'rgba(8, 6, 5, 0.28)');
    vig.addColorStop(0.65, 'rgba(8, 6, 5, 0.62)');
    vig.addColorStop(1, 'rgba(4, 3, 2, 0.90)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    // Subtle rising golden embers (deterministic phase from timestamp)
    const emberCount = this.lowCpuMode ? 10 : 24;
    for (let i = 0; i < emberCount; i++) {
      const seed = (i * 9301 + 49297) % 233280;
      const rx = seed / 233280;
      const speed = 28 + (i % 5) * 12;
      const prog = ((timestamp / 1000) * (speed / height) + (i * 0.137)) % 1;
      const ex = rx * width + Math.sin(timestamp / 1800 + i * 2.1) * 26;
      const ey = height * (1.02 - prog * 1.06);
      const er = 1.6 + (i % 4) * 0.9;
      const alpha = Math.sin(prog * Math.PI) * (0.28 + (i % 3) * 0.16);
      ctx.fillStyle = i % 3 === 0 ? `rgba(232, 67, 10, ${alpha})` : `rgba(251, 191, 36, ${alpha})`;
      ctx.beginPath();
      ctx.arc(ex, ey, er, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4px Fire -> Gold top hairline
    const topLine = ctx.createLinearGradient(0, 0, width, 0);
    topLine.addColorStop(0, pack.primary);
    topLine.addColorStop(0.5, pack.accent);
    topLine.addColorStop(1, pack.primary);
    ctx.fillStyle = topLine;
    ctx.fillRect(0, 0, width, 4);

    // Top-center pulsing status pill
    const pillW = pack.isSoloBrand ? 380 : 320;
    const pillH = 48;
    const pillX = (width - pillW) / 2;
    const pillY = 84;
    ctx.fillStyle = 'rgba(8, 6, 5, 0.86)';
    this.roundRect(ctx, pillX, pillY, pillW, pillH, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const pulse = 0.55 + 0.45 * Math.sin(timestamp / 280);
    ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
    ctx.beginPath();
    ctx.arc(pillX + 34, pillY + pillH / 2, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = "900 18px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LIVE  •  GOING LIVE', width / 2 + 12, pillY + pillH / 2 + 1);

    // Eyebrow rule
    const eyebrowY = 185;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 290, eyebrowY);
    ctx.lineTo(width / 2 - 140, eyebrowY);
    ctx.moveTo(width / 2 + 140, eyebrowY);
    ctx.lineTo(width / 2 + 290, eyebrowY);
    ctx.stroke();

    ctx.fillStyle = pack.accent;
    ctx.font = "800 19px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText(pack.eyebrow.toUpperCase(), width / 2, eyebrowY + 1);

    // Hero crest lockup
    const lockupY = 395;
    const aura = ctx.createRadialGradient(width / 2, lockupY, 40, width / 2, lockupY, 440);
    aura.addColorStop(0, 'rgba(251, 191, 36, 0.24)');
    aura.addColorStop(0.45, 'rgba(232, 67, 10, 0.12)');
    aura.addColorStop(1, 'rgba(8, 6, 5, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(width / 2 - 480, lockupY - 240, 960, 480);

    const leagueLogo = this.getOrLoadImage(pack.logoUrl);
    const hcLogo = this.getOrLoadImage(pack.hcLogoUrl);
    const ezjLogo = this.getOrLoadImage(pack.ezjLogoUrl);

    if (pack.isSoloBrand) {
      // Clean 2-logo hero lockup: Hoop Culture × 3ZJ (zero extra seals or duplicate logos)
      if (leagueLogo) {
        this.drawImageContain(leagueLogo, width / 2 - 395, lockupY - 145, 360, 290);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.font = "900 72px 'Barlow Condensed', sans-serif";
        ctx.fillText(pack.name.toUpperCase(), width / 2 - 215, lockupY);
      }
      ctx.fillStyle = pack.accent;
      ctx.font = "900 54px 'Barlow Condensed', sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText('×', width / 2, lockupY);
      if (ezjLogo) {
        this.drawImageContain(ezjLogo, width / 2 + 65, lockupY - 135, 270, 270);
      }

      // Clean headline + animated progress bar
      const rawHeadline = (source.headline || '').trim().toUpperCase();
      const headline =
        !rawHeadline ||
        rawHeadline === 'GOING LIVE' ||
        rawHeadline === 'PODCAST STARTING SOON' ||
        rawHeadline === 'BROADCAST STARTING SOON'
          ? 'GAME STARTING SOON'
          : rawHeadline;
      ctx.fillStyle = '#ffffff';
      ctx.font = "900 54px 'Barlow Condensed', sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (!this.lowCpuMode) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 18;
      }
      ctx.fillText(headline, width / 2, 610);
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      const progW = 520;
      const progH = 6;
      const progX = (width - progW) / 2;
      const progY = 662;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      this.roundRect(ctx, progX, progY, progW, progH, 3);
      ctx.fill();
      const segW = 190;
      const slide = (0.5 + 0.5 * Math.sin(timestamp / 1400)) * (progW - segW);
      const progGrad = ctx.createLinearGradient(progX + slide, progY, progX + slide + segW, progY);
      progGrad.addColorStop(0, pack.primary);
      progGrad.addColorStop(0.5, pack.accent);
      progGrad.addColorStop(1, pack.primary);
      ctx.fillStyle = progGrad;
      this.roundRect(ctx, progX + slide, progY, segW, progH, 3);
      ctx.fill();
    } else {
      // Collab 3-crest lockup: League Logo × HC Logo × 3ZJ Seal
      if (leagueLogo) {
        this.drawImageContain(leagueLogo, width / 2 - 470, lockupY - 135, 260, 260);
      }
      ctx.fillStyle = pack.accent;
      ctx.font = "900 48px 'Barlow Condensed', sans-serif";
      ctx.fillText('×', width / 2 - 165, lockupY);
      if (hcLogo) {
        this.drawImageContain(hcLogo, width / 2 - 125, lockupY - 130, 250, 250);
      }
      ctx.fillStyle = pack.accent;
      ctx.font = "900 48px 'Barlow Condensed', sans-serif";
      ctx.fillText('×', width / 2 + 165, lockupY);
      if (ezjLogo) {
        this.drawImageContain(ezjLogo, width / 2 + 210, lockupY - 115, 220, 220);
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = "900 40px 'Barlow Condensed', sans-serif";
      ctx.fillText(pack.bugTag.toUpperCase(), width / 2, 588);

      const rawHeadline = (source.headline || '').trim().toUpperCase();
      const headline =
        !rawHeadline ||
        rawHeadline === 'GOING LIVE' ||
        rawHeadline === 'PODCAST STARTING SOON' ||
        rawHeadline === 'BROADCAST STARTING SOON'
          ? 'GAME STARTING SOON'
          : rawHeadline;
      ctx.fillStyle = pack.accent;
      ctx.font = "800 28px 'Barlow Condensed', sans-serif";
      ctx.fillText(headline, width / 2, 636);

      const progW = 460;
      const progH = 5;
      const progX = (width - progW) / 2;
      const progY = 674;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      this.roundRect(ctx, progX, progY, progW, progH, 2.5);
      ctx.fill();
      const segW = 160;
      const slide = (0.5 + 0.5 * Math.sin(timestamp / 1400)) * (progW - segW);
      const progGrad = ctx.createLinearGradient(progX + slide, progY, progX + slide + segW, progY);
      progGrad.addColorStop(0, pack.primary);
      progGrad.addColorStop(0.5, pack.accent);
      progGrad.addColorStop(1, pack.primary);
      ctx.fillStyle = progGrad;
      this.roundRect(ctx, progX + slide, progY, segW, progH, 2.5);
      ctx.fill();
    }

    // Live Matchup Bar at bottom
    const barW = 1180;
    const barH = 148;
    const barX = (width - barW) / 2;
    const barY = 790;

    if (!this.lowCpuMode) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 10;
    }
    ctx.fillStyle = 'rgba(8, 6, 5, 0.90)';
    this.roundRect(ctx, barX, barY, barW, barH, 16);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 2;
    this.roundRect(ctx, barX, barY, barW, barH, 16);
    ctx.stroke();

    // Top Fire -> Gold accent bar on matchup card
    const barGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
    barGrad.addColorStop(0, pack.primary);
    barGrad.addColorStop(0.5, pack.accent);
    barGrad.addColorStop(1, pack.primary);
    ctx.fillStyle = barGrad;
    ctx.fillRect(barX + 18, barY, barW - 36, 4);

    const awayName = (sb.awayName || sb.awayTeam || 'AWAY TEAM').toUpperCase();
    const homeName = (sb.homeName || sb.homeTeam || 'HOME TEAM').toUpperCase();
    const awayColor = sb.awayColor || '#c8102e';
    const homeColor = sb.homeColor || '#f5c842';

    // Away team color tab + name
    ctx.fillStyle = awayColor;
    this.roundRect(ctx, barX + 34, barY + 34, 8, 52, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 42px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(awayName, width / 2 - 78, barY + 60, 460);

    // Center VS pill
    ctx.fillStyle = pack.primary;
    this.roundRect(ctx, width / 2 - 48, barY + 34, 96, 52, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 28px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText('VS', width / 2, barY + 61);

    // Home team name + color tab
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 42px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'left';
    ctx.fillText(homeName, width / 2 + 78, barY + 60, 460);
    ctx.fillStyle = homeColor;
    this.roundRect(ctx, barX + barW - 42, barY + 34, 8, 52, 4);
    ctx.fill();

    // Venue / Broadcast subtitle line
    const venueTxt = (sb.rp2Value ?? sb.venue ?? '').trim();
    const bcTxt = (sb.rp1Value ?? sb.broadcast ?? '').trim();
    const subParts: string[] = [];
    if (venueTxt && venueTxt !== '—' && venueTxt !== '-') subParts.push(venueTxt.toUpperCase());
    if (bcTxt && bcTxt !== '—' && bcTxt !== '-') subParts.push(bcTxt.toUpperCase());
    const subLine = subParts.length > 0 ? subParts.join('   •   ') : `${pack.name.toUpperCase()} BROADCAST NETWORK`;

    ctx.fillStyle = pack.accent;
    ctx.font = "800 18px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText(subLine, width / 2, barY + 116, barW - 80);

    ctx.restore();
  }

  private drawLeagueIntermissionTemplate(
    source: LeagueTemplateSource,
    pack: (typeof LEAGUE_PACKS)[keyof typeof LEAGUE_PACKS],
    timestamp: number
  ) {
    const { ctx, width, height } = this;
    const sb = this.scoreboard;
    const bgImg = this.getOrLoadImage(pack.intermissionBgUrl);

    // Cutout live camera rectangle: (48, 204, 1180, 664)
    const cutX = 48;
    const cutY = 204;
    const cutW = 1180;
    const cutH = 664;

    ctx.save();
    // Clip strictly OUTSIDE the cutout using even-odd fill rule (never covers live camera inside!)
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.rect(cutX, cutY, cutW, cutH);
    ctx.clip('evenodd');

    ctx.fillStyle = '#080605';
    ctx.fillRect(0, 0, width, height);
    if (bgImg) {
      ctx.save();
      ctx.globalAlpha = 0.78;
      this.drawImageCover(bgImg, 0, 0, width, height, 1.02);
      ctx.restore();
    }
    const dimGrad = ctx.createLinearGradient(0, 0, 0, height);
    dimGrad.addColorStop(0, 'rgba(8, 6, 5, 0.76)');
    dimGrad.addColorStop(0.5, 'rgba(8, 6, 5, 0.62)');
    dimGrad.addColorStop(1, 'rgba(8, 6, 5, 0.86)');
    ctx.fillStyle = dimGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    ctx.save();
    // 4px Fire -> Gold top hairline
    const topLine = ctx.createLinearGradient(0, 0, width, 0);
    topLine.addColorStop(0, pack.primary);
    topLine.addColorStop(0.5, pack.accent);
    topLine.addColorStop(1, pack.primary);
    ctx.fillStyle = topLine;
    ctx.fillRect(0, 0, width, 4);

    // Top 112px Broadcast Header Bar
    ctx.fillStyle = 'rgba(8, 6, 5, 0.90)';
    ctx.fillRect(0, 4, width, 108);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.fillRect(0, 111, width, 1.5);

    const leagueLogo = this.getOrLoadImage(pack.logoUrl);
    const hcLogo = this.getOrLoadImage(pack.hcLogoUrl);
    const ezjLogo = this.getOrLoadImage(pack.ezjLogoUrl);

    let brandX = 48;
    if (pack.isSoloBrand) {
      if (leagueLogo) {
        this.drawImageContain(leagueLogo, brandX, 20, 76, 76);
        brandX += 92;
      }
    } else {
      if (leagueLogo) {
        this.drawImageContain(leagueLogo, brandX, 22, 72, 72);
        brandX += 84;
      }
      ctx.fillStyle = pack.accent;
      ctx.font = "900 24px 'Barlow Condensed', sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('×', brandX + 6, 58);
      brandX += 22;
      if (hcLogo) {
        this.drawImageContain(hcLogo, brandX, 22, 72, 72);
        brandX += 88;
      }
    }

    ctx.fillStyle = pack.accent;
    ctx.font = "800 13px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(pack.eyebrow.toUpperCase(), brandX, 41);
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 32px 'Barlow Condensed', sans-serif";
    ctx.fillText(pack.bugTag.toUpperCase(), brandX, 70);

    // Header Right: Live Intermission Badge
    const pulse = 0.55 + 0.45 * Math.sin(timestamp / 280);
    const hdrBadgeW = 248;
    const hdrBadgeX = width - hdrBadgeW - 48;
    ctx.fillStyle = 'rgba(232, 67, 10, 0.18)';
    this.roundRect(ctx, hdrBadgeX, 34, hdrBadgeW, 48, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 67, 10, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
    ctx.beginPath();
    ctx.arc(hdrBadgeX + 26, 58, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 20px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText((source.headline || 'INTERMISSION').toUpperCase(), hdrBadgeX + hdrBadgeW / 2 + 12, 59);

    // Gold Metallic Frame around the 1180x664 camera cutout
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(cutX - 1.5, cutY - 1.5, cutW + 3, cutH + 3);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cutX - 6, cutY - 6, cutW + 12, cutH + 12);
    this.drawCornerBrackets(cutX - 9, cutY - 9, cutW + 18, cutH + 18, 28, 4, pack.primary);

    // Subtle animated rim shimmer along top of cutout frame
    const sweepPos = ((timestamp / 2600) % 1) * cutW;
    const rimGrad = ctx.createLinearGradient(cutX + sweepPos - 140, cutY, cutX + sweepPos + 140, cutY);
    rimGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
    rimGrad.addColorStop(0.5, '#ffe8a3');
    rimGrad.addColorStop(1, 'rgba(232, 67, 10, 0)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(cutX, cutY - 3, cutW, 3);

    // Small tab strictly above cutout so it doesn't obscure camera
    ctx.fillStyle = pack.primary;
    this.roundRect(ctx, cutX, cutY - 36, 178, 30, [8, 8, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 14px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText('COURTSIDE LIVE FEED', cutX + 89, cutY - 20);

    // Right Info Panel (x: 1264, y: 204, w: 608, h: 664)
    const pX = 1264;
    const pY = 204;
    const pW = 608;
    const pH = 664;

    ctx.fillStyle = 'rgba(8, 6, 5, 0.92)';
    this.roundRect(ctx, pX, pY, pW, pH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 2;
    this.roundRect(ctx, pX, pY, pW, pH, 16);
    ctx.stroke();

    // Top Fire -> Gold bar on right panel
    const pBar = ctx.createLinearGradient(pX, pY, pX + pW, pY);
    pBar.addColorStop(0, pack.primary);
    pBar.addColorStop(0.5, pack.accent);
    pBar.addColorStop(1, pack.primary);
    ctx.fillStyle = pBar;
    ctx.fillRect(pX + 16, pY, pW - 32, 5);

    // Title
    ctx.fillStyle = pack.accent;
    ctx.font = "900 18px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText('GAME UPDATE', pX + pW / 2, pY + 54);
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 50px 'Barlow Condensed', sans-serif";
    ctx.fillText((source.headline || 'INTERMISSION').toUpperCase(), pX + pW / 2, pY + 104);

    // Divider
    ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.fillRect(pX + 48, pY + 142, pW - 96, 1.5);

    // Quarter & Clock Pill
    const qLabel = this.formatOverlayPeriod(sb.quarter ?? sb.period);
    const clkLabel = this.formatOverlayClock(sb);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    this.roundRect(ctx, pX + 144, pY + 174, pW - 288, 54, 27);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 28px 'Barlow Condensed', sans-serif";
    ctx.fillText(`${qLabel}   •   ${clkLabel}`, pX + pW / 2, pY + 202);

    // Away vs Home Live Scoreboard Cards
    const awayColor = sb.awayColor || '#c8102e';
    const homeColor = sb.homeColor || '#f5c842';
    const awayName = (sb.awayAbbr || sb.awayName || sb.awayTeam || 'AWAY').toUpperCase();
    const homeName = (sb.homeAbbr || sb.homeName || sb.homeTeam || 'HOME').toUpperCase();

    const rowY = pY + 266;
    const rowH = 104;
    // Away row
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    this.roundRect(ctx, pX + 38, rowY, pW - 76, rowH, 12);
    ctx.fill();
    ctx.fillStyle = awayColor;
    this.roundRect(ctx, pX + 38, rowY, 10, rowH, [12, 0, 0, 12]);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 32px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'left';
    ctx.fillText(awayName, pX + 70, rowY + rowH / 2 + 2, 310);
    ctx.fillStyle = '#ffe8a3';
    ctx.font = "700 66px 'Teko', 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'right';
    ctx.fillText(`${sb.awayScore}`, pX + pW - 64, rowY + rowH / 2 + 6);

    // Home row
    const row2Y = rowY + rowH + 22;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    this.roundRect(ctx, pX + 38, row2Y, pW - 76, rowH, 12);
    ctx.fill();
    ctx.fillStyle = homeColor;
    this.roundRect(ctx, pX + 38, row2Y, 10, rowH, [12, 0, 0, 12]);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 32px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'left';
    ctx.fillText(homeName, pX + 70, row2Y + rowH / 2 + 2, 310);
    ctx.fillStyle = '#ffe8a3';
    ctx.font = "700 66px 'Teko', 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'right';
    ctx.fillText(`${sb.homeScore}`, pX + pW - 64, row2Y + rowH / 2 + 6);

    // Venue / Broadcast line
    const venueTxt = (sb.rp2Value ?? sb.venue ?? '').trim();
    const bcTxt = (sb.rp1Value ?? sb.broadcast ?? '').trim();
    const metaParts: string[] = [];
    if (venueTxt && venueTxt !== '—' && venueTxt !== '-') metaParts.push(venueTxt.toUpperCase());
    if (bcTxt && bcTxt !== '—' && bcTxt !== '-') metaParts.push(bcTxt.toUpperCase());

    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = "800 18px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText(
      metaParts.length > 0 ? metaParts.join('  •  ') : 'HOOP CULTURE BROADCAST',
      pX + pW / 2,
      pY + 542,
      pW - 80
    );

    // Bottom HOOP CULTURE LIVE badge
    const badgeW = 300;
    const badgeH = 44;
    const badgeX = pX + (pW - badgeW) / 2;
    const badgeY = pY + 586;
    ctx.fillStyle = pack.primary;
    this.roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 20px 'Barlow Condensed', sans-serif";
    ctx.fillText('HOOP CULTURE LIVE', pX + pW / 2, badgeY + badgeH / 2 + 1);

    if (ezjLogo) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      this.drawImageContain(ezjLogo, pX + pW - 76, pY + pH - 68, 48, 48);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawLeagueInterviewTemplate(
    source: LeagueTemplateSource,
    pack: (typeof LEAGUE_PACKS)[keyof typeof LEAGUE_PACKS],
    timestamp: number
  ) {
    const { ctx, width, height } = this;
    const sb = this.scoreboard;
    ctx.save();

    // Top 3px Fire -> Gold hairline
    const topLine = ctx.createLinearGradient(0, 0, width, 0);
    topLine.addColorStop(0, pack.primary);
    topLine.addColorStop(0.5, pack.accent);
    topLine.addColorStop(1, pack.primary);
    ctx.fillStyle = topLine;
    ctx.fillRect(0, 0, width, 3);

    // Subtle bottom scrim for crisp lower-third legibility over gym lighting
    const scrim = ctx.createLinearGradient(0, height - 260, 0, height);
    scrim.addColorStop(0, 'rgba(8, 6, 5, 0)');
    scrim.addColorStop(1, 'rgba(8, 6, 5, 0.72)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, height - 260, width, 260);

    // Compact Top-Left Interview Broadcast Bug (matches Live Game chrome)
    const bugX = 22;
    const bugY = 18;
    const bugH = 44;
    const leagueLogo = this.getOrLoadImage(pack.logoUrl);
    const hcLogo = this.getOrLoadImage(pack.hcLogoUrl);
    const ezjLogo = this.getOrLoadImage(pack.ezjLogoUrl);
    const logoZoneW = pack.isSoloBrand ? 36 : 72;
    const eyebrowText = (source.headline || 'INTERMISSION INTERVIEW').toUpperCase();
    const bugTagText = pack.bugTag.toUpperCase();

    ctx.font = "800 9.5px 'Barlow Condensed', sans-serif";
    const eyebrowW = ctx.measureText(eyebrowText).width;
    ctx.font = "900 16px 'Barlow Condensed', sans-serif";
    const bugTagW = ctx.measureText(bugTagText).width;
    const bugW = 10 + 48 + 8 + logoZoneW + Math.max(eyebrowW, bugTagW) + 16;

    ctx.fillStyle = 'rgba(10, 7, 6, 0.86)';
    this.roundRect(ctx, bugX, bugY, bugW, bugH, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.52)';
    ctx.lineWidth = 1.25;
    this.roundRect(ctx, bugX, bugY, bugW, bugH, 8);
    ctx.stroke();

    ctx.fillStyle = pack.primary;
    this.roundRect(ctx, bugX, bugY, 4, bugH, [8, 0, 0, 8]);
    ctx.fill();

    // Compact pulsing red LIVE badge
    const pulse = 0.55 + 0.45 * Math.sin(timestamp / 260);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.92)';
    this.roundRect(ctx, bugX + 10, bugY + 11, 48, 22, 5);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 255, 255, ${0.7 + 0.3 * pulse})`;
    ctx.beginPath();
    ctx.arc(bugX + 20, bugY + 22, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 12px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('LIVE', bugX + 28, bugY + 22.5);

    let curX = bugX + 66;
    if (pack.isSoloBrand) {
      if (leagueLogo) {
        this.drawImageContain(leagueLogo, curX, bugY + 8, 28, 28);
      }
      curX += 36;
    } else {
      if (leagueLogo) {
        this.drawImageContain(leagueLogo, curX, bugY + 9, 26, 26);
      }
      ctx.fillStyle = pack.accent;
      ctx.font = "900 14px 'Barlow Condensed', sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText('×', curX + 32, bugY + 22.5);
      if (hcLogo) {
        this.drawImageContain(hcLogo, curX + 38, bugY + 9, 26, 26);
      }
      curX += 72;
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = pack.accent;
    ctx.font = "800 9.5px 'Barlow Condensed', sans-serif";
    ctx.fillText(eyebrowText, curX, bugY + 15);
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 16px 'Barlow Condensed', sans-serif";
    ctx.fillText(bugTagText, curX, bugY + 31);

    // Top-Right Dynamic Non-Overlapping Live Score Pill
    const awayCode = this.formatShortTeamCode(sb.awayAbbr, sb.awayName || sb.awayTeam, 'AWY');
    const homeCode = this.formatShortTeamCode(sb.homeAbbr, sb.homeName || sb.homeTeam, 'HME');
    const awayScoreStr = String(Number.isFinite(sb.awayScore) ? sb.awayScore : 0);
    const homeScoreStr = String(Number.isFinite(sb.homeScore) ? sb.homeScore : 0);
    const awayColor = sb.awayColor || '#c8102e';
    const homeColor = sb.homeColor || '#f5c842';
    const periodLabel = sb.periodDisabled
      ? ''
      : `${sb.period && sb.period > 4 ? `OT${sb.period - 4}` : `Q${sb.period || 1}`}  ${sb.gameClock || '10:00'}`;

    const spH = 44;
    const spY = 18;
    const spPadL = 16;
    const spPadR = 18;
    const dotSize = 10;

    ctx.font = "800 17px 'Barlow Condensed', sans-serif";
    const awayCodeW = ctx.measureText(awayCode).width;
    const homeCodeW = ctx.measureText(homeCode).width;
    const dashW = ctx.measureText('–').width;
    ctx.font = "900 22px 'Barlow Condensed', sans-serif";
    const awayScoreW = ctx.measureText(awayScoreStr).width;
    const homeScoreW = ctx.measureText(homeScoreStr).width;
    let periodW = 0;
    if (periodLabel) {
      ctx.font = "800 16px 'Barlow Condensed', sans-serif";
      periodW = ctx.measureText(periodLabel).width;
    }

    const spW =
      spPadL +
      dotSize +
      8 +
      awayCodeW +
      12 +
      awayScoreW +
      10 +
      dashW +
      10 +
      homeScoreW +
      12 +
      homeCodeW +
      8 +
      dotSize +
      (periodLabel ? 14 + 1 + 14 + periodW : 0) +
      spPadR;
    const spX = width - spW - 22;
    const spCy = spY + spH / 2;

    ctx.fillStyle = 'rgba(10, 7, 6, 0.88)';
    this.roundRect(ctx, spX, spY, spW, spH, 22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.52)';
    ctx.lineWidth = 1.25;
    this.roundRect(ctx, spX, spY, spW, spH, 22);
    ctx.stroke();

    let cx = spX + spPadL;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    // Away dot
    ctx.fillStyle = awayColor;
    ctx.beginPath();
    ctx.arc(cx + dotSize / 2, spCy, dotSize / 2, 0, Math.PI * 2);
    ctx.fill();
    cx += dotSize + 8;

    // Away code
    ctx.fillStyle = '#e5e7eb';
    ctx.font = "800 17px 'Barlow Condensed', sans-serif";
    ctx.fillText(awayCode, cx, spCy + 0.5);
    cx += awayCodeW + 12;

    // Away score
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 22px 'Barlow Condensed', sans-serif";
    ctx.fillText(awayScoreStr, cx, spCy + 0.5);
    cx += awayScoreW + 10;

    // Dash
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.font = "800 17px 'Barlow Condensed', sans-serif";
    ctx.fillText('–', cx, spCy + 0.5);
    cx += dashW + 10;

    // Home score
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 22px 'Barlow Condensed', sans-serif";
    ctx.fillText(homeScoreStr, cx, spCy + 0.5);
    cx += homeScoreW + 12;

    // Home code
    ctx.fillStyle = '#e5e7eb';
    ctx.font = "800 17px 'Barlow Condensed', sans-serif";
    ctx.fillText(homeCode, cx, spCy + 0.5);
    cx += homeCodeW + 8;

    // Home dot
    ctx.fillStyle = homeColor;
    ctx.beginPath();
    ctx.arc(cx + dotSize / 2, spCy, dotSize / 2, 0, Math.PI * 2);
    ctx.fill();
    cx += dotSize;

    if (periodLabel) {
      cx += 14;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, spY + 11);
      ctx.lineTo(cx, spY + spH - 11);
      ctx.stroke();
      cx += 1 + 14;

      ctx.fillStyle = pack.accent;
      ctx.font = "800 16px 'Barlow Condensed', sans-serif";
      ctx.fillText(periodLabel, cx, spCy + 0.5);
    }

    // Bottom Courtside Interview Lower-Third Bar
    const ltX = 48;
    const ltY = 896;
    const ltW = width - 96;
    const ltH = 136;

    if (!this.lowCpuMode) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 8;
    }
    ctx.fillStyle = 'rgba(10, 7, 6, 0.88)';
    this.roundRect(ctx, ltX, ltY, ltW, ltH, 14);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
    ctx.lineWidth = 2;
    this.roundRect(ctx, ltX, ltY, ltW, ltH, 14);
    ctx.stroke();

    // Left 5px Fire Orange stripe + top accent hairline
    ctx.fillStyle = pack.primary;
    this.roundRect(ctx, ltX, ltY, 6, ltH, [14, 0, 0, 14]);
    ctx.fill();
    const ltLine = ctx.createLinearGradient(ltX, ltY, ltX + ltW, ltY);
    ltLine.addColorStop(0, pack.primary);
    ltLine.addColorStop(0.5, pack.accent);
    ltLine.addColorStop(1, pack.primary);
    ctx.fillStyle = ltLine;
    ctx.fillRect(ltX + 20, ltY, ltW - 40, 3);

    // Eyebrow badge
    ctx.fillStyle = `rgba(239, 68, 68, ${0.55 + 0.45 * pulse})`;
    ctx.beginPath();
    ctx.arc(ltX + 42, ltY + 34, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pack.accent;
    ctx.font = "800 18px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const isRemoteGuestOnAir = this.guestDisplayMode !== 'off' && Boolean(this.guestName);
    const eyebrowLine = isRemoteGuestOnAir
      ? this.guestDisplayMode === 'split'
        ? 'LIVE SPLIT INTERVIEW  •  HOST + REMOTE GUEST'
        : 'REMOTE COURTSIDE INTERVIEW  •  LIVE WEBRTC'
      : 'COURTSIDE INTERVIEW  •  FRONT CAM';
    ctx.fillText(eyebrowLine, ltX + 58, ltY + 35);

    // Main title
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 42px 'Barlow Condensed', sans-serif";
    ctx.fillText(
      isRemoteGuestOnAir ? this.guestName.toUpperCase() : 'INTERMISSION GUEST INTERVIEW',
      ltX + 34,
      ltY + 76,
      ltW - 320
    );

    // Live Matchup / Venue subtitle
    const awayName = (sb.awayName || sb.awayTeam || 'AWAY').toUpperCase();
    const homeName = (sb.homeName || sb.homeTeam || 'HOME').toUpperCase();
    const venueTxt = (sb.rp2Value ?? sb.venue ?? '').trim();
    const bcTxt = (sb.rp1Value ?? sb.broadcast ?? '').trim();
    const subParts: string[] = [];
    if (isRemoteGuestOnAir && this.guestRole.trim()) {
      subParts.push(this.guestRole.trim().toUpperCase());
    }
    subParts.push(`${awayName} VS ${homeName}`);
    if (venueTxt && venueTxt !== '—' && venueTxt !== '-') subParts.push(venueTxt.toUpperCase());
    if (bcTxt && bcTxt !== '—' && bcTxt !== '-') subParts.push(bcTxt.toUpperCase());
    ctx.fillStyle = 'rgba(229, 231, 235, 0.85)';
    ctx.font = "700 19px 'Barlow Condensed', sans-serif";
    ctx.fillText(subParts.join('   •   '), ltX + 34, ltY + 112, ltW - 320);

    // Right side logos inside lower-third bar
    const logoRightX = ltX + ltW - 34;
    if (ezjLogo) {
      this.drawImageContain(ezjLogo, logoRightX - 84, ltY + 26, 84, 84);
    }
    if (leagueLogo) {
      this.drawImageContain(leagueLogo, logoRightX - 208, ltY + 22, 108, 92);
    }

    ctx.restore();
  }

  private drawLeagueLiveChrome(
    pack: (typeof LEAGUE_PACKS)[keyof typeof LEAGUE_PACKS],
    timestamp: number
  ) {
    const { ctx, width } = this;
    ctx.save();

    // Top 2px Fire -> Gold hairline
    const topLine = ctx.createLinearGradient(0, 0, width, 0);
    topLine.addColorStop(0, pack.primary);
    topLine.addColorStop(0.5, pack.accent);
    topLine.addColorStop(1, pack.primary);
    ctx.fillStyle = topLine;
    ctx.fillRect(0, 0, width, 2);

    // Compact Top-Left Broadcast Bug (clean, unobtrusive corner badge)
    const bugX = 22;
    const bugY = 18;
    const bugH = 44;
    const logoZoneW = pack.isSoloBrand ? 36 : 72;
    const eyebrowText = pack.eyebrow.toUpperCase();
    const bugTagText = pack.bugTag.toUpperCase();

    ctx.font = "800 9.5px 'Barlow Condensed', sans-serif";
    const eyebrowW = ctx.measureText(eyebrowText).width;
    ctx.font = "900 16px 'Barlow Condensed', sans-serif";
    const tagW = ctx.measureText(bugTagText).width;
    const bugW = 10 + 48 + 8 + logoZoneW + Math.max(eyebrowW, tagW) + 16;

    if (!this.lowCpuMode) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 3;
    }
    ctx.fillStyle = 'rgba(8, 6, 5, 0.86)';
    this.roundRect(ctx, bugX, bugY, bugW, bugH, 8);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    // Gold border
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.52)';
    ctx.lineWidth = 1.25;
    this.roundRect(ctx, bugX, bugY, bugW, bugH, 8);
    ctx.stroke();

    // 4px Fire Orange left stripe
    ctx.fillStyle = pack.primary;
    this.roundRect(ctx, bugX, bugY, 4, bugH, [8, 0, 0, 8]);
    ctx.fill();

    // Compact pulsing LIVE badge
    const pulse = 0.55 + 0.45 * Math.sin(timestamp / 260);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.92)';
    this.roundRect(ctx, bugX + 10, bugY + 11, 48, 22, 5);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 255, 255, ${0.7 + 0.3 * pulse})`;
    ctx.beginPath();
    ctx.arc(bugX + 20, bugY + 22, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 12px 'Barlow Condensed', sans-serif";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('LIVE', bugX + 28, bugY + 22.5);

    // Logos
    const leagueLogo = this.getOrLoadImage(pack.logoUrl);
    const hcLogo = this.getOrLoadImage(pack.hcLogoUrl);
    let curX = bugX + 66;
    if (pack.isSoloBrand) {
      if (leagueLogo) {
        this.drawImageContain(leagueLogo, curX, bugY + 8, 28, 28);
      }
      curX += 36;
    } else {
      if (leagueLogo) {
        this.drawImageContain(leagueLogo, curX, bugY + 9, 26, 26);
      }
      ctx.fillStyle = pack.accent;
      ctx.font = "900 14px 'Barlow Condensed', sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText('×', curX + 32, bugY + 22.5);
      if (hcLogo) {
        this.drawImageContain(hcLogo, curX + 38, bugY + 9, 26, 26);
      }
      curX += 72;
    }

    // Eyebrow + Bug Tag
    ctx.textAlign = 'left';
    ctx.fillStyle = pack.accent;
    ctx.font = "800 9.5px 'Barlow Condensed', sans-serif";
    ctx.fillText(eyebrowText, curX, bugY + 15);
    ctx.fillStyle = '#ffffff';
    ctx.font = "900 16px 'Barlow Condensed', sans-serif";
    ctx.fillText(bugTagText, curX, bugY + 31);

    ctx.restore();
  }

  private drawGuestNameTag(label: string, x: number, y: number, accentHex: string) {
    const { ctx } = this;
    ctx.save();
    ctx.font = "900 14px 'Barlow Condensed', sans-serif";
    const textW = Math.min(260, ctx.measureText(label).width);
    const w = textW + 28;
    const h = 24;
    ctx.fillStyle = 'rgba(8, 6, 5, 0.84)';
    this.roundRect(ctx, x, y, w, h, 6);
    ctx.fill();
    ctx.fillStyle = accentHex;
    this.roundRect(ctx, x, y, 4, h, [6, 0, 0, 6]);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 12, y + h / 2 + 0.5, 250);
    ctx.restore();
  }

  private formatShortTeamCode(abbr?: string, name?: string, fallback: string = 'TM'): string {
    const raw = (abbr || name || fallback).trim().replace(/\s+/g, ' ');
    if (!raw) return fallback;
    if (raw.length <= 4) return raw.toUpperCase();
    const firstWord = raw.split(' ')[0].replace(/[^A-Za-z0-9]/g, '');
    return (firstWord.slice(0, 3) || raw.slice(0, 3)).toUpperCase();
  }

  private drawLeaguePipBox(
    source: LeagueTemplateSource,
    pack: (typeof LEAGUE_PACKS)[keyof typeof LEAGUE_PACKS],
    timestamp: number,
    pipW: number,
    pipH: number
  ) {
    const { ctx, width, height } = this;
    const isSmall = pipW <= 360;
    const pipX = width - pipW - 36;
    const pipY = height - pipH - 36;
    const radius = 10;

    ctx.save();
    // Outer drop shadow
    if (!this.lowCpuMode) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.82)';
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 8;
    }
    ctx.fillStyle = '#080605';
    this.roundRect(ctx, pipX, pipY, pipW, pipH, radius);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    // Video / Standby interior clipped to rounded rect
    ctx.save();
    this.roundRect(ctx, pipX, pipY, pipW, pipH, radius);
    ctx.clip();

    const hasScreenShare =
      this.screenShareElement &&
      (this.screenShareElement.videoWidth > 0 || this.screenShareElement.readyState >= 2);
    const hasCamera =
      this.videoElement &&
      (this.videoElement.videoWidth > 0 || this.videoElement.readyState >= 2);

    if (hasScreenShare && this.screenShareElement) {
      this.drawVideoAspectFit(this.screenShareElement, pipX, pipY, pipW, pipH, 'cover');
    } else if (hasCamera && this.videoElement) {
      // Zoomed & centered courtside cam fallback inside PiP
      const vW = this.videoElement.videoWidth || 1920;
      const vH = this.videoElement.videoHeight || 1080;
      const tAspect = pipW / pipH;
      const vAspect = vW / Math.max(1, vH);
      let sw = vW;
      let sh = vH;
      if (vAspect > tAspect) {
        sw = vH * tAspect;
      } else {
        sh = vW / tAspect;
      }
      const zoom = 1.22;
      sw /= zoom;
      sh /= zoom;
      const sx = (vW - sw) / 2;
      const sy = (vH - sh) / 2;
      ctx.drawImage(this.videoElement, sx, sy, sw, sh, pipX, pipY, pipW, pipH);
    } else {
      // Branded COURTSIDE CAM standby card
      const sbGrad = ctx.createRadialGradient(
        pipX + pipW / 2,
        pipY + pipH / 2,
        18,
        pipX + pipW / 2,
        pipY + pipH / 2,
        pipW * 0.72
      );
      sbGrad.addColorStop(0, '#1e120b');
      sbGrad.addColorStop(1, '#080605');
      ctx.fillStyle = sbGrad;
      ctx.fillRect(pipX, pipY, pipW, pipH);

      const leagueLogo = this.getOrLoadImage(pack.logoUrl);
      if (leagueLogo) {
        ctx.save();
        ctx.globalAlpha = 0.85;
        this.drawImageContain(
          leagueLogo,
          pipX + pipW * 0.25,
          pipY + pipH * 0.18,
          pipW * 0.5,
          pipH * 0.5
        );
        ctx.restore();
      }
      ctx.fillStyle = pack.accent;
      ctx.font = `900 ${isSmall ? 12 : 15}px 'Barlow Condensed', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        (source.camLabel || 'COURTSIDE CAM').toUpperCase(),
        pipX + pipW / 2,
        pipY + pipH * 0.78
      );
    }

    // Subtle animated top & bottom Fire -> Gold specular rim sweeps
    const phase = (timestamp / 2200) % 1;
    const topSweepX = pipX + phase * (pipW + 180) - 90;
    const topRim = ctx.createLinearGradient(topSweepX - 90, pipY, topSweepX + 90, pipY);
    topRim.addColorStop(0, 'rgba(251, 191, 36, 0)');
    topRim.addColorStop(0.5, '#ffe8a3');
    topRim.addColorStop(1, 'rgba(232, 67, 10, 0)');
    ctx.fillStyle = topRim;
    ctx.fillRect(pipX, pipY, pipW, 4);

    const botSweepX = pipX + (1 - phase) * (pipW + 180) - 90;
    const botRim = ctx.createLinearGradient(botSweepX - 90, pipY + pipH, botSweepX + 90, pipY + pipH);
    botRim.addColorStop(0, 'rgba(232, 67, 10, 0)');
    botRim.addColorStop(0.5, '#fbbf24');
    botRim.addColorStop(1, 'rgba(232, 67, 10, 0)');
    ctx.fillStyle = botRim;
    ctx.fillRect(pipX, pipY + pipH - 4, pipW, 4);

    ctx.restore(); // end clip

    // Metallic gold double border
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.90)';
    ctx.lineWidth = 2.5;
    this.roundRect(ctx, pipX, pipY, pipW, pipH, radius);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 232, 163, 0.35)';
    ctx.lineWidth = 1;
    this.roundRect(ctx, pipX - 4, pipY - 4, pipW + 8, pipH + 8, radius + 3);
    ctx.stroke();

    // L-corner brackets (Fire Orange / Gold)
    this.drawCornerBrackets(pipX - 6, pipY - 6, pipW + 12, pipH + 12, isSmall ? 16 : 22, 3, pack.primary);

    // Top-left pulsing COURTSIDE CAM tab
    const tabW = isSmall ? 122 : 148;
    const tabH = isSmall ? 22 : 26;
    const tabX = pipX + 10;
    const tabY = pipY - tabH / 2 - 1;
    ctx.fillStyle = 'rgba(8, 6, 5, 0.94)';
    this.roundRect(ctx, tabX, tabY, tabW, tabH, 6);
    ctx.fill();
    ctx.strokeStyle = pack.primary;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const pulse = 0.55 + 0.45 * Math.sin(timestamp / 260);
    ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
    ctx.beginPath();
    ctx.arc(tabX + 13, tabY + tabH / 2, isSmall ? 3.5 : 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${isSmall ? 10 : 12}px 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText((source.camLabel || 'COURTSIDE CAM').toUpperCase(), tabX + 23, tabY + tabH / 2 + 0.5);

    // Bottom-left crest pill (HC × LEAGUE)
    const crestText = pack.isSoloBrand ? 'HOOP CULTURE' : `HC × ${pack.short}`;
    ctx.font = `900 ${isSmall ? 10 : 12}px 'Barlow Condensed', sans-serif`;
    const crestW = Math.max(isSmall ? 66 : 82, ctx.measureText(crestText).width + 20);
    const crestH = isSmall ? 20 : 24;
    ctx.fillStyle = 'rgba(8, 6, 5, 0.88)';
    this.roundRect(ctx, pipX + 10, pipY + pipH - crestH - 8, crestW, crestH, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = pack.accent;
    ctx.textAlign = 'center';
    ctx.fillText(crestText, pipX + 10 + crestW / 2, pipY + pipH - crestH / 2 - 7.5);

    // Bottom-right 3ZJ seal
    const ezjLogo = this.getOrLoadImage(pack.ezjLogoUrl);
    const sealSize = isSmall ? 26 : 34;
    if (ezjLogo) {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 6, 5, 0.82)';
      ctx.beginPath();
      ctx.arc(pipX + pipW - sealSize / 2 - 10, pipY + pipH - sealSize / 2 - 8, sealSize / 2 + 3, 0, Math.PI * 2);
      ctx.fill();
      this.drawImageContain(ezjLogo, pipX + pipW - sealSize - 10, pipY + pipH - sealSize - 8, sealSize, sealSize);
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(8, 6, 5, 0.88)';
      this.roundRect(ctx, pipX + pipW - 46, pipY + pipH - crestH - 8, 36, crestH, 6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${isSmall ? 10 : 11}px 'Barlow Condensed', sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('3ZJ', pipX + pipW - 28, pipY + pipH - crestH / 2 - 7.5);
    }

    ctx.restore();
  }

  // --- Brand Kit Logo Watermark ---
  private drawBrandLogo() {
    if (this.brandKit.logoEnabled === false || !this.brandKit.logoUrl) return;

    const rawUrl = this.brandKit.logoUrl.trim();
    if (!rawUrl) return;

    const normalizedPath = rawUrl.split('?')[0].toLowerCase();
    const logoUrl =
      normalizedPath === '/icon.svg' ||
      normalizedPath === 'icon.svg' ||
      normalizedPath.startsWith('/ezlive')
        ? '/hc-live-app-icon.png'
        : rawUrl;

    let img = this.imageCache.get(logoUrl);
    if (!img) {
      img = new Image();
      if (!logoUrl.startsWith('data:') && !logoUrl.startsWith('blob:')) {
        img.crossOrigin = 'anonymous';
      }
      img.src = logoUrl;
      this.imageCache.set(logoUrl, img);
    }
    if (!img.complete || img.naturalWidth === 0 || img.naturalHeight === 0) return;

    const { ctx, width, height } = this;
    const maxW = this.brandKit.logoWidth || 140;
    const maxH = this.brandKit.logoHeight || 90;
    const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);

    let drawW = maxW;
    let drawH = drawW / aspect;
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * aspect;
    }

    let x = 40;
    let y = 40;

    if (this.brandKit.logoPosition === 'top-right') {
      x = width - drawW - 40;
      y = 40;
    } else if (this.brandKit.logoPosition === 'bottom-left') {
      x = 40;
      y = height - drawH - 70;
    } else if (this.brandKit.logoPosition === 'bottom-right') {
      x = width - drawW - 40;
      y = height - drawH - 70;
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, this.brandKit.logoOpacity ?? 0.92));
    ctx.drawImage(img, x, y, drawW, drawH);
    ctx.restore();
  }

  private drawStingerTransitionOverlay(progress: number) {
    const { ctx, width, height } = this;

    // Primary path: Official WebM VP9 alpha stinger (hc_logo_stinger_fast.webm)
    if (
      this.stingerVideo &&
      this.stingerVideoSupported &&
      this.stingerFrameReady &&
      this.stingerVideo.readyState >= 2 &&
      !this.stingerVideo.error &&
      this.stingerVideo.videoWidth > 0 &&
      (this.stingerAdvanced || progress < 0.14)
    ) {
      ctx.save();
      ctx.drawImage(this.stingerVideo, 0, 0, width, height);
      ctx.restore();
      return;
    }

    // Fallback path: Native 60 FPS Canvas 2D Hoop Culture Logo Stinger Sweep (iOS/iPad Safari VP9 alpha fallback)
    const p = Math.max(0, Math.min(1, progress));
    const easeInOut = (t: number) =>
      t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    const skew = 260;
    const totalSpan = width + skew * 2;
    let panelLeft = -skew;
    let panelRight = width + skew;

    if (p < 0.42) {
      const t = easeInOut(p / 0.42);
      panelLeft = -skew;
      panelRight = -skew + totalSpan * t;
    } else if (p <= 0.58) {
      panelLeft = -skew;
      panelRight = width + skew;
    } else {
      const t = easeInOut((p - 0.58) / 0.42);
      panelLeft = -skew + totalSpan * t;
      panelRight = width + skew;
    }

    ctx.save();

    // Helper for slanted wipe band
    const drawSlantedBand = (leftX: number, rightX: number, fill: string | CanvasGradient) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(leftX + skew, 0);
      ctx.lineTo(rightX + skew, 0);
      ctx.lineTo(rightX, height);
      ctx.lineTo(leftX, height);
      ctx.closePath();
      ctx.fill();
    };

    // Leading / trailing Fire Orange & Gold energy stripes
    drawSlantedBand(panelLeft - 42, panelRight + 42, '#e8430a');
    drawSlantedBand(panelLeft - 16, panelRight + 16, '#fbbf24');

    // Obsidian core wipe panel
    const coreGrad = ctx.createLinearGradient(0, 0, width, height);
    coreGrad.addColorStop(0, '#120b07');
    coreGrad.addColorStop(0.5, '#080605');
    coreGrad.addColorStop(1, '#1a0e07');
    drawSlantedBand(panelLeft, panelRight, coreGrad);

    // Clip glow + crest cleanly inside the moving obsidian panel
    ctx.beginPath();
    ctx.moveTo(panelLeft + skew, 0);
    ctx.lineTo(panelRight + skew, 0);
    ctx.lineTo(panelRight, height);
    ctx.lineTo(panelLeft, height);
    ctx.closePath();
    ctx.clip();

    // Peak flare around the exact cut point (p = 0.5)
    const centerStrength = Math.max(0, 1 - Math.abs(p - 0.5) / 0.36);
    if (centerStrength > 0.01) {
      const cx = width / 2;
      const cy = height / 2;
      const rad = ctx.createRadialGradient(cx, cy, 30, cx, cy, 620);
      rad.addColorStop(0, `rgba(251, 191, 36, ${0.42 * centerStrength})`);
      rad.addColorStop(0.38, `rgba(232, 67, 10, ${0.32 * centerStrength})`);
      rad.addColorStop(1, 'rgba(8, 6, 5, 0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, width, height);

      // Subtle diagonal speed sheen lines
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.14 * centerStrength})`;
      ctx.lineWidth = 3;
      for (let i = -3; i <= 3; i++) {
        const lx = cx + i * 220;
        ctx.beginPath();
        ctx.moveTo(lx + 180, 0);
        ctx.lineTo(lx - 180, height);
        ctx.stroke();
      }

      // Centered Hoop Culture Logo with smooth zoom punch
      const logoImg = this.getOrLoadImage('/league-packs/hoopculture/logo.png');
      const logoScale = 0.78 + 0.28 * Math.sin(centerStrength * Math.PI * 0.5);
      ctx.save();
      ctx.translate(cx, cy - 26);
      ctx.scale(logoScale, logoScale);
      ctx.globalAlpha = Math.min(1, centerStrength * 1.45);
      if (logoImg) {
        this.drawImageContain(logoImg, -210, -210, 420, 420);
      } else {
        ctx.fillStyle = '#fbbf24';
        ctx.font = "900 96px 'Barlow Condensed', sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('HOOP CULTURE', 0, 0);
      }
      ctx.restore();

      // Condensed broadcast sub-banner
      ctx.save();
      ctx.globalAlpha = Math.min(1, centerStrength * 1.35);
      ctx.fillStyle = '#fbbf24';
      ctx.font = "900 28px 'Barlow Condensed', sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('HOOP CULTURE LIVE', cx, cy + 216);
      ctx.restore();
    }

    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number | number[]
  ) {
    let tl = 0,
      tr = 0,
      br = 0,
      bl = 0;
    if (typeof r === 'number') {
      tl = tr = br = bl = r;
    } else if (Array.isArray(r)) {
      tl = r[0] ?? 0;
      tr = r[1] ?? 0;
      br = r[2] ?? 0;
      bl = r[3] ?? 0;
    }

    ctx.beginPath();
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    ctx.lineTo(x + w, y + h - br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    ctx.lineTo(x + bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    ctx.lineTo(x, y + tl);
    ctx.quadraticCurveTo(x, y, x + tl, y);
    ctx.closePath();
  }
}
