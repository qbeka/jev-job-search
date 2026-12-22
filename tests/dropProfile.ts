import { rmSync } from "node:fs";

/** Deletes a test's temporary Chrome folder. Chrome's helpers can still be writing to it after the main process is gone, and a leftover temp folder is no reason to fail a run. */
export function dropProfile(dir: string): void {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    // The system clears its temp folder.
  }
}
