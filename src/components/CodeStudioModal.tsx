import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileCode,
  Laptop,
  Play,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  Tablet,
  Terminal,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  CODER_STACK_OPTIONS,
  CoderFile,
  CoderParameters,
  CoderPersistenceMode,
  CoderProjectResult,
  CoderScope,
  CoderStack,
  CoderThinkingLevel,
  CoderUiStyle,
  injectSandboxTelemetryBridge,
} from '../data/fridayData';

interface ConsoleEntry {
  id: string;
  level: 'log' | 'info' | 'warn' | 'error' | 'runtime-error' | 'ready';
  message: string;
  elapsedMs: number;
}

type ViewportSize = 'desktop' | 'tablet' | 'mobile';
type WorkspaceTab = 'split' | 'preview' | 'code' | 'console';

const STARTER_PROMPTS = [
  {
    label: 'E-Commerce Store',
    prompt: 'Build an interactive e-commerce store app with product search, category filters, live cart, quantity steppers, and checkout confirmation',
  },
  {
    label: 'Snake Arcade Game',
    prompt: 'Build a neon Snake arcade game on Canvas with keyboard & mobile D-pad controls, speed selector, and high score',
  },
  {
    label: 'Drawing Canvas',
    prompt: 'Build a sketch and whiteboard drawing canvas app with color palette, brush size slider, eraser, clear board, and PNG download',
  },
  {
    label: 'Habit & Fitness',
    prompt: 'Build a daily habit and fitness streak tracker app with completion progress bar, streak counters, and custom habits',
  },
  {
    label: 'Notes & Recipe Book',
    prompt: 'Build a personal notes and recipe organizer app with live search, pin to top, word count, and local saving',
  },
  {
    label: 'EMI & Unit Converter',
    prompt: 'Build a smart loan EMI calculator, BMI checker, and metric/imperial unit converter utility app',
  },
  {
    label: 'Expense Tracker',
    prompt: 'Build an interactive personal expense and budget tracker with categories, live balance summary, and filterable ledger',
  },
  {
    label: 'Scientific Calculator',
    prompt: 'Build a precision calculator with keyboard support, bracket expressions, and clickable calculation history',
  },
  {
    label: 'Pomodoro Timer',
    prompt: 'Build a focus Pomodoro timer with 25m focus, 5m short break, 15m long break, and session counter',
  },
  {
    label: 'Tic-Tac-Toe Arena',
    prompt: 'Build an interactive Tic-Tac-Toe game with smart CPU opponent, 2-player toggle, and live scoreboard',
  },
  {
    label: 'REST API Workbench',
    prompt: 'Build a Node Express REST API backend with validated CRUD routes and an interactive API tester workbench',
  },
  {
    label: 'SQL Schema Explorer',
    prompt: 'Build a relational SQL schema with normalized tables, indexes, seed data, and an interactive SQL query explorer',
  },
];

