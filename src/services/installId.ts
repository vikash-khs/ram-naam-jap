import * as FileSystem from "expo-file-system/legacy";

/**
 * An ID for this installation, kept in the cache folder. Android never copies the cache folder into a backup, so a
 * phone restored from another phone's backup gets its own ID and the two never share a jap-ledger entry. If the cache
 * is cleared, a new ID simply starts a new entry; the old entry stays counted.
 */
let cached: string | null = null;
const FILE = "ram-naam-install-id.txt";

export async function getInstallId(): Promise<string> {
  if (cached) return cached;
  const random = () => "i" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  try {
    const dir = FileSystem.cacheDirectory;
    if (!dir) return (cached = random());
    const path = dir + FILE;
    const info = await FileSystem.getInfoAsync(path);
    if (info.exists) {
      const value = (await FileSystem.readAsStringAsync(path)).trim();
      if (/^[A-Za-z0-9]{6,40}$/.test(value)) return (cached = value);
    }
    const id = random();
    await FileSystem.writeAsStringAsync(path, id);
    return (cached = id);
  } catch {
    return (cached = random());
  }
}
