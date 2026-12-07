import { useState } from 'react';
import { Download } from 'lucide-react';
import { IntegrationGuideView } from './components/IntegrationGuideView';
import { RepoExplorerView } from './components/RepoExplorerView';
import { SimulatorWorkspace } from './components/SimulatorWorkspace';
import { UnitTestsView } from './components/UnitTestsView';
import { downloadAndroidRepoZip } from './repo/repoBundle';

type ActiveSection = 'simulator' | 'library' | 'tests' | 'integration';

export default function App() {
  const [section, setSection] = useState<ActiveSection>('simulator');
  const [exporting, setExporting] = useState(false);

  const handleDownloadZip = async () => {
    setExporting(true);
    try {
      await downloadAndroidRepoZip();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="h-14 shrink-0 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => setSection('simulator')}
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          SecondaryDisplay UX
        </button>

        {/* Zone 2: 4 concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-6 overflow-x-auto"
        >
          {(
            [
              ['simulator', 'Simulator'],
              ['library', 'Kotlin Library'],
              ['tests', 'Unit Tests'],
              ['integration', 'Integration'],
            ] as Array<[ActiveSection, string]>
          ).map(([id, label]) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                  active
                    ? 'text-slate-900 border-[#2563EB]'
                    : 'text-slate-500 border-transparent hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA button */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => void handleDownloadZip()}
            disabled={exporting}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Packaging...' : 'Download Repo ZIP'}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-h-0">
        {section === 'simulator' && <SimulatorWorkspace />}
        {section === 'library' && <RepoExplorerView />}
        {section === 'tests' && <UnitTestsView />}
        {section === 'integration' && <IntegrationGuideView />}
      </main>
    </div>
  );
}