function rebuildEntryHtmlFromFiles(currentHtml: string, files: CoderFile[], stack: CoderStack): string {
  const htmlFile = files.find((f) => f.path.toLowerCase().endsWith('.html'));
  let baseHtml = htmlFile ? htmlFile.content : currentHtml;

  // If user edited styles.css or app.js directly in the editor, keep standalone srcDoc synchronized
  const cssFile = files.find((f) => f.path.toLowerCase() === 'styles.css' || f.language === 'css');
  const jsFile = files.find((f) => f.path.toLowerCase() === 'app.js' || f.language === 'javascript');

  if (htmlFile && cssFile && !baseHtml.includes(cssFile.content) && /<\/head>/i.test(baseHtml)) {
    const styleMatch = baseHtml.match(/<style>[\s\S]*?<\/style>/i);
    if (styleMatch) {
      baseHtml = baseHtml.replace(/<style>[\s\S]*?<\/style>/i, `<style>\n${cssFile.content}\n</style>`);
    }
  }
  if (htmlFile && jsFile && !baseHtml.includes(jsFile.content) && /<\/body>/i.test(baseHtml)) {
    const scripts = baseHtml.match(/<script>[\s\S]*?<\/script>/gi);
    if (scripts && scripts.length > 0) {
      const lastScript = scripts[scripts.length - 1];
      const idx = baseHtml.lastIndexOf(lastScript);
      if (idx >= 0) {
        baseHtml =
          baseHtml.slice(0, idx) +
          `<script>\n${jsFile.content.replace(/<\/script>/gi, '<\\/script>')}\n</script>` +
          baseHtml.slice(idx + lastScript.length);
      }
    }
  }

  // If editing App.tsx in react-tailwind stack and no explicit html edit overrides it
  if (stack === 'react-tailwind') {
    const tsxFile = files.find((f) => /\.(jsx|tsx)$/i.test(f.path));
    if (tsxFile && baseHtml.includes('type="text/babel"')) {
      const cleaned = tsxFile.content
        .replace(/^import\s+.*?from\s+['"][^'"]+['"];?\s*$/gm, '')
        .replace(/export\s+default\s+function\s+([A-Za-z0-9_]+)/g, 'function $1')
        .replace(/export\s+default\s+([A-Za-z0-9_]+);?/g, 'const __DefaultExport = $1;')
        .replace(/export\s+(const|function|class)\s+/g, '$1 ');
      baseHtml = baseHtml.replace(
        /<script type="text\/babel"[\s\S]*?<\/script>/i,
        `<script type="text/babel" data-presets="react,typescript">
const { useState, useEffect, useRef, useMemo, useCallback } = React;
${cleaned}
const RootComp = typeof __DefaultExport !== 'undefined' ? __DefaultExport : (typeof App !== 'undefined' ? App : null);
if (RootComp) ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(RootComp));
</script>`
      );
    }
  }

  return baseHtml;
}

