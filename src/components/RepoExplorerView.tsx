import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderOpen, Search } from 'lucide-react';
import {
  ALL_REPO_FILES,
  downloadAndroidRepoZip,
  downloadLibraryModuleOnlyZip,
  RepoFile,
} from '../repo/repoBundle';

type ModuleFilter = 'all' | 'library' | 'demo' | 'tests' | 'root';

export const RepoExplorerView: React.FC = () => {
  const [filter, setFilter] = useState<ModuleFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedPath, setSelectedPath] = useState<string>(
    'secondary-display-ux/src/main/kotlin/com/secondarydisplay/ux/core/display/SimulatedDisplayController.kt'
  );
  const [copied, setCopied] = useState(false);

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_REPO_FILES.filter((file) => {
      if (filter !== 'all' && file.module !== filter) return false;
      if (!q) return true;
      return (
        file.path.toLowerCase().includes(q) ||
        file.summary.toLowerCase().includes(q)
      );
    });
  }, [filter, query]);

  const activeFile: RepoFile =
    filteredFiles.find((f) => f.path === selectedPath) ??
    ALL_REPO_FILES.find((f) => f.path === selectedPath) ??
    ALL_REPO_FILES[0];

  const handleCopyFile = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback if clipboard API is unavailable
    }
  };

  const lines = activeFile.content.split('\n');

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0 bg-[#F8FAFC]">
      {/* File Tree Sidebar */}
      <aside className="w-full lg:w-[320px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col min-h-0">
        <div className="p-4 border-b border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Android Kotlin Repository
            </h2>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {ALL_REPO_FILES.length} files
            </span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter files or classes..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(
              [
                ['all', 'All'],
                ['library', 'Library'],
                ['demo', 'Demo'],
                ['tests', 'Tests'],
                ['root', 'Gradle'],
              ] as Array<[ModuleFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {filteredFiles.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No repository files match "{query}".
            </div>
          ) : (
            filteredFiles.map((file) => {
              const fileName = file.path.split('/').pop() ?? file.path;
              const dirPath = file.path.includes('/')
                ? file.path.slice(0, file.path.lastIndexOf('/'))
                : 'root';
              const isSelected = activeFile.path === file.path;

              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left px-4 py-2.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50/70 text-blue-950'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCode2
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-blue-600' : 'text-slate-400'
                      }`}
                    />
                    <span className="text-xs font-medium font-mono truncate">
                      {fileName}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5 pl-5.5">
                    {dirPath}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Code Viewer Pane */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <div className="px-6 py-4 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <FolderOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-mono truncate">{activeFile.path}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums shrink-0">{lines.length} lines</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">minSdk 28 / compileSdk 35</span>
            </div>
            <p className="text-xs text-slate-600 mt-1">{activeFile.summary}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyFile}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy File
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void downloadLibraryModuleOnlyZip()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Module Only ZIP
            </button>
            <button
              type="button"
              onClick={() => void downloadAndroidRepoZip()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Full Repo ZIP
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-[#0F172A] text-slate-100 p-5">
          <pre className="text-xs leading-relaxed font-mono">
            {lines.map((line, index) => (
              <div key={index} className="flex">
                <span className="w-10 shrink-0 select-none text-right pr-4 text-slate-500 tabular-nums">
                  {index + 1}
                </span>
                <code className="whitespace-pre text-slate-100">{line || ' '}</code>
              </div>
            ))}
          </pre>
        </div>
      </div>
    </div>
  );
};
