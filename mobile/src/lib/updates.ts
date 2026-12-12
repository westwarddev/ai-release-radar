// In-App-Updates über GitHub Releases.
// Jede neue App-Version wird als GitHub Release mit angehängter APK veröffentlicht
// (scripts/release-app.ps1). Die App fragt das neueste Release ab, vergleicht die Version
// und lädt bei Bedarf die APK herunter; Android zeigt dann den Installationsdialog.
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { isExpoGo } from './push';

export { compareVersions } from './version';

const GITHUB_REPO = (Constants.expoConfig?.extra as { githubRepo?: string } | undefined)?.githubRepo ?? '';

export interface AppRelease {
  version: string;
  notes: string;
  publishedAt: string;
  apkUrl: string;
  apkSize: number;
  pageUrl: string;
}

export function installedVersion(): string {
  // In „Expo Go“ meldet Android die Version von Expo Go selbst – dort zählt app.json.
  if (isExpoGo() || Platform.OS === 'web') return Constants.expoConfig?.version ?? '0.0.0';
  return Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0.0.0';
}

/** Warum Updates hier nicht installiert werden können (oder null, wenn alles geht). */
export function updateUnsupportedReason(): string | null {
  if (!GITHUB_REPO) return 'Update-Quelle ist nicht eingerichtet.';
  if (Platform.OS !== 'android') return 'Updates gibt es nur für die Android-App.';
  if (isExpoGo()) return 'In der Vorschau-App „Expo Go“ nicht nötig – Updates gibt es in der installierten App.';
  return null;
}

interface GitHubRelease {
  tag_name: string;
  body: string | null;
  published_at: string;
  html_url: string;
  draft: boolean;
  prerelease: boolean;
  assets: { name: string; browser_download_url: string; size: number }[];
}

/** Neueste veröffentlichte Version mit APK – oder null, wenn es noch keine gibt. */
export async function fetchLatestRelease(): Promise<AppRelease | null> {
  if (!GITHUB_REPO) return null;
  let res: Response;
  try {
    res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    });
  } catch {
    throw new Error('Keine Verbindung zu GitHub.');
  }
  if (res.status === 404) return null;
  if (res.status === 403 || res.status === 429) throw new Error('GitHub hat zu viele Anfragen gemeldet. Bitte später erneut versuchen.');
  if (!res.ok) throw new Error(`GitHub antwortet mit Fehler ${res.status}.`);

  const release = (await res.json()) as GitHubRelease;
  const apk = release.assets.find((a) => a.name.toLowerCase().endsWith('.apk'));
  if (!apk) return null;
  return {
    version: release.tag_name.replace(/^v/i, ''),
    notes: (release.body ?? '').trim(),
    publishedAt: release.published_at,
    apkUrl: apk.browser_download_url,
    apkSize: apk.size,
    pageUrl: release.html_url,
  };
}

/**
 * Lädt die APK herunter und öffnet den Android-Installationsdialog.
 * Beim ersten Mal fragt Android, ob „Release Radar“ Apps installieren darf.
 */
export async function downloadAndInstall(release: AppRelease, onProgress: (fraction: number | null) => void): Promise<void> {
  const { File, Paths } = await import('expo-file-system');
  const target = new File(Paths.cache, `release-radar-${release.version}.apk`);
  if (target.exists) target.delete();

  const task = File.createDownloadTask(release.apkUrl, target, {
    onProgress: ({ bytesWritten, totalBytes }) => {
      const total = totalBytes > 0 ? totalBytes : release.apkSize;
      onProgress(total > 0 ? Math.min(1, bytesWritten / total) : null);
    },
  });
  const file = await task.downloadAsync();
  if (!file) throw new Error('Download wurde unterbrochen.');

  const IntentLauncher = await import('expo-intent-launcher');
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: file.contentUri,
    type: 'application/vnd.android.package-archive',
    flags: 1, // FLAG_GRANT_READ_URI_PERMISSION – der Installer darf die Datei lesen
  });
}

export function formatMegabytes(bytes: number): string {
  return `${(bytes / 1_048_576).toFixed(bytes > 10 * 1_048_576 ? 0 : 1).replace('.', ',')} MB`;
}