export const CodeStudioModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  params: CoderParameters;
  onUpdateParams: (next: CoderParameters) => void;
  project: CoderProjectResult | null;
  onSaveProject: (proj: CoderProjectResult) => void;
  onPostProjectToChat: (proj: CoderProjectResult) => void;
}> = ({
  isOpen,
  onClose,
  params,
  onUpdateParams,
  project,
  onSaveProject,
  onPostProjectToChat,
}) => {
  const [promptInput, setPromptInput] = useState('');
  const [modifyExisting, setModifyExisting] = useState(false);
  const [showParamsDrawer, setShowParamsDrawer] = useState(true);
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('split');
  const [viewport, setViewport] = useState<ViewportSize>('desktop');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isFixing, setIsFixing] = useState(false);
  const [isRunning, setIsRunning] = useState(true);
  const [runCounter, setRunCounter] = useState(1);
  const [consoleLogs, setConsoleLogs] = useState<ConsoleEntry[]>([]);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [copiedFile, setCopiedFile] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const autoFixAttemptsRef = useRef(0);

  const activeRunId = useMemo(
    () => `${project?.id || 'empty'}-run-${runCounter}`,
    [project?.id, runCounter]
  );

  const wrappedSrcDoc = useMemo(() => {
    if (!project || !isRunning) return '';
    return injectSandboxTelemetryBridge(project.entryHtml, activeRunId);
  }, [project, isRunning, activeRunId]);

  const capturedErrors = useMemo(
    () =>
      consoleLogs
        .filter((l) => l.level === 'runtime-error' || l.level === 'error')
        .map((l) => l.message),
    [consoleLogs]
  );

  const handleRunLive = useCallback(() => {
    if (!project) return;
    setConsoleLogs([]);
    setIsRunning(true);
    setRunCounter((c) => c + 1);
  }, [project]);

  const handleFixErrors = useCallback(
    async (explicitErrors?: string[]) => {
      if (!project || isFixing) return;
      const errList =
        explicitErrors && explicitErrors.length > 0
          ? explicitErrors
          : capturedErrors.length > 0
          ? capturedErrors
          : ['Ensure safe storage access and clean DOM bindings'];
      setIsFixing(true);
      setStatusBanner('Coder Agent is diagnosing and repairing runtime errors...');
      try {
        const res = await fetch('/api/friday/coder/fix', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            originalPrompt: project.prompt || project.title,
            errors: errList,
            files: project.files,
            entryHtml: project.entryHtml,
            params,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const updatedProject: CoderProjectResult = {
          ...project,
          files: Array.isArray(data.files) && data.files.length > 0 ? data.files : project.files,
          entryHtml: data.entryHtml || project.entryHtml,
          selfChecks: [
            ...(project.selfChecks || []),
            `Auto-Fixed: ${data.fixSummary || 'Runtime patched cleanly'}`,
          ].slice(0, 6),
        };
        onSaveProject(updatedProject);
        setConsoleLogs([]);
        setIsRunning(true);
        setRunCounter((c) => c + 1);
        setStatusBanner(data.fixSummary || 'Repaired runtime errors and re-ran app.');
      } catch {
        setStatusBanner('Could not reach auto-fix endpoint. Check code editor for details.');
      } finally {
        setIsFixing(false);
      }
    },
    [project, isFixing, capturedErrors, params, onSaveProject]
  );

  // Listen strictly to postMessages originating from our active sandboxed preview iframe
  useEffect(() => {
    if (!isOpen) return;
    const onMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const payload = event.data;
      if (!payload || payload.type !== 'FRIDAY_SANDBOX_LOG' || payload.fridayRunId !== activeRunId) {
        return;
      }
      const entry: ConsoleEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        level: payload.level || 'log',
        message: String(payload.message || ''),
        elapsedMs: Number(payload.elapsedMs || 0),
      };
      setConsoleLogs((prev) => [...prev.slice(-80), entry]);

      if (
        (entry.level === 'runtime-error' || entry.level === 'error') &&
        params.autoFix &&
        autoFixAttemptsRef.current < 2 &&
        !isFixing
      ) {
        autoFixAttemptsRef.current += 1;
        void handleFixErrors([entry.message]);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isOpen, activeRunId, params.autoFix, isFixing, handleFixErrors]);

  // Reset file selection if project changes
  useEffect(() => {
    if (project && selectedFileIndex >= project.files.length) {
      setSelectedFileIndex(0);
    }
  }, [project, selectedFileIndex]);

  if (!isOpen) return null;

  const activeFile: CoderFile | undefined = project?.files?.[selectedFileIndex] || project?.files?.[0];

  const handleGenerateApp = async (overridePrompt?: string) => {
    const q = (overridePrompt !== undefined ? overridePrompt : promptInput).trim();
    if (!q || isGenerating) return;
    setIsGenerating(true);
    setStatusBanner(null);
    setConsoleLogs([]);
    autoFixAttemptsRef.current = 0;

    try {
      const res = await fetch('/api/friday/coder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: q,
          params,
          existingFiles: modifyExisting && project ? project.files : undefined,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: CoderProjectResult = await res.json();
      onSaveProject(data);
      setSelectedFileIndex(0);
      setIsRunning(params.autoRun);
      if (params.autoRun) {
        setRunCounter((c) => c + 1);
      }
      setStatusBanner(
        `Built "${data.title}" (${data.files.length} files · ${data.thinkingLevelUsed.toUpperCase()} depth${
          data.latencyMs ? ` · ${data.latencyMs}ms` : ''
        })`
      );
      if (overridePrompt === undefined) {
        setPromptInput('');
      }
    } catch {
      setStatusBanner('Generation failed — please check your prompt and retry.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleFileContentChange = (nextContent: string) => {
    if (!project || !activeFile) return;
    const updatedFiles = project.files.map((f, idx) =>
      idx === selectedFileIndex ? { ...f, content: nextContent } : f
    );
    const updatedEntryHtml =
      activeFile.path.toLowerCase().endsWith('.html')
        ? nextContent
        : rebuildEntryHtmlFromFiles(project.entryHtml, updatedFiles, project.stack);
    onSaveProject({
      ...project,
      files: updatedFiles,
      entryHtml: updatedEntryHtml,
    });
  };

  const handleDownloadHtml = () => {
    if (!project) return;
    const blob = new Blob([project.entryHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'friday-app'}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyActiveFile = () => {
    if (!activeFile) return;
    navigator.clipboard.writeText(activeFile.content).catch(() => {});
    setCopiedFile(true);
    setTimeout(() => setCopiedFile(false), 1600);
  };

  const updateParam = <K extends keyof CoderParameters>(key: K, val: CoderParameters[K]) => {
    onUpdateParams({ ...params, [key]: val });
  };

  return (
    <div className="fixed inset-0 z-50 bg-white dark:bg-[#131417] flex flex-col overflow-hidden">
      <div className="w-full h-[100dvh] bg-white dark:bg-[#131417] border-0 rounded-none flex flex-col overflow-hidden text-slate-900 dark:text-[#e3e3e3] pt-safe pb-safe">
        {/* TOP HEADER BAR */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-[#1a1b1f] flex items-center justify-between gap-3 flex-wrap shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
              <Code2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-semibold truncate">
                  {project ? project.title : 'Friday Code Studio & App Runner'}
                </h2>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-[#9aa0a6] font-mono tabular-nums truncate">
                {project
                  ? `${project.stack} · ${project.files.length} files · ${project.thinkingLevelUsed.toUpperCase()} depth`
                  : `${params.stack} · ${params.thinkingLevel.toUpperCase()} depth · ${params.uiStyle}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setShowParamsDrawer((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition ${
                showParamsDrawer
                  ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-[#a8c7fa] dark:border-blue-500/30'
                  : 'bg-white dark:bg-[#22242a] border-slate-200 dark:border-white/10 text-slate-700 dark:text-[#e3e3e3]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Parameters</span>
            </button>

            {project && (
              <>
                <button
                  type="button"
                  onClick={() => (isRunning ? setIsRunning(false) : handleRunLive())}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
                    isRunning
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-blue-600 hover:bg-blue-500 text-white'
                  }`}
                >
                  {isRunning ? <RefreshCw className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isRunning ? 'Re-Run' : 'Run Live'}</span>
                </button>

                {isRunning && (
                  <button
                    type="button"
                    onClick={() => setIsRunning(false)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#25272e] dark:hover:bg-[#30333c] text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
                    title="Stop sandbox execution"
                  >
                    <Square className="w-3 h-3" />
                    <span>Stop</span>
                  </button>
                )}

                {capturedErrors.length > 0 && (
                  <button
                    type="button"
                    disabled={isFixing}
                    onClick={() => handleFixErrors()}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 transition"
                  >
                    <Wrench className={`w-3.5 h-3.5 ${isFixing ? 'animate-spin' : ''}`} />
                    <span>Auto-Fix ({capturedErrors.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 dark:bg-[#22242a] dark:hover:bg-[#2c2f37] border border-slate-200 dark:border-white/10 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  title="Download self-contained HTML app"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Download HTML</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onPostProjectToChat(project);
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-[#a8c7fa] dark:hover:bg-[#8ab4f8] dark:text-slate-950 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Post to Chat</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-500 dark:text-[#9aa0a6]"
              aria-label="Close Code Studio"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* PROMPT & QUICK STARTERS BAR */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#16171b] space-y-2.5 shrink-0">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="flex-1 flex items-center gap-2 bg-slate-50 dark:bg-[#1e2026] border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 focus-within:border-blue-500">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <input
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleGenerateApp();
                  }
                }}
                placeholder={
                  modifyExisting && project
                    ? `Describe changes to "${project.title}" (e.g., Add CSV export and search bar)...`
                    : 'Describe the app you want Friday to build and run (e.g., Habit tracker with streaks and charts)...'
                }
                className="flex-1 bg-transparent text-xs sm:text-sm outline-none placeholder-slate-400 dark:placeholder-[#7e828a]"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {project && (
                <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-[#c4c7c5] px-2.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1e2026] cursor-pointer select-none whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={modifyExisting}
                    onChange={(e) => setModifyExisting(e.target.checked)}
                    className="accent-blue-600"
                  />
                  <span>Modify current app</span>
                </label>
              )}
              <button
                type="button"
                disabled={isGenerating || !promptInput.trim()}
                onClick={() => handleGenerateApp()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Building...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>{modifyExisting && project ? 'Update & Run' : 'Generate & Run'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-slate-500 dark:text-[#8e918f] mr-1">
                Quick Apps:
              </span>
              {STARTER_PROMPTS.map((sp) => (
                <button
                  key={sp.label}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => {
                    setModifyExisting(false);
                    void handleGenerateApp(sp.prompt);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#22242a] dark:hover:bg-[#2d3038] text-[11px] font-medium text-slate-700 dark:text-[#d1d5db] transition whitespace-nowrap"
                >
                  {sp.label}
                </button>
              ))}
            </div>
            {statusBanner && (
              <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 truncate max-w-md">
                {statusBanner}
              </div>
            )}
          </div>
        </div>

        {/* MAIN BODY: COLLAPSIBLE PARAMETERS + WORKSPACE */}
        <div className="flex-1 min-h-0 min-w-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden overscroll-contain mobile-scroll">
          {/* LEFT PANEL: EXPANDED PARAMETERS & FILES */}
          {showParamsDrawer && (
            <aside className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-[#16171c] overflow-y-auto p-3.5 space-y-4 shrink-0 max-h-[38vh] lg:max-h-none">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8e918f]">
                    Coding Agent Parameters
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-[#9aa0a6]">
                    {params.thinkingLevel.toUpperCase()}
                  </span>
                </div>

                {/* Stack */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-[#c4c7c5] mb-1">
                    Target Stack & Runtime
                  </label>
                  <select
                    value={params.stack}
                    onChange={(e) => updateParam('stack', e.target.value as CoderStack)}
                    className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1f2128] px-2.5 py-1.5 text-xs outline-none"
                  >
                    {CODER_STACK_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Thinking Depth */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-[#c4c7c5] mb-1">
                    Reasoning Depth
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(['low', 'medium', 'high', 'xhigh'] as CoderThinkingLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => updateParam('thinkingLevel', lvl)}
                        className={`py-1.5 rounded-lg text-[11px] font-semibold uppercase border transition ${
                          params.thinkingLevel === lvl
                            ? 'bg-blue-600 text-white border-blue-600 dark:bg-[#a8c7fa] dark:text-slate-950 dark:border-[#a8c7fa]'
                            : 'bg-white dark:bg-[#1f2128] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#c4c7c5]'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Scope & UI Style */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-[#c4c7c5] mb-1">
                      App Scope
                    </label>
                    <select
                      value={params.scope}
                      onChange={(e) => updateParam('scope', e.target.value as CoderScope)}
                      className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1f2128] px-2 py-1.5 text-xs outline-none"
                    >
                      <option value="single-snippet">Single Snippet</option>
                      <option value="interactive-app">Interactive App</option>
                      <option value="multi-file-architecture">Multi-File Project</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-[#c4c7c5] mb-1">
                      UI Aesthetic
                    </label>
                    <select
                      value={params.uiStyle}
                      onChange={(e) => updateParam('uiStyle', e.target.value as CoderUiStyle)}
                      className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1f2128] px-2 py-1.5 text-xs outline-none"
                    >
                      <option value="modern-minimal">Modern Minimal</option>
                      <option value="dark-developer">Dark Developer</option>
                      <option value="editorial-clean">Editorial Clean</option>
                      <option value="glass-studio">Glass Studio</option>
                    </select>
                  </div>
                </div>

                {/* Persistence & Seed */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-[#c4c7c5] mb-1">
                      App State Storage
                    </label>
                    <select
                      value={params.persistenceMode}
                      onChange={(e) =>
                        updateParam('persistenceMode', e.target.value as CoderPersistenceMode)
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1f2128] px-2 py-1.5 text-xs outline-none"
                    >
                      <option value="local-storage-sandbox">Sandbox LocalStorage</option>
                      <option value="in-memory">In-Memory Only</option>
                      <option value="none">Stateless</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-[#c4c7c5] mb-1">
                      Seed (Optional)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={2147483647}
                      value={params.seed === null ? '' : params.seed}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        updateParam('seed', raw === '' ? null : Math.max(0, parseInt(raw, 10) || 0));
                      }}
                      placeholder="Auto"
                      className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1f2128] px-2.5 py-1.5 text-xs font-mono tabular-nums outline-none"
                    />
                  </div>
                </div>

                {/* Execution & Quality Toggles */}
                <div className="space-y-1.5 pt-1">
                  {[
                    { key: 'autoRun' as const, label: 'Auto-run live after build' },
                    { key: 'autoFix' as const, label: 'Auto-fix runtime errors (up to 2x)' },
                    { key: 'includeTests' as const, label: 'Include console self-tests' },
                    { key: 'includeComments' as const, label: 'Include architectural comments' },
                    { key: 'responsiveLayout' as const, label: 'Mobile + desktop responsive UI' },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-[#d1d5db] cursor-pointer py-0.5"
                    >
                      <span>{item.label}</span>
                      <input
                        type="checkbox"
                        checked={params[item.key]}
                        onChange={(e) => updateParam(item.key, e.target.checked)}
                        className="accent-emerald-600"
                      />
                    </label>
                  ))}
                </div>

                {/* Custom Architectural Instructions */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-[#c4c7c5] mb-1">
                    Custom Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={params.customInstructions}
                    onChange={(e) => updateParam('customInstructions', e.target.value)}
                    placeholder="e.g., Use INR currency, include CSV export button, keyboard accessible..."
                    className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1f2128] px-2.5 py-1.5 text-xs outline-none resize-none"
                  />
                </div>
              </div>

              {/* Project Files Explorer */}
              {project && project.files.length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8e918f]">
                    Project Files ({project.files.length})
                  </div>
                  <div className="space-y-1">
                    {project.files.map((f, idx) => {
                      const lineCount = f.content.split('\n').length;
                      return (
                        <button
                          key={f.path}
                          type="button"
                          onClick={() => {
                            setSelectedFileIndex(idx);
                            if (workspaceTab === 'preview' || workspaceTab === 'console') {
                              setWorkspaceTab('split');
                            }
                          }}
                          className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition ${
                            selectedFileIndex === idx
                              ? 'bg-blue-50 text-blue-700 dark:bg-[#232732] dark:text-[#a8c7fa] font-semibold'
                              : 'hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-[#c4c7c5]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileCode className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate font-mono">{f.path}</span>
                          </div>
                          <span className="text-[10px] font-mono tabular-nums opacity-70 shrink-0">
                            {lineCount}L
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </aside>
          )}

          {/* RIGHT WORKSPACE: VIEW SWITCHER + SPLIT EDITOR & SANDBOXED RUNNER */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            {/* Workspace Sub-Toolbar */}
            <div className="px-3.5 py-2 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#18191e] flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'split', label: 'Split View' },
                    { id: 'preview', label: 'Live App' },
                    { id: 'code', label: 'Code Editor' },
                    {
                      id: 'console',
                      label: `Console${consoleLogs.length > 0 ? ` (${consoleLogs.length})` : ''}`,
                    },
                  ] as Array<{ id: WorkspaceTab; label: string }>
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setWorkspaceTab(t.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                      workspaceTab === t.id
                        ? 'bg-slate-900 text-white dark:bg-[#2b2e37] dark:text-white'
                        : 'text-slate-600 dark:text-[#9aa0a6] hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Viewport Switcher for Live Preview */}
              {(workspaceTab === 'split' || workspaceTab === 'preview') && (
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'desktop', Icon: Laptop, label: 'Desktop' },
                      { id: 'tablet', Icon: Tablet, label: 'Tablet' },
                      { id: 'mobile', Icon: Smartphone, label: 'Mobile' },
                    ] as const
                  ).map((vp) => (
                    <button
                      key={vp.id}
                      type="button"
                      onClick={() => setViewport(vp.id)}
                      className={`p-1.5 rounded-lg transition ${
                        viewport === vp.id
                          ? 'bg-blue-50 text-blue-700 dark:bg-[#252a36] dark:text-[#a8c7fa]'
                          : 'text-slate-500 dark:text-[#8e918f] hover:bg-slate-100 dark:hover:bg-white/5'
                      }`}
                      title={`${vp.label} Viewport`}
                    >
                      <vp.Icon className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {!project ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                  <Code2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div className="space-y-1 max-w-md">
                  <h3 className="text-base font-semibold">Write, Build, and Run Apps Live</h3>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-[#9aa0a6]">
                    Describe any web app, calculator, dashboard, game, or API above — or choose a quick app starter to generate and execute it immediately in an isolated sandbox.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
                {/* CODE EDITOR PANE */}
                {(workspaceTab === 'split' || workspaceTab === 'code') && activeFile && (
                  <div
                    className={`flex flex-col min-h-0 bg-[#0d1117] text-[#e6edf3] ${
                      workspaceTab === 'split'
                        ? 'lg:w-1/2 h-1/2 lg:h-full border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/10'
                        : 'w-full h-full'
                    }`}
                  >
                    <div className="px-3 py-2 bg-[#161b22] border-b border-white/10 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[#a8c7fa] truncate">{activeFile.path}</span>
                        <span className="text-[11px] text-[#8b949e] font-mono tabular-nums">
                          {activeFile.content.split('\n').length} lines
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyActiveFile}
                        className="px-2 py-1 rounded bg-[#21262d] hover:bg-[#30363d] text-[11px] flex items-center gap-1 whitespace-nowrap"
                      >
                        {copiedFile ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span className="text-emerald-400">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <textarea
                      value={activeFile.content}
                      onChange={(e) => handleFileContentChange(e.target.value)}
                      spellCheck={false}
                      className="flex-1 w-full bg-[#0d1117] text-[#e6edf3] font-mono text-xs leading-relaxed p-3.5 outline-none resize-none"
                    />
                  </div>
                )}

                {/* LIVE PREVIEW & CONSOLE PANE */}
                {(workspaceTab === 'split' ||
                  workspaceTab === 'preview' ||
                  workspaceTab === 'console') && (
                  <div
                    className={`flex flex-col min-h-0 bg-slate-100 dark:bg-[#0e1015] ${
                      workspaceTab === 'split' ? 'lg:w-1/2 h-1/2 lg:h-full' : 'w-full h-full'
                    }`}
                  >
                    {workspaceTab !== 'console' && (
                      <div className="flex-1 min-h-0 flex items-center justify-center p-2 sm:p-3 overflow-auto">
                        {isRunning ? (
                          <div
                            className={`h-full bg-white rounded-xl overflow-hidden border border-slate-200 dark:border-white/15 shadow-md transition-all ${
                              viewport === 'mobile'
                                ? 'w-[390px] max-w-full'
                                : viewport === 'tablet'
                                ? 'w-[768px] max-w-full'
                                : 'w-full'
                            }`}
                          >
                            <iframe
                              ref={iframeRef}
                              key={activeRunId}
                              title={`${project.title} Live Preview`}
                              srcDoc={wrappedSrcDoc}
                              sandbox="allow-scripts allow-forms allow-modals"
                              className="w-full h-full border-0 bg-white"
                            />
                          </div>
                        ) : (
                          <div className="text-center space-y-2 p-6">
                            <p className="text-xs text-slate-500 dark:text-[#9aa0a6]">
                              Sandbox execution paused.
                            </p>
                            <button
                              type="button"
                              onClick={handleRunLive}
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>Start Live Preview</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* LIVE CONSOLE STRIP / FULL PANEL */}
                    <div
                      className={`border-t border-slate-200 dark:border-white/10 bg-[#0b0d12] text-[#d1d5db] flex flex-col ${
                        workspaceTab === 'console' ? 'flex-1' : 'h-32 shrink-0'
                      }`}
                    >
                      <div className="px-3 py-1.5 bg-[#14171f] border-b border-white/10 flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-2 font-mono">
                          <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Sandbox Console</span>
                          <span className="text-[#8e918f] tabular-nums">
                            {consoleLogs.length} events · {capturedErrors.length} errors
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {capturedErrors.length > 0 && (
                            <button
                              type="button"
                              disabled={isFixing}
                              onClick={() => handleFixErrors()}
                              className="text-amber-400 hover:text-amber-300 font-medium flex items-center gap-1"
                            >
                              <Wrench className="w-3 h-3" />
                              <span>Fix Error</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setConsoleLogs([])}
                            className="text-[#9aa0a6] hover:text-white flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Clear</span>
                          </button>
                        </div>
                      </div>
                      <div className="flex-1 overflow-y-auto p-2 space-y-1 font-mono text-[11px]">
                        {consoleLogs.length === 0 ? (
                          <div className="text-[#6b7280] px-1">
                            Listening for console output and runtime events...
                          </div>
                        ) : (
                          consoleLogs.map((log) => (
                            <div
                              key={log.id}
                              className={`px-2 py-1 rounded flex items-start justify-between gap-2 ${
                                log.level === 'runtime-error' || log.level === 'error'
                                  ? 'bg-red-950/50 text-red-300 border border-red-500/25'
                                  : log.level === 'warn'
                                  ? 'bg-amber-950/40 text-amber-300'
                                  : log.level === 'ready'
                                  ? 'text-emerald-400'
                                  : 'text-[#e5e7eb]'
                              }`}
                            >
                              <span className="break-all">
                                [{log.level}] {log.message}
                              </span>
                              <span className="text-[10px] text-[#6b7280] tabular-nums shrink-0">
                                {log.elapsedMs}ms
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
