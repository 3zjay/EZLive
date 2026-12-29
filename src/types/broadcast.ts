export interface ScoreboardState {
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  period: number;
  gameClock: string; // "MM:SS"
  isClockRunning: boolean;
  shotClock: number;
  homeFouls: number;
  awayFouls: number;
  homeTimeouts: number;
  awayTimeouts: number;
  bannerText: string;
  sponsorName: string;
  possession: 'home' | 'away' | 'none';
  // Enhanced properties from HoopCultureScoreboard
  homeColor?: string;
  awayColor?: string;
  homeLogo?: string | null;
  awayLogo?: string | null;
  homeAbbr?: string;
  awayAbbr?: string;
  quarter?: number;
  gameSeconds?: number;
  shotSeconds?: number;
  homeRecord?: string;
  awayRecord?: string;
  syncKey?: string;
  syncSource?: 'firebase_rtdb' | 'broadcast_channel' | 'local_sse' | 'manual';
  lastSyncTimestamp?: number;
  homeName?: string;
  awayName?: string;
  rp1Title?: string;
  rp1Value?: string;
  rp2Title?: string;
  rp2Value?: string;
  venue?: string;
  broadcast?: string;
  barColor?: string;
  shotRunning?: boolean;
  periodDisabled?: boolean;
  shotClockDisabled?: boolean;
  aiSyncEnabled?: boolean;
  aiSyncActive?: boolean;
  gameClockStream?: string | null;
  shotClockStream?: string | null;
  homeScoreStream?: string | null;
  awayScoreStream?: string | null;
  periodStream?: string | null;
  enabledCrops?: { clock?: boolean; shot?: boolean; home?: boolean; away?: boolean; period?: boolean };
  invertStates?: { home?: boolean; away?: boolean; clock?: boolean; shot?: boolean; period?: boolean };
}

export type SourceType = 'camera' | 'browser_url' | 'image' | 'text' | 'scoreboard' | 'color_solid' | 'video_media' | 'league_template';

export type LeaguePackId = 'hoopculture' | 'afbl' | 'tnbl' | '6ixside';

export type LeagueTemplateVariant = 'intro' | 'intermission' | 'interview' | 'live_nocam' | 'live_pip' | 'live_pip_small';

export type ActiveScoreboardStyle = 'scripps' | 'nbaoverlay2' | 'fullscreen' | 'nbc' | 'nbaoverlay' | 'none';

export interface BaseSource {
  id: string;
  name: string;
  type: SourceType;
  visible: boolean;
  locked: boolean;
  x: number;       // In 1920x1080 canvas coordinates
  y: number;       // In 1920x1080 canvas coordinates
  width: number;   // In 1920x1080 canvas coordinates
  height: number;  // In 1920x1080 canvas coordinates
  opacity: number; // 0 to 1
  zIndex: number;
}

export interface CameraSource extends BaseSource {
  type: 'camera';
  fit: 'cover' | 'contain' | 'fill';
  facingMode?: 'environment' | 'user';
  deviceId?: string;
  mirror?: boolean;
}

export interface VideoMediaSource extends BaseSource {
  type: 'video_media';
  url: string;
  loop: boolean;
  muted: boolean;
  fit: 'cover' | 'contain' | 'fill';
}

export interface BrowserUrlSource extends BaseSource {
  type: 'browser_url';
  url: string;
  customCss?: string;
  syncDataBridge?: boolean;
}

export interface ImageSource extends BaseSource {
  type: 'image';
  url: string; // Data URL or HTTPS URL
  fit: 'contain' | 'cover' | 'fill';
}

export interface TextSource extends BaseSource {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: string;
  fontWeight: 'normal' | 'bold' | '900';
  color: string;
  backgroundColor: string;
  padding: number;
  borderRadius: number;
}

export type ScoreboardTheme =
  | 'scripps'        // Stadium Pill Broadcast Scorebug (/scripps)
  | 'nbaoverlay2'    // Primary Theme: Main NBA Scorebug 2 (/nbaoverlay2)
  | 'nbc'            // NBC / NBA Pro Broadcast Bug (/nbc)
  | 'nba_classic'    // Classic NBA Scorebug (/nbaoverlay)
  | 'nba_neon'       // Compact Neon Bug (alias for nbaoverlay2)
  | 'fullscreen_bar' // Full-Width Lower Third Bar (/fullscreen)
  | 'espn'           // Legacy fallback
  | 'hooptimes'      // Legacy fallback
  | 'minimal';       // Legacy fallback

