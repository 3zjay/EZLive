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
  quality: 'high_6m',
  format: 'auto',
  filenamePrefix: 'hoopculture',
  includeTeamNames: true,
  autoDownloadOnStop: true,
  audioBitrateKbps: 192,
};

const QUALITY_BITRATE_MAP: Record<RecordingQualityPreset, number> = {
  standard_4m: 4_000_000,
  high_6m: 6_000_000,
  pro_10m: 10_000_000,
  ultra_15m: 15_000_000,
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

export class BroadcastRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private startTime: number = 0;
  private durationInterval: NodeJS.Timeout | null = null;
  private stateChangeCallback: ((state: RecordingState) => void) | null = null;
  private totalBytes: number = 0;
  private selectedMimeType: string = '';
  private lastRecordingPreviewUrl: string | null = null;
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
      // User cancelled folder picker or browser denied access
      return null;
    }
  }

  public clearSaveDirectory(): void {
    this.saveDirHandle = null;
  }

  public getLastRecordingInfo(): LastRecordingInfo | null {
    if (!this.lastRecordingPreviewUrl || this.recordedChunks.length === 0) return null;
    const extension = this.selectedMimeType && this.selectedMimeType.includes('webm') ? 'webm' : 'mp4';
    return {
      url: this.lastRecordingPreviewUrl,
      bytes: this.totalBytes,
      mimeType: this.selectedMimeType || (extension === 'webm' ? 'video/webm' : 'video/mp4'),
      extension,
    };
  }

  public getSupportedMimeType(formatPref: RecordingFormatPreference = 'auto'): string {
    if (typeof MediaRecorder === 'undefined') {
      return '';
    }

    const mp4Candidates = [
      'video/mp4; codecs="avc1.42E01E, mp4a.40.2"',
      'video/mp4; codecs="avc1"',
      'video/mp4',
    ];
    const webmCandidates = [
      'video/webm; codecs="vp9, opus"',
      'video/webm; codecs="vp8, opus"',
      'video/webm',
    ];

    const candidateTypes =
      formatPref === 'webm'
        ? [...webmCandidates, ...mp4Candidates]
        : [...mp4Candidates, ...webmCandidates];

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
      } catch {
        // Ignore if device restricts dual MediaRecorder
      }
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

  public start(stream: MediaStream, settings?: Partial<RecordingSettings>): boolean {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      return false;
    }

    const cfg: RecordingSettings = { ...DEFAULT_RECORDING_SETTINGS, ...(settings || {}) };

    if (this.lastRecordingPreviewUrl) {
      URL.revokeObjectURL(this.lastRecordingPreviewUrl);
      this.lastRecordingPreviewUrl = null;
    }

    this.recordedChunks = [];
    this.totalBytes = 0;
    this.selectedMimeType = this.getSupportedMimeType(cfg.format);

    const options: MediaRecorderOptions = {
      videoBitsPerSecond: QUALITY_BITRATE_MAP[cfg.quality] || 6_000_000,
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

    // Request data in 1-second chunks for reliability during long broadcasts
    this.mediaRecorder.start(1000);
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
        resolve(null);
        return;
      }

      this.mediaRecorder.onstop = () => {
        if (this.durationInterval) {
          clearInterval(this.durationInterval);
          this.durationInterval = null;
        }

        const finalBlob = new Blob(this.recordedChunks, {
          type: this.selectedMimeType || 'video/mp4',
        });

        if (this.lastRecordingPreviewUrl) {
          URL.revokeObjectURL(this.lastRecordingPreviewUrl);
        }
        this.lastRecordingPreviewUrl =
          finalBlob.size > 0 ? URL.createObjectURL(finalBlob) : null;

        this.notifyState();
        resolve(finalBlob.size > 0 ? finalBlob : null);
      };

      this.mediaRecorder.stop();
    });
  }

  public async saveRecording(
    filenamePrefix: string = 'hoopculture_game'
  ): Promise<{ filename: string; location: 'folder' | 'downloads' } | null> {
    if (this.recordedChunks.length === 0) return null;

    const extension = this.selectedMimeType && this.selectedMimeType.includes('webm') ? 'webm' : 'mp4';
    const blob = new Blob(this.recordedChunks, {
      type: this.selectedMimeType || (extension === 'webm' ? 'video/webm' : 'video/mp4'),
    });

    const cleanPrefix =
      filenamePrefix.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') ||
      'hoopculture';
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `${cleanPrefix}_${timestamp}.${extension}`;

    // Save directly to user-selected custom folder when supported and chosen (Chrome/Edge Desktop)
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

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();

    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 2000);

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
