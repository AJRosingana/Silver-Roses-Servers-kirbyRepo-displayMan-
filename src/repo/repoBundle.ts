import JSZip from 'jszip';
import { GRADLE_AND_DOCS_FILES, RepoFile } from './gradleAndDocs';
import { DISPLAY_SOURCE_FILES } from './displaySources';
import { CURSOR_UI_AND_TEST_FILES } from './cursorUiAndTests';

export type { RepoFile };

export const REPO_NAME = 'android-secondary-display-ux';
export const MODULE_ONLY_NAME = 'secondary-display-ux-module';

export const ALL_REPO_FILES: RepoFile[] = [
  ...GRADLE_AND_DOCS_FILES,
  ...DISPLAY_SOURCE_FILES,
  ...CURSOR_UI_AND_TEST_FILES,
];

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/**
 * Exports the complete standalone GitHub repository (library + demo app + JitPack + GitHub Actions CI).
 */
export async function downloadAndroidRepoZip(): Promise<void> {
  const zip = new JSZip();
  const rootFolder = zip.folder(REPO_NAME);
  if (!rootFolder) return;

  for (const file of ALL_REPO_FILES) {
    rootFolder.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(blob, `${REPO_NAME}.zip`);
}

/**
 * Exports ONLY the reusable :secondary-display-ux library module + unit tests
 * for dropping directly into kirbyRepo or any other multi-module Android workspace.
 */
export async function downloadLibraryModuleOnlyZip(): Promise<void> {
  const zip = new JSZip();
  const libraryFiles = ALL_REPO_FILES.filter(
    (file) => file.path.startsWith('secondary-display-ux/')
  );

  for (const file of libraryFiles) {
    zip.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(blob, `${MODULE_ONLY_NAME}.zip`);
}
