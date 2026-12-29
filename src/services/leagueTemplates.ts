import {
  ActiveScoreboardStyle,
  BrowserUrlSource,
  LeaguePackId,
  LeagueTemplateSource,
  Scene,
} from '@/types/broadcast';

export const DEFAULT_STINGER_URL = '/league-packs/shared/hc_logo_stinger_fast.webm';
export const DEFAULT_STINGER_DURATION_MS = 2000;
export const DEFAULT_STINGER_CUT_MS = 1000;

export interface LeaguePackConfig {
  id: LeaguePackId;
  name: string;
  short: string;
  eyebrow: string;
  bugTag: string;
  primary: string;
  accent: string;
  isSoloBrand?: boolean;
  logoUrl: string;
  introBgUrl: string;
  intermissionBgUrl: string;
  hcLogoUrl: string;
  ezjLogoUrl: string;
}

export const LEAGUE_PACKS: Record<LeaguePackId, LeaguePackConfig> = {
  hoopculture: {
    id: 'hoopculture',
    name: 'Hoop Culture',
    short: 'HC',
    eyebrow: 'HOOP CULTURE NETWORK',
    bugTag: 'HOOP CULTURE LIVE',
    primary: '#e8430a',
    accent: '#fbbf24',
    isSoloBrand: true,
    logoUrl: '/league-packs/hoopculture/logo.png',
    introBgUrl: '/league-packs/hoopculture/intro_bg.jpg',
    intermissionBgUrl: '/league-packs/hoopculture/intermission_bg.jpg',
    hcLogoUrl: '/league-packs/shared/hc_logo.png',
    ezjLogoUrl: '/league-packs/shared/ezj_logo.png',
  },
  afbl: {
    id: 'afbl',
    name: 'AFBL',
    short: 'AFBL',
    eyebrow: 'OFFICIAL COLLAB',
    bugTag: 'AFBL × HOOP CULTURE',
    primary: '#e8430a',
    accent: '#fbbf24',
    logoUrl: '/league-packs/afbl/logo.png',
    introBgUrl: '/league-packs/afbl/intro_bg.jpg',
    intermissionBgUrl: '/league-packs/afbl/intermission_bg.jpg',
    hcLogoUrl: '/league-packs/afbl/hc_logo.png',
    ezjLogoUrl: '/league-packs/afbl/ezj_logo.png',
  },
  tnbl: {
    id: 'tnbl',
    name: 'TNBL',
    short: 'TNBL',
    eyebrow: 'OFFICIAL COLLAB',
    bugTag: 'HOOP CULTURE × TNBL',
    primary: '#e8430a',
    accent: '#fbbf24',
    logoUrl: '/league-packs/tnbl/logo.png',
    introBgUrl: '/league-packs/tnbl/intro_bg.jpg',
    intermissionBgUrl: '/league-packs/tnbl/intermission_bg.jpg',
    hcLogoUrl: '/league-packs/shared/hc_logo.png',
    ezjLogoUrl: '/league-packs/tnbl/ezj_logo.png',
  },
  '6ixside': {
    id: '6ixside',
    name: '6ix Side',
    short: '6IX',
    eyebrow: 'OFFICIAL COLLAB',
    bugTag: 'HOOP CULTURE × 6SIDE PBL',
    primary: '#e8430a',
    accent: '#facc15',
    logoUrl: '/league-packs/6ixside/logo.png',
    introBgUrl: '/league-packs/6ixside/intro_bg.jpg',
    intermissionBgUrl: '/league-packs/6ixside/intermission_bg.jpg',
    hcLogoUrl: '/league-packs/shared/hc_logo.png',
    ezjLogoUrl: '/league-packs/shared/ezj_logo.png',
  },
};

export const LEAGUE_PACK_LIST: LeaguePackConfig[] = [
  LEAGUE_PACKS.hoopculture,
  LEAGUE_PACKS.afbl,
  LEAGUE_PACKS.tnbl,
  LEAGUE_PACKS['6ixside'],
];

