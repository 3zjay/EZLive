import {
  RecordingFormatPreference,
  RecordingQualityPreset,
  RecordingSettings,
} from '@/types/broadcast';

export interface RecordingState {
  isRecording: boolean;
  isPaused: boolean;
  durationSeconds: number;
  recordedBytes: number;
  mimeType: string;
  hasReplayClip?: boolean;
}

export interface LastRecordingInfo {
  url: string;
  bytes: number;
  mimeType: string;
  extension: string;
}

export const DEFAULT_RECORDING_SETTINGS: RecordingSettings = {
  resolution: 'match',
  quality: 'high_6m',
  format: 'auto',
  filenamePrefix: 'hoopculture',
  includeTeamNames: true,
  autoDownloadOnStop: true,
  audioBitrateKbps: 192,
  audioDelayMs: 0,
};

const QUALITY_BITRATE_MAP: Record<RecordingQualityPreset, number> = {
  standard_4m: 4_000_000,
  high_6m: 6_000_000,
  pro_10m: 10_000_000,
  ultra_15m: 15_000_000,
  uhd4k_25m: 25_000_000,
  uhd4k_35m: 35_000_000,
};

interface DirectoryWritableHandle {
  write: (data: Blob) => Promise<void>;
  close: () => Promise<void>;
}

interface DirectoryFileHandle {
  createWritable: () => Promise<DirectoryWritableHandle>;
}

interface CustomDirectoryHandle {
  name: string;
  getFileHandle: (name: string, options: { create: boolean }) => Promise<DirectoryFileHandle>;
}

interface NativeSaveBridge {
  saveLocalFileStart?: (filename: string, mimeType: string) => string;
  saveLocalFileChunk?: (base64Chunk: string) => boolean;
  saveLocalFileFinish?: () => string;
}

function getNativeBridge(): NativeSaveBridge | null {
  if (typeof window === 'undefined') return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((window as any).EZLiveNativeRTMP as NativeSaveBridge) || null;
}

function arrayBufferToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  return btoa(binary);
}

