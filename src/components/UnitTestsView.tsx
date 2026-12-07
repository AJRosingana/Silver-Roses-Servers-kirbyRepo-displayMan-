import React, { useEffect, useState } from 'react';
import { CheckCircle2, Play, XCircle } from 'lucide-react';
import { runBehavioralVerificationSuite, TestCaseResult } from '../engine/testRunner';
import { ALL_REPO_FILES } from '../repo/repoBundle';

export const UnitTestsView: React.FC = () => {
  const [results, setResults] = useState<TestCaseResult[]>([]);
  const [selectedTestFile, setSelectedTestFile] = useState<string>(
    'secondary-display-ux/src/test/kotlin/com/secondarydisplay/ux/core/display/SimulatedDisplayControllerTest.kt'
  );

  const testFiles = ALL_REPO_FILES.filter((f) => f.module === 'tests');
  const activeKotlinTest =
    testFiles.find((f) => f.path === selectedTestFile) ?? testFiles[0];

  const handleRunSuite = () => {
    setResults(runBehavioralVerificationSuite());
  };

  useEffect(() => {
    handleRunSuite();
  }, []);

  const passedCount = results.filter((r) => r.passed).length;
  const totalDuration = results.reduce((sum, r) => sum + r.durationMs, 0);

  return (
    <div className="flex-1 overflow-y-auto bg-[#F8FAFC]">
      <div className="max-w-[1200px] mx-auto px-6 py-8 space-y-8">
        {/* Header Row */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
              State Machine & Physics Unit Tests
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Verify display bounds clamping, ride-in transitions, trailing cursor formation spacing, city-zone peel-off, and non-superseding isolation.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunSuite}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Run Verification Suite
          </button>
        </div>

        {/* Summary Metrics Row (Clean Typographic Grid, Zero Pill Boxes) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 bg-white border border-slate-200 rounded-xl p-5">
          <div>
            <span className="text-xs text-slate-500">Verification Status</span>
            <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
              {passedCount} / {results.length} Passed
            </div>
          </div>
          <div>
            <span className="text-xs text-slate-500">Total Execution Time</span>
            <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
              {totalDuration.toFixed(2)} ms
            </div>
          </div>
          <div>
            <span className="text-xs text-slate-500">Gradle Test Command</span>
            <div className="text-xs font-mono text-slate-800 mt-2 truncate">
              ./gradlew :secondary-display-ux:testDebugUnitTest
            </div>
          </div>
        </div>

        {/* Behavioral Assertion Results Table */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Live Behavioral Assertion Results
            </h2>
            <span className="text-xs text-slate-500">
              Executed directly against controller & trailing engine
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                  <th className="py-2.5 px-5 font-medium">Test Suite & Assertion</th>
                  <th className="py-2.5 px-4 font-medium">Result</th>
                  <th className="py-2.5 px-4 font-medium">Measured Outcome</th>
                  <th className="py-2.5 px-5 font-medium text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {results.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5">
                      <div className="font-medium text-slate-900">{item.name}</div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {item.suite}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {item.passed ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Pass
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-rose-700 font-medium">
                          <XCircle className="w-3.5 h-3.5" />
                          Fail
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                      {item.detail}
                    </td>
                    <td className="py-3 px-5 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {item.durationMs.toFixed(2)} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* JUnit 4 Kotlin Test Files Preview */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Bundled JUnit 4 Kotlin Test Sources
            </h2>
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
              {testFiles.map((tf) => {
                const shortName = tf.path.split('/').pop() ?? tf.path;
                const active = activeKotlinTest.path === tf.path;
                return (
                  <button
                    key={tf.path}
                    type="button"
                    onClick={() => setSelectedTestFile(tf.path)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {shortName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl bg-[#0F172A] border border-slate-800 overflow-x-auto p-5">
            <pre className="text-xs font-mono leading-relaxed text-slate-100">
              <code>{activeKotlinTest.content}</code>
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
};