export const SCOREBOARD_STYLES: {
  id: ActiveScoreboardStyle;
  label: string;
  shortLabel: string;
  urlPath: string;
}[] = [
  {
    id: 'scripps',
    label: 'Stadium Pill',
    shortLabel: 'Pill',
    urlPath: 'https://scoreboard.hoopculture.ca/scripps',
  },
  {
    id: 'nbaoverlay2',
    label: 'Scorebug 2',
    shortLabel: 'Bug 2',
    urlPath: 'https://scoreboard.hoopculture.ca/nbaoverlay2',
  },
  {
    id: 'fullscreen',
    label: 'Lower Third',
    shortLabel: 'Lower 3rd',
    urlPath: 'https://scoreboard.hoopculture.ca/fullscreen',
  },
  {
    id: 'nbc',
    label: 'NBC Pro',
    shortLabel: 'NBC',
    urlPath: 'https://scoreboard.hoopculture.ca/nbc',
  },
  {
    id: 'nbaoverlay',
    label: 'Classic NBA',
    shortLabel: 'Classic',
    urlPath: 'https://scoreboard.hoopculture.ca/nbaoverlay',
  },
  {
    id: 'none',
    label: 'Off',
    shortLabel: 'Off',
    urlPath: '',
  },
];

function getScoreboardStyleMeta(style: ActiveScoreboardStyle) {
  return SCOREBOARD_STYLES.find((s) => s.id === style) || SCOREBOARD_STYLES[0];
}

function buildScoreboardUrl(style: ActiveScoreboardStyle, sessionUser?: string): string {
  const meta = getScoreboardStyleMeta(style);
  if (!meta.urlPath) return '';
  const trimmedUser = sessionUser?.trim();
  if (!trimmedUser) return meta.urlPath;
  return `${meta.urlPath}?user=${encodeURIComponent(trimmedUser)}`;
}

function createScoreboardSource(
  id: string,
  style: ActiveScoreboardStyle,
  sessionUser?: string
): BrowserUrlSource | null {
  if (style === 'none') return null;
  const meta = getScoreboardStyleMeta(style);
  const url = buildScoreboardUrl(style, sessionUser);
  if (!url) return null;
  return {
    id,
    name: `${meta.label} Scoreboard Overlay`,
    type: 'browser_url',
    visible: true,
    locked: true,
    url,
    x: 0,
    y: 0,
    width: 1920,
    height: 1080,
    opacity: 1,
    zIndex: 10,
    syncDataBridge: true,
  };
}