export interface ScoreboardSource extends BaseSource {
  type: 'scoreboard';
  theme: ScoreboardTheme;
  scale: number;
}

export interface ColorSolidSource extends BaseSource {
  type: 'color_solid';
  color: string;
  borderRadius: number;
}

export interface LeagueTemplateSource extends BaseSource {
  type: 'league_template';
  leagueId: LeaguePackId;
  variant: LeagueTemplateVariant;
  camLabel?: string;
  headline?: string;
}

export type Source =
  | CameraSource
  | VideoMediaSource
  | BrowserUrlSource
  | ImageSource
  | TextSource
  | ScoreboardSource
  | ColorSolidSource
  | LeagueTemplateSource;

export interface Scene {
  id: string;
  name: string;
  sources: Source[];
}

// Transition settings
export type TransitionType = 'stinger' | 'cut' | 'fade' | 'slide' | 'zoom';

export interface FacebookLiveSettings {
  connected?: boolean;
  enabled?: boolean;
  mode?: 'auto' | 'manual';
  destinationType?: 'group' | 'page' | 'timeline' | 'stream_key';
  userId?: string;
  userToken?: string;
  userName?: string;
  userEmail?: string;
  userPicture?: string;
  appId?: string;
  selectedPageId?: string;
  selectedPageName?: string;
  selectedPageToken?: string;
  selectedGroupId?: string;
  selectedGroupName?: string;
  groupStreamKey?: string;
  broadcastTitle?: string;
  broadcastDescription?: string;
  activeLiveVideoId?: string;
  permalinkUrl?: string;
}

export interface YouTubeLiveSettings {
  connected?: boolean;
  enabled: boolean;
  mode?: 'auto' | 'manual';
  accessToken?: string;
  channelId?: string;
  channelTitle?: string;
  channelAvatar?: string;
  broadcastTitle?: string;
  broadcastDescription?: string;
  privacyStatus?: 'public' | 'unlisted' | 'private';
  latencyPreference?: 'ultraLow' | 'low' | 'normal';
  streamKey: string;
  rtmpUrl?: string; // Default 'rtmp://a.rtmp.youtube.com/live2/'
  activeBroadcastId?: string;
  liveChatId?: string;
  watchUrl?: string;
}

export interface CustomRtmpSettings {
  enabled: boolean;
  serverUrl: string;
  streamKey: string;
}

export type StreamBandwidthPreset = 'eco_720' | 'balanced_720' | 'high_1080' | 'pro_1080_60';
export type PerformanceProfile = 'auto' | 'lite' | 'balanced' | 'pro';
export type RecordingQualityPreset =
  | 'standard_4m'
  | 'high_6m'
  | 'pro_10m'
  | 'ultra_15m'
  | 'uhd4k_25m'
  | 'uhd4k_35m';
export type RecordingResolutionPreset = 'match' | '1080p' | '4k';
export type RecordingFormatPreference = 'auto' | 'mp4' | 'webm';

export interface RecordingSettings {
  resolution?: RecordingResolutionPreset;
  quality: RecordingQualityPreset;
  format: RecordingFormatPreference;
  filenamePrefix: string;
  includeTeamNames: boolean;
  autoDownloadOnStop: boolean;
  audioBitrateKbps: 128 | 192 | 256;
  audioDelayMs?: number;
}

export interface StreamSettings {
  rtmpsUrl: string;
  streamKey: string;
  whipUrl: string;
  relayUrl?: string;
  targetResolution: '4k30' | '1080p60' | '1080p30' | '720p60' | '720p30';
  performanceProfile?: PerformanceProfile;
  enableReplayBuffer?: boolean;
  recordingSettings?: RecordingSettings;
  overlayUrl: string;
  usePostMessageBridge: boolean;
  transitionType: TransitionType;
  transitionDurationMs: number;
  fbSettings?: FacebookLiveSettings;
  ytSettings?: YouTubeLiveSettings;
  customRtmpSettings?: CustomRtmpSettings;
  bandwidthPreset?: StreamBandwidthPreset;
  broadcastTitle?: string;
  broadcastDescription?: string;
  // Scoreboard Sync Preferences
  scoreboardSessionUser?: string;
  scoreboardManualOverride?: boolean;
  scoreboardSyncMode?: 'auto' | 'firebase_rtdb' | 'local_sse' | 'broadcast_channel' | 'manual';
  localScoreboardIp?: string;
  activeLeaguePack?: LeaguePackId;
  activeScoreboardStyle?: ActiveScoreboardStyle;
}

export interface AudioMeterData {
  volume: number;
  isClipping: boolean;
}