export class BroadcastRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private startTime: number = 0;
  private durationInterval: NodeJS.Timeout | null = null;
  private stateChangeCallback: ((state: RecordingState) => void) | null = null;
  private totalBytes: number = 0;
  private selectedMimeType: string = '';
  private lastRecordingPreviewUrl: string | null = null;
  private lastBlob: Blob | null = null;
  private lastFilename: string = '';
  private recordingCleanup: (() => void) | null = null;
  private saveDirHandle: CustomDirectoryHandle | null = null;

  // Rolling OBS Replay Buffer (self-contained 10-second clips)
  private replayRecorder: MediaRecorder | null = null;
  private replayChunks: Blob[] = [];
  private latestReplayBlobUrl: string | null = null;
  private replayCycleInterval: NodeJS.Timeout | null = null;

  public onStateChange(callback: (state: RecordingState) => void) {
    this.stateChangeCallback = callback;
  }

  public isCustomFolderSupported(): boolean {
    return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
  }

  public isLegacyAndroidWebViewWithoutSaveBridge(): boolean {
    const bridge = getNativeBridge();
    return Boolean(bridge && typeof bridge.saveLocalFileStart !== 'function');
  }

  public getSaveDirectoryName(): string {
    return this.saveDirHandle?.name || '';
  }

  public async pickSaveDirectory(): Promise<string | null> {
    if (!this.isCustomFolderSupported()) return null;
    try {
      const picker = (
        window as unknown as {
          showDirectoryPicker: (opts: { mode: string }) => Promise<CustomDirectoryHandle>;
        }
      ).showDirectoryPicker;
      const handle = await picker({ mode: 'readwrite' });
      if (handle) {
        this.saveDirHandle = handle;
        return handle.name;
      }
      return null;
    } catch {
      return null;
    }
  }

  public clearSaveDirectory(): void {
    this.saveDirHandle = null;
  }

  public getLastRecordingInfo(): LastRecordingInfo | null {
    if (!this.lastRecordingPreviewUrl || !this.lastBlob) return null;
    const extension = this.selectedMimeType && this.selectedMimeType.includes('webm') ? 'webm' : 'mp4';
    return {
      url: this.lastRecordingPreviewUrl,
      bytes: this.lastBlob.size || this.totalBytes,
      mimeType: this.selectedMimeType || (extension === 'webm' ? 'video/webm' : 'video/mp4'),
      extension,
    };
  }

  public getSupportedMimeType(
    formatPref: RecordingFormatPreference = 'auto',
    isHighRes: boolean = false
  ): string {
    if (typeof MediaRecorder === 'undefined') {
      return '';
    }

    // IMPORTANT: Never try Baseline Level 3.0 (avc1.42E01E — max 720x576!) for 1080p/2K/4K or encoders fall back to CPU!
    const mp4Candidates = isHighRes
      ? [
          'video/mp4; codecs="avc1.640034, mp4a.40.2"', // H.264 High Level 5.2 (Native 4K60 Hardware)
          'video/mp4; codecs="avc1.640033, mp4a.40.2"', // H.264 High Level 5.1 (Native 4K Hardware)
          'video/mp4; codecs="avc1.64002A, mp4a.40.2"', // H.264 High Level 4.2 (1080p60/2K Hardware)
          'video/mp4; codecs="avc1"',
          'video/mp4',
        ]
      : [
          'video/mp4; codecs="avc1.64002A, mp4a.40.2"',
          'video/mp4; codecs="avc1"',
          'video/mp4',
        ];
    const webmHardwareH264 = [
      'video/webm; codecs="h264, opus"',
      'video/webm; codecs="avc1, opus"',
      'video/webm; codecs="h264"',
    ];
    const webmSoftwareFallback = [
      'video/webm; codecs="vp8, opus"',
      'video/webm; codecs="vp9, opus"',
      'video/webm',
    ];

    const candidateTypes =
      formatPref === 'webm'
        ? [...webmHardwareH264, ...webmSoftwareFallback, ...mp4Candidates]
        : [...mp4Candidates, ...webmHardwareH264, ...webmSoftwareFallback];

    for (const type of candidateTypes) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }

    return '';
  }

  public startReplayBuffer(stream: MediaStream) {
    this.stopReplayBuffer();
    const mimeType = this.getSupportedMimeType('auto');

    const startSegment = () => {
      try {
        if (!stream.active) return;
        this.replayChunks = [];
        const rec = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

        rec.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            this.replayChunks.push(e.data);
          }
        };

        rec.onstop = () => {
          if (this.replayChunks.length > 0) {
            const blob = new Blob(this.replayChunks, { type: mimeType || 'video/mp4' });
            if (this.latestReplayBlobUrl) {
              URL.revokeObjectURL(this.latestReplayBlobUrl);
            }
            this.latestReplayBlobUrl = URL.createObjectURL(blob);
            this.notifyState();
          }
        };

        rec.start(1000);
        this.replayRecorder = rec;
      } catch {}
    };

    startSegment();
    this.replayCycleInterval = setInterval(() => {
      if (this.replayRecorder && this.replayRecorder.state === 'recording') {
        try {
          this.replayRecorder.stop();
        } catch {}
      }
      setTimeout(startSegment, 150);
    }, 10000);
  }

  public stopReplayBuffer() {
    if (this.replayCycleInterval) {
      clearInterval(this.replayCycleInterval);
      this.replayCycleInterval = null;
    }
    if (this.replayRecorder && this.replayRecorder.state !== 'inactive') {
      try {
        this.replayRecorder.stop();
      } catch {}
    }
    this.replayRecorder = null;
  }

  public getInstantReplayUrl(): string | null {
    if (this.replayChunks.length > 0) {
      const mimeType = this.selectedMimeType || this.getSupportedMimeType('auto') || 'video/mp4';
      const currentBlob = new Blob(this.replayChunks, { type: mimeType });
      if (currentBlob.size > 10000) {
        if (this.latestReplayBlobUrl) {
          URL.revokeObjectURL(this.latestReplayBlobUrl);
        }
        this.latestReplayBlobUrl = URL.createObjectURL(currentBlob);
      }
    } else if (this.recordedChunks.length > 0) {
      const mimeType = this.selectedMimeType || this.getSupportedMimeType('auto') || 'video/mp4';
      const currentBlob = new Blob(this.recordedChunks, { type: mimeType });
      return URL.createObjectURL(currentBlob);
    }
    return this.latestReplayBlobUrl;
  }

  public start(
    stream: MediaStream,
    settings?: Partial<RecordingSettings>,
    cleanup?: () => void
  ): boolean {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      return false;
    }

    const cfg: RecordingSettings = { ...DEFAULT_RECORDING_SETTINGS, ...(settings || {}) };

    if (this.lastRecordingPreviewUrl) {
      URL.revokeObjectURL(this.lastRecordingPreviewUrl);
      this.lastRecordingPreviewUrl = null;
    }
    this.lastBlob = null;
    this.lastFilename = '';
    this.recordingCleanup = cleanup || null;

    const isHighRes = cfg.resolution === '4k' || cfg.resolution === '2k';
    this.recordedChunks = [];
    this.totalBytes = 0;
    this.selectedMimeType = this.getSupportedMimeType(cfg.format, isHighRes);

    const baseBitrate = QUALITY_BITRATE_MAP[cfg.quality] || 6_000_000;
    const effectiveBitrate =
      cfg.resolution === '4k' && baseBitrate < 20_000_000
        ? 25_000_000
        : cfg.resolution === '2k' && baseBitrate < 12_000_000
          ? 15_000_000
          : baseBitrate;

    const options: MediaRecorderOptions = {
      videoBitsPerSecond: effectiveBitrate,
      audioBitsPerSecond: (cfg.audioBitrateKbps || 192) * 1000,
    };

    if (this.selectedMimeType) {
      options.mimeType = this.selectedMimeType;
    }

    try {
      this.mediaRecorder = new MediaRecorder(stream, options);
    } catch (err) {
      console.warn('MediaRecorder init with full bitrate options failed, retrying with mimeType only:', err);
      try {
        if (this.selectedMimeType) {
          this.mediaRecorder = new MediaRecorder(stream, { mimeType: this.selectedMimeType });
        } else {
          this.mediaRecorder = new MediaRecorder(stream);
        }
      } catch (mimeErr) {
        console.warn('MediaRecorder init with mimeType failed, falling back to default:', mimeErr);
        try {
          this.mediaRecorder = new MediaRecorder(stream);
        } catch (fatalErr) {
          console.error('Fatal MediaRecorder initialization failure:', fatalErr);
          this.recordingCleanup?.();
          this.recordingCleanup = null;
          return false;
        }
      }
    }

    this.mediaRecorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        this.recordedChunks.push(event.data);
        this.totalBytes += event.data.size;
        this.notifyState();
      }
    };

    this.mediaRecorder.onerror = (event: Event) => {
      console.error('MediaRecorder error:', event);
    };

    // 2s chunk interval on 2K/4K reduces JS/IPC overhead during high-bitrate mobile recording
    this.mediaRecorder.start(isHighRes ? 2000 : 1000);
    this.startTime = Date.now();

    this.durationInterval = setInterval(() => {
      this.notifyState();
    }, 500);

    this.notifyState();
    return true;
  }

  public stop(): Promise<Blob | null> {
    return new Promise((resolve) => {
      if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') {
        if (this.durationInterval) clearInterval(this.durationInterval);
        this.recordingCleanup?.();
        this.recordingCleanup = null;
        resolve(null);
        return;
      }

      this.mediaRecorder.onstop = () => {
        if (this.durationInterval) {
          clearInterval(this.durationInterval);
          this.durationInterval = null;
        }

        const extension = this.selectedMimeType && this.selectedMimeType.includes('webm') ? 'webm' : 'mp4';
        const finalBlob = new Blob(this.recordedChunks, {
          type: this.selectedMimeType || (extension === 'webm' ? 'video/webm' : 'video/mp4'),
        });

        this.lastBlob = finalBlob.size > 0 ? finalBlob : null;
        if (this.lastRecordingPreviewUrl) {
          URL.revokeObjectURL(this.lastRecordingPreviewUrl);
        }
        this.lastRecordingPreviewUrl =
          finalBlob.size > 0 ? URL.createObjectURL(finalBlob) : null;

        this.recordingCleanup?.();
        this.recordingCleanup = null;

        this.notifyState();
        resolve(this.lastBlob);
      };

      this.mediaRecorder.stop();
    });
  }

  private buildFilename(filenamePrefix: string, extension: string): string {
    const cleanPrefix =
      filenamePrefix.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') ||
      'hoopculture';
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    return `${cleanPrefix}_${timestamp}.${extension}`;
  }

  public canShareFile(): boolean {
    if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function') {
      return false;
    }
    try {
      const testFile = new File([new Uint8Array([0])], 'test.mp4', { type: 'video/mp4' });
      return navigator.canShare({ files: [testFile] });
    } catch {
      return false;
    }
  }

  public async shareRecording(filenamePrefix: string = 'hoopculture'): Promise<boolean> {
    if (!this.lastBlob && this.recordedChunks.length === 0) return false;
    const extension = this.selectedMimeType && this.selectedMimeType.includes('webm') ? 'webm' : 'mp4';
    const blob =
      this.lastBlob ||
      new Blob(this.recordedChunks, {
        type: this.selectedMimeType || (extension === 'webm' ? 'video/webm' : 'video/mp4'),
      });
    const filename = this.lastFilename || this.buildFilename(filenamePrefix, extension);
    try {
      const file = new File([blob], filename, { type: blob.type || 'video/mp4' });
      if (typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({
          title: 'Hoop Culture Live Recording',
          files: [file],
        });
        return true;
      }
    } catch (err) {
      console.warn('Native share cancelled or unsupported:', err);
    }
    return false;
  }

  public async saveRecording(
    filenamePrefix: string = 'hoopculture_game'
  ): Promise<{ filename: string; location: 'android_downloads' | 'folder' | 'downloads' } | null> {
    if (!this.lastBlob && this.recordedChunks.length === 0) return null;

    const extension = this.selectedMimeType && this.selectedMimeType.includes('webm') ? 'webm' : 'mp4';
    const mimeType = this.selectedMimeType || (extension === 'webm' ? 'video/webm' : 'video/mp4');
    const blob = this.lastBlob || new Blob(this.recordedChunks, { type: mimeType });
    this.lastBlob = blob;

    const filename = this.buildFilename(filenamePrefix, extension);
    this.lastFilename = filename;

    // Path 1: Native Android APK MediaStore.Downloads Bridge (writes straight to Downloads/HoopCulture/)
    const bridge = getNativeBridge();
    if (
      bridge &&
      typeof bridge.saveLocalFileStart === 'function' &&
      typeof bridge.saveLocalFileChunk === 'function' &&
      typeof bridge.saveLocalFileFinish === 'function'
    ) {
      try {
        const res = bridge.saveLocalFileStart(filename, mimeType);
        if (res === 'OK') {
          const buf = new Uint8Array(await blob.arrayBuffer());
          const chunkSize = 256 * 1024;
          for (let offset = 0; offset < buf.length; offset += chunkSize) {
            const slice = buf.subarray(offset, offset + chunkSize);
            const ok = bridge.saveLocalFileChunk(arrayBufferToBase64(slice));
            if (!ok) throw new Error('Chunk write failed');
          }
          const fin = bridge.saveLocalFileFinish();
          if (fin === 'OK') {
            return { filename, location: 'android_downloads' };
          }
        }
      } catch (err) {
        console.warn('Native Android MediaStore save failed, falling back:', err);
      }
    }

    // Path 2: User-selected Custom Save Folder (Chrome/Edge Desktop)
    if (this.saveDirHandle) {
      try {
        const fileHandle = await this.saveDirHandle.getFileHandle(filename, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(blob);
        await writable.close();
        return { filename, location: 'folder' };
      } catch (err) {
        console.warn('Custom folder write failed, falling back to browser Downloads:', err);
      }
    }

    // Path 3: Browser Downloads (do NOT revoke blob URL prematurely on Android Chrome!)
    const reusingPreviewUrl = Boolean(this.lastRecordingPreviewUrl);
    const url = this.lastRecordingPreviewUrl || URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();

    setTimeout(() => {
      try {
        document.body.removeChild(a);
      } catch {}
      if (!reusingPreviewUrl) {
        URL.revokeObjectURL(url);
      }
    }, 60000);

    return { filename, location: 'downloads' };
  }

  public downloadRecording(filenamePrefix: string = 'hoopculture_game') {
    void this.saveRecording(filenamePrefix);
  }

  private notifyState() {
    if (!this.stateChangeCallback) return;
    const isRecording = this.mediaRecorder ? this.mediaRecorder.state === 'recording' : false;
    const isPaused = this.mediaRecorder ? this.mediaRecorder.state === 'paused' : false;
    const durationSeconds = isRecording ? Math.floor((Date.now() - this.startTime) / 1000) : 0;

    this.stateChangeCallback({
      isRecording,
      isPaused,
      durationSeconds,
      recordedBytes: this.totalBytes,
      mimeType: this.selectedMimeType,
      hasReplayClip: Boolean(this.latestReplayBlobUrl || this.replayChunks.length > 0),
    });
  }
}
