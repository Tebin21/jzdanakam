import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { BackupPayload } from '../types';

const BACKUP_FILENAME = 'jzdanakam_backup.json';

function getBackupFilename(username?: string): string {
  const clean = (username || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return clean ? `jzdanakam_backup_${clean}.json` : BACKUP_FILENAME;
}

export const GOOGLE_DISCOVERY = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
};

export const GOOGLE_DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/userinfo.email',
];

export const DEFAULT_GOOGLE_CLIENT_IDS = {
  ios: '740155457358-vil4ht7atvfo9997pecp807dg6n51924.apps.googleusercontent.com',
  android: '740155457358-rfbpidisevrogtkhamlnkjq321pg0jo7.apps.googleusercontent.com',
  web: '740155457358-vil4ht7atvfo9997pecp807dg6n51924.apps.googleusercontent.com',
};

export function getDefaultGoogleClientId(platformOS: string): string {
  if (platformOS === 'ios') return DEFAULT_GOOGLE_CLIENT_IDS.ios;
  if (platformOS === 'android') return DEFAULT_GOOGLE_CLIENT_IDS.android;
  return DEFAULT_GOOGLE_CLIENT_IDS.web;
}

export async function fetchGoogleUserEmail(accessToken: string): Promise<string> {
  const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error('Failed to fetch Google user info');
  const data = (await res.json()) as { email?: string };
  return data.email ?? 'Google Account';
}

export async function refreshGoogleAccessToken(
  refreshToken: string,
  clientId: string
): Promise<string | null> {
  if (!refreshToken || !clientId) return null;
  try {
    const body = new URLSearchParams({
      client_id: clientId,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }).toString();
    const res = await fetch(GOOGLE_DISCOVERY.tokenEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access_token?: string };
    return data.access_token ?? null;
  } catch {
    return null;
  }
}

async function findDriveBackupFileId(accessToken: string, filename = BACKUP_FILENAME): Promise<string | null> {
  const query = encodeURIComponent(`name='${filename}' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (res.status === 401) throw new Error('TOKEN_EXPIRED');
  if (!res.ok) throw new Error(`DRIVE_QUERY_${res.status}`);
  const data = (await res.json()) as { files?: Array<{ id: string }> };
  return data.files && data.files.length > 0 ? data.files[0].id : null;
}

export async function uploadBackupToDrive(
  accessToken: string,
  payload: BackupPayload,
  username?: string
): Promise<void> {
  const filename = getBackupFilename(username);
  const existingId = await findDriveBackupFileId(accessToken, filename);
  const jsonBody = JSON.stringify(payload);

  if (existingId) {
    const res = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=media`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: jsonBody,
      }
    );
    if (res.status === 401) throw new Error('TOKEN_EXPIRED');
    if (!res.ok) throw new Error(`DRIVE_UPDATE_${res.status}`);
    return;
  }

  const boundary = 'jzdanakam_boundary_2026';
  const metadata = JSON.stringify({
    name: filename,
    parents: ['appDataFolder'],
  });
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${jsonBody}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  if (res.status === 401) throw new Error('TOKEN_EXPIRED');
  if (!res.ok) throw new Error(`DRIVE_UPLOAD_${res.status}`);
}

export function isBackupPayloadNonEmpty(payload: BackupPayload | null | undefined): boolean {
  if (!payload) return false;
  if ((payload.transactions?.length ?? 0) > 0) return true;
  if ((payload.reminders?.length ?? 0) > 0) return true;
  if ((payload.plans?.length ?? 0) > 0) return true;
  return (payload.wallets ?? []).some(
    (w) => Number(w.balanceIQD || 0) !== 0 || Number(w.balanceUSD || 0) !== 0
  );
}

async function listDriveBackupFiles(
  accessToken: string
): Promise<Array<{ id: string; name: string; modifiedTime?: string }>> {
  const query = encodeURIComponent(`name contains 'jzdanakam_backup' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&orderBy=modifiedTime desc&pageSize=20&fields=files(id,name,modifiedTime)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (res.status === 401) throw new Error('TOKEN_EXPIRED');
  if (!res.ok) throw new Error(`DRIVE_QUERY_${res.status}`);
  const data = (await res.json()) as {
    files?: Array<{ id: string; name: string; modifiedTime?: string }>;
  };
  return data.files ?? [];
}

async function downloadDriveFileJson(accessToken: string, fileId: string): Promise<BackupPayload> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (res.status === 401) throw new Error('TOKEN_EXPIRED');
  if (!res.ok) throw new Error(`DRIVE_RESTORE_${res.status}`);
  return (await res.json()) as BackupPayload;
}

export async function restoreBackupFromDrive(
  accessToken: string,
  username?: string
): Promise<BackupPayload> {
  const files = await listDriveBackupFiles(accessToken);
  if (files.length === 0) throw new Error('NO_BACKUP_FOUND');

  const preferredName = getBackupFilename(username);
  const ordered = [
    ...files.filter((f) => f.name === preferredName),
    ...files.filter((f) => f.name === BACKUP_FILENAME && f.name !== preferredName),
    ...files.filter((f) => f.name !== preferredName && f.name !== BACKUP_FILENAME),
  ];

  let firstValid: BackupPayload | null = null;
  for (const f of ordered) {
    try {
      const payload = await downloadDriveFileJson(accessToken, f.id);
      if (!firstValid) firstValid = payload;
      if (isBackupPayloadNonEmpty(payload)) {
        return payload;
      }
    } catch (err) {
      if (String(err).includes('TOKEN_EXPIRED')) throw err;
    }
  }

  if (firstValid) return firstValid;
  throw new Error('NO_BACKUP_FOUND');
}

export async function exportLocalBackupFile(payload: BackupPayload): Promise<void> {
  const file = new File(Paths.cache, `jzdanakam-${Date.now()}.json`);
  file.write(JSON.stringify(payload, null, 2));
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Export Jzdanakam Backup',
    });
  }
}

export async function importLocalBackupFile(): Promise<BackupPayload | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }
  const asset = result.assets[0];
  const file = new File(asset.uri);
  const content = await file.text();
  const parsed = JSON.parse(content) as BackupPayload;
  if (!parsed || !Array.isArray(parsed.wallets) || !Array.isArray(parsed.transactions)) {
    throw new Error('INVALID_BACKUP_FILE');
  }
  return parsed;
}
