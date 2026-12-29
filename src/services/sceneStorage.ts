import { Scene } from '@/types/broadcast';

import { buildLeaguePackScenes } from '@/services/leagueTemplates';
const STORAGE_KEY = 'ezlive_scenes_v8';

export const DEFAULT_OBS_SCENES: Scene[] = buildLeaguePackScenes('hoopculture', 'scripps');

export class SceneStorage {
  public static ensureLatestDefaultScenes(scenes: Scene[]): Scene[] {
    if (!Array.isArray(scenes) || scenes.length === 0) return DEFAULT_OBS_SCENES;
    const hasLeagueTemplate = scenes.some(
      (s) => Array.isArray(s.sources) && s.sources.some((src) => src.type === 'league_template')
    );
    if (!hasLeagueTemplate) {
      return DEFAULT_OBS_SCENES;
    }
    let changed = false;
    const withoutDefaultPip = scenes.filter((s) => {
      const isDefaultPipId = /-live-pip(-small)?$/i.test(s.id || '');
      const hasPipTpl =
        Array.isArray(s.sources) &&
        s.sources.some(
          (src) =>
            src.type === 'league_template' &&
            (src.variant === 'live_pip' || src.variant === 'live_pip_small')
        );
      if (isDefaultPipId && hasPipTpl) {
        changed = true;
        return false;
      }
      return true;
    });

    const deduplicated = withoutDefaultPip.map((origScene) => {
      let scene = origScene;
      if (scene.name === '3. Live Game (No Cam)' || scene.name === '3. Live Game') {
        changed = true;
        scene = { ...scene, name: '4. Live Game' };
      }
      if (!Array.isArray(scene.sources)) return scene;
      if (
        scene.sources.some(
          (s) =>
            s.type === 'league_template' &&
            s.variant === 'intro' &&
            (s.headline === 'PODCAST STARTING SOON' || s.headline === 'BROADCAST STARTING SOON')
        )
      ) {
        changed = true;
        scene = {
          ...scene,
          sources: scene.sources.map((s) =>
            s.type === 'league_template' &&
            s.variant === 'intro' &&
            (s.headline === 'PODCAST STARTING SOON' || s.headline === 'BROADCAST STARTING SOON')
              ? { ...s, headline: 'GAME STARTING SOON' }
              : s
          ),
        };
      }
      const staleRe = /([?&])user=isidro\.pascua(%40|@)gmail\.com&?/i;
      if (scene.sources.some((s) => s.type === 'browser_url' && s.url && staleRe.test(s.url))) {
        changed = true;
        scene = {
          ...scene,
          sources: scene.sources.map((s) =>
            s.type === 'browser_url' && s.url && staleRe.test(s.url)
              ? { ...s, url: s.url.replace(staleRe, (_m, sep) => (_m.endsWith('&') ? sep : '')).replace(/[?&]$/, '') }
              : s
          ),
        };
      }
      const seenBrowserUrls = new Set<string>();
      const filteredSources = scene.sources.filter((src) => {
        if (src.type !== 'browser_url' || !src.url) return true;
        let urlKey = src.url.trim().toLowerCase();
        try {
          const parsed = new URL(urlKey, 'https://ezlive.vercel.app');
          parsed.searchParams.delete('user');
          urlKey = `${parsed.origin}${parsed.pathname}${parsed.search}`;
        } catch {}
        if (seenBrowserUrls.has(urlKey)) {
          changed = true;
          return false;
        }
        seenBrowserUrls.add(urlKey);
        return true;
      });
      return filteredSources.length === scene.sources.length ? scene : { ...scene, sources: filteredSources };
    });

    const hasInterview = deduplicated.some(
      (s) =>
        Array.isArray(s.sources) &&
        s.sources.some((src) => src.type === 'league_template' && src.variant === 'interview')
    );

    if (!hasInterview) {
      const leagueTpl = deduplicated
        .flatMap((s) => s.sources || [])
        .find((src) => src.type === 'league_template');
      if (leagueTpl && leagueTpl.type === 'league_template') {
        const freshPack = buildLeaguePackScenes(leagueTpl.leagueId, 'scripps');
        const interviewScene = freshPack.find((s) =>
          s.sources.some((src) => src.type === 'league_template' && src.variant === 'interview')
        );
        if (interviewScene) {
          const liveIdx = deduplicated.findIndex((s) => /-live-nocam$/i.test(s.id || ''));
          const upgraded = [...deduplicated];
          if (liveIdx >= 0) {
            upgraded.splice(liveIdx, 0, interviewScene);
          } else {
            upgraded.push(interviewScene);
          }
          return upgraded;
        }
      }
    }

    return changed ? deduplicated : scenes;
  }

  public static loadScenes(): Scene[] {
    if (typeof window === 'undefined') return DEFAULT_OBS_SCENES;
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0 && Array.isArray(parsed[0].sources)) {
          const upgraded = this.ensureLatestDefaultScenes(parsed);
          if (upgraded !== parsed) {
            this.saveScenes(upgraded);
          }
          return upgraded;
        }
      }
    } catch (e) {
      console.warn('Failed to load scenes from localStorage:', e);
    }
    return DEFAULT_OBS_SCENES;
  }

  public static saveScenes(scenes: Scene[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(scenes));
    } catch (e) {
      console.warn('Failed to save scenes to localStorage:', e);
    }
  }

  public static exportSceneCollection(scenes: Scene[]): string {
    return JSON.stringify(scenes, null, 2);
  }

  public static importSceneCollection(jsonString: string): Scene[] | null {
    try {
      const parsed = JSON.parse(jsonString);
      if (Array.isArray(parsed) && parsed.length > 0 && Array.isArray(parsed[0].sources)) {
        this.saveScenes(parsed);
        return parsed;
      }
    } catch (e) {
      console.error('Failed to import scene collection JSON:', e);
    }
    return null;
  }

  public static resetToDefaultScenes(): Scene[] {
    this.saveScenes(DEFAULT_OBS_SCENES);
    return DEFAULT_OBS_SCENES;
  }
}
