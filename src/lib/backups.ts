import { call } from "./backend";

export interface BackupInfo {
  name: string;
  path: string;
  bytes: number;
  modified_ms: number;
}

export const listBackups = () => call<BackupInfo[]>("backup_list");
export const backupFolder = () => call<string>("backup_folder");
export const createBackup = () => call<BackupInfo>("backup_create");
export const restoreBackup = (name: string) => call<BackupInfo>("backup_restore", { name });

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