export function buildLeaguePackScenes(
  leagueId: LeaguePackId,
  scoreboardStyle: ActiveScoreboardStyle = 'scripps',
  sessionUser?: string
): Scene[] {
  const pack = LEAGUE_PACKS[leagueId] || LEAGUE_PACKS.hoopculture;

  const liveNoCamSources: Scene['sources'] = [
    {
      id: `src-cam-${leagueId}-live-nocam`,
      name: 'Court Camera',
      type: 'camera',
      visible: true,
      locked: true,
      x: 0,
      y: 0,
      width: 1920,
      height: 1080,
      opacity: 1,
      zIndex: 1,
      fit: 'cover',
      facingMode: 'environment',
    },
    {
      id: `src-tpl-${leagueId}-live-nocam`,
      name: `${pack.name} Live Bug`,
      type: 'league_template',
      leagueId,
      variant: 'live_nocam',
      visible: true,
      locked: true,
      x: 0,
      y: 0,
      width: 1920,
      height: 1080,
      opacity: 1,
      zIndex: 5,
    },
  ];
  const sbNoCam = createScoreboardSource(`src-sb-${leagueId}-live-nocam`, scoreboardStyle, sessionUser);
  if (sbNoCam) liveNoCamSources.push(sbNoCam);

  const livePipSources: Scene['sources'] = [
    {
      id: `src-cam-${leagueId}-live-pip`,
      name: 'Court Camera',
      type: 'camera',
      visible: true,
      locked: true,
      x: 0,
      y: 0,
      width: 1920,
      height: 1080,
      opacity: 1,
      zIndex: 1,
      fit: 'cover',
      facingMode: 'environment',
    },
    {
      id: `src-tpl-${leagueId}-live-pip`,
      name: `${pack.name} Live + PiP Cam`,
      type: 'league_template',
      leagueId,
      variant: 'live_pip',
      camLabel: 'COURTSIDE CAM',
      visible: true,
      locked: true,
      x: 0,
      y: 0,
      width: 1920,
      height: 1080,
      opacity: 1,
      zIndex: 5,
    },
  ];
  const sbPip = createScoreboardSource(`src-sb-${leagueId}-live-pip`, scoreboardStyle, sessionUser);
  if (sbPip) livePipSources.push(sbPip);

  const livePipSmallSources: Scene['sources'] = [
    {
      id: `src-cam-${leagueId}-live-pip-small`,
      name: 'Court Camera',
      type: 'camera',
      visible: true,
      locked: true,
      x: 0,
      y: 0,
      width: 1920,
      height: 1080,
      opacity: 1,
      zIndex: 1,
      fit: 'cover',
      facingMode: 'environment',
    },
    {
      id: `src-tpl-${leagueId}-live-pip-small`,
      name: `${pack.name} Live + Small PiP Cam`,
      type: 'league_template',
      leagueId,
      variant: 'live_pip_small',
      camLabel: 'COURTSIDE CAM',
      visible: true,
      locked: true,
      x: 0,
      y: 0,
      width: 1920,
      height: 1080,
      opacity: 1,
      zIndex: 5,
    },
  ];
  const sbPipSmall = createScoreboardSource(
    `src-sb-${leagueId}-live-pip-small`,
    scoreboardStyle,
    sessionUser
  );
  if (sbPipSmall) livePipSmallSources.push(sbPipSmall);

  return [
    {
      id: `scene-league-${leagueId}-intro`,
      name: '1. Intro',
      sources: [
        {
          id: `src-tpl-${leagueId}-intro`,
          name: `${pack.name} Intro`,
          type: 'league_template',
          leagueId,
          variant: 'intro',
          headline:
            leagueId === 'hoopculture' ? 'PODCAST STARTING SOON' : 'BROADCAST STARTING SOON',
          visible: true,
          locked: true,
          x: 0,
          y: 0,
          width: 1920,
          height: 1080,
          opacity: 1,
          zIndex: 5,
        },
      ],
    },
    {
      id: `scene-league-${leagueId}-intermission`,
      name: '2. Intermission',
      sources: [
        {
          id: `src-cam-${leagueId}-intermission`,
          name: 'Court Camera',
          type: 'camera',
          visible: true,
          locked: true,
          x: 48,
          y: 204,
          width: 1180,
          height: 664,
          opacity: 1,
          zIndex: 1,
          fit: 'cover',
          facingMode: 'environment',
        },
        {
          id: `src-tpl-${leagueId}-intermission`,
          name: `${pack.name} Intermission`,
          type: 'league_template',
          leagueId,
          variant: 'intermission',
          headline: 'INTERMISSION',
          visible: true,
          locked: true,
          x: 0,
          y: 0,
          width: 1920,
          height: 1080,
          opacity: 1,
          zIndex: 5,
        },
      ],
    },
    {
      id: `scene-league-${leagueId}-interview`,
      name: '3. Interview',
      sources: [
        {
          id: `src-cam-${leagueId}-interview`,
          name: 'Front Interview Camera',
          type: 'camera',
          visible: true,
          locked: true,
          x: 0,
          y: 0,
          width: 1920,
          height: 1080,
          opacity: 1,
          zIndex: 1,
          fit: 'cover',
          facingMode: 'user',
        },
        {
          id: `src-tpl-${leagueId}-interview`,
          name: `${pack.name} Intermission Interview`,
          type: 'league_template',
          leagueId,
          variant: 'interview',
          headline: 'INTERMISSION INTERVIEW',
          visible: true,
          locked: true,
          x: 0,
          y: 0,
          width: 1920,
          height: 1080,
          opacity: 1,
          zIndex: 5,
        },
      ],
    },
    {
      id: `scene-league-${leagueId}-live-nocam`,
      name: '4. Live Game',
      sources: liveNoCamSources,
    },
  ];
}

