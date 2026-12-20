import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { BackupPayload } from '../types';

const BACKUP_FILENAME = 'jzdanakam_backup.json';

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
  ios: '1097351210121-bsk5mp82g896k6pjhb01ekbvralbarur.apps.googleusercontent.com',
  android: '1097351210121-7fr0s1jjl3qu1ueujhes8lje7nve1ab2.apps.googleusercontent.com',
  web: '1097351210121-glmjp9ul4vfa45hhsvemnmmpajff8eh6.apps.googleusercontent.com',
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

async function findDriveBackupFileId(accessToken: string): Promise<string | null> {
  const query = encodeURIComponent(`name='${BACKUP_FILENAME}' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) throw new Error('Failed to query Google Drive');
  const data = (await res.json()) as { files?: Array<{ id: string }> };
  return data.files && data.files.length > 0 ? data.files[0].id : null;
}

export async function uploadBackupToDrive(
  accessToken: string,
  payload: BackupPayload
): Promise<void> {
  const existingId = await findDriveBackupFileId(accessToken);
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
    if (!res.ok) throw new Error('Failed to update Google Drive backup');
    return;
  }

  const boundary = 'jzdanakam_boundary_2026';
  const metadata = JSON.stringify({
    name: BACKUP_FILENAME,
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
  if (!res.ok) throw new Error('Failed to upload Google Drive backup');
}

export async function restoreBackupFromDrive(accessToken: string): Promise<BackupPayload> {
  const fileId = await findDriveBackupFileId(accessToken);
  if (!fileId) throw new Error('NO_BACKUP_FOUND');

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) throw new Error('Failed to download Google Drive backup');
  return (await res.json()) as BackupPayload;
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
