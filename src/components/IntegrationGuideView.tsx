import React, { useState } from 'react';
import { Check, Copy, Download, Package } from 'lucide-react';
import {
  downloadAndroidRepoZip,
  downloadLibraryModuleOnlyZip,
} from '../repo/repoBundle';

interface SnippetBlockProps {
  title: string;
  description: string;
  code: string;
}

const SnippetBlock: React.FC<SnippetBlockProps> = ({ title, description, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{description}</p>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              Copied
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              Copy
            </>
          )}
        </button>
      </div>
      <div className="bg-[#0F172A] p-4 overflow-x-auto">
        <pre className="text-xs font-mono text-slate-100 leading-relaxed">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
};

export const IntegrationGuideView: React.FC = () => {
  return (
    <div className="flex-1 overflow-y-auto bg-[#F8FAFC]">
      <div className="max-w-[980px] mx-auto px-6 py-8 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
              Standalone GitHub Library & Multi-Project Integration
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Export the project-agnostic library as its own GitHub repository (with JitPack & CI AAR publishing) or drop the module directly into kirbyRepo and future Android projects.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void downloadLibraryModuleOnlyZip()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Package className="w-3.5 h-3.5" />
              Module-Only ZIP
            </button>
            <button
              type="button"
              onClick={() => void downloadAndroidRepoZip()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Full GitHub Repo ZIP
            </button>
          </div>
        </div>

        <div className="space-y-6">
          <SnippetBlock
            title="01. Push Standalone Reusable Library to GitHub"
            description="Includes jitpack.yml, GitHub Actions CI (.aar artifact + unit tests), and neutral com.secondarydisplay.ux namespace."
            code={`unzip android-secondary-display-ux.zip
cd android-secondary-display-ux
git init -b main
git add .
git commit -m "Initial standalone SecondaryDisplay UX Android Kotlin library"
git tag v1.0.0
git remote add origin https://github.com/<your-username>/android-secondary-display-ux.git
git push -u origin main --tags`}
          />

          <SnippetBlock
            title="02. Reuse in Any Future Android Project via JitPack"
            description="Once tagged on GitHub, import the library into any Android project with one Gradle line."
            code={`// settings.gradle.kts
dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
        maven("https://jitpack.io")
    }
}

// app/build.gradle.kts
dependencies {
    implementation("com.github.<your-username>:android-secondary-display-ux:v1.0.0")
}`}
          />

          <SnippetBlock
            title="03. Local Composite Build or Drop-In Module for kirbyRepo"
            description="Develop Kirby's UX overlay side-by-side with the standalone library, or drop in the Module-Only ZIP."
            code={`// Option A: Local Gradle Composite Build (kirbyRepo/settings.gradle.kts)
includeBuild("../android-secondary-display-ux") {
    dependencySubstitution {
        substitute(module("com.github.secondarydisplay:secondary-display-ux"))
            .using(project(":secondary-display-ux"))
    }
}

// Option B: Drop-in Module-Only ZIP (extract secondary-display-ux/ inside kirbyRepo)
include(":secondary-display-ux")`}
          />

          <SnippetBlock
            title="04. Connect Kirby (or Any App Companion) via CompanionRiderAdapter"
            description="Keep host mascot/HUD logic decoupled from the standalone library while preserving non-superseding isolation."
            code={`val displayHost = IsolatedDisplayHost(
    context = this,
    strategy = HostStrategy.SYSTEM_OVERLAY, // or EMBEDDED_CONTAINER / VIRTUAL_DISPLAY_PRESENTATION
    embeddedContainer = hudStageContainer
).also { host ->
    host.bindView(secondaryDisplaySurface)
    lifecycle.addObserver(host)
}

val displayController = SimulatedDisplayController(
    viewport = ViewportSize(screenWidthPx, screenHeightPx),
    lifecycleHook = displayHost,
    riderAdapter = KirbyCompanionAdapter(cursorEngine) { status ->
        hudStatusView.text = status
    }
)
secondaryDisplaySurface.attachController(displayController)

displayController.startRideInSequence(
    scope = lifecycleScope,
    entryEdge = DockEdge.RIGHT,
    postRideBehavior = PostRideBehavior.MODULATE_OFF_SCREEN
)`}
          />
        </div>
      </div>
    </div>
  );
};