export function getDefaultActiveSceneId(leagueId: LeaguePackId): string {
  return `scene-league-${leagueId}-live-nocam`;
}

export function getSceneLeagueTemplate(scene?: Scene | null): LeagueTemplateSource | null {
  if (!scene || !Array.isArray(scene.sources)) return null;
  const tpl = scene.sources.find(
    (s): s is LeagueTemplateSource => s.type === 'league_template' && s.visible !== false
  );
  return tpl || null;
}

export function isScoreboardOverlayUrl(url?: string): boolean {
  if (!url) return false;
  const u = url.toLowerCase();
  if (u.includes('frontcam') || u.includes('front-cam') || /\/cam[1-5](?:[/?#]|$)/.test(u)) {
    return false;
  }
  return (
    u.includes('/scripps') ||
    u.includes('/nbaoverlay2') ||
    u.includes('/fullscreen') ||
    u.includes('/nbc') ||
    u.includes('/nbaoverlay') ||
    u.includes('/overlay3') ||
    u.includes('/pill')
  );
}

export function applyScoreboardStyleToScenes(
  scenes: Scene[],
  scoreboardStyle: ActiveScoreboardStyle,
  sessionUser?: string
): Scene[] {
  const meta = getScoreboardStyleMeta(scoreboardStyle);
  const nextUrl = buildScoreboardUrl(scoreboardStyle, sessionUser);

  return scenes.map((scene) => {
    const tpl = scene.sources.find(
      (s): s is LeagueTemplateSource => s.type === 'league_template'
    );
    const isIntroOrIntermission =
      tpl?.variant === 'intro' ||
      tpl?.variant === 'intermission' ||
      tpl?.variant === 'interview' ||
      /(?:^|-)(intro|intermission|interview)$/i.test(scene.id);

    if (isIntroOrIntermission) {
      return scene;
    }

    const isLiveTemplate =
      tpl?.variant === 'live_nocam' ||
      tpl?.variant === 'live_pip' ||
      tpl?.variant === 'live_pip_small';
    const hasScoreboardUrl = scene.sources.some(
      (s) => s.type === 'browser_url' && isScoreboardOverlayUrl(s.url)
    );

    if (!isLiveTemplate && !hasScoreboardUrl) {
      return scene;
    }

    if (scoreboardStyle === 'none') {
      return {
        ...scene,
        sources: scene.sources.filter(
          (s) => !(s.type === 'browser_url' && isScoreboardOverlayUrl(s.url))
        ),
      };
    }

    let updatedExisting = false;
    const nextSources = scene.sources.map((src) => {
      if (src.type === 'browser_url' && isScoreboardOverlayUrl(src.url)) {
        if (updatedExisting) return src;
        updatedExisting = true;
        return {
          ...src,
          name: `${meta.label} Scoreboard Overlay`,
          url: nextUrl,
          syncDataBridge: true,
        };
      }
      return src;
    });

    if (!updatedExisting) {
      const sbSrc = createScoreboardSource(`src-sb-${scene.id}`, scoreboardStyle, sessionUser);
      if (sbSrc) nextSources.push(sbSrc);
    }

    return { ...scene, sources: nextSources };
  });
}
