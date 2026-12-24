import { ArrowLeft, BarChart3, ShieldCheck, Workflow, Wrench } from 'lucide-react';
import type { ApiHealthState } from '../hooks/useApiHealth';
import { CacheAlignerView } from './CacheAlignerView';
import { BenchmarksView } from './BenchmarksView';
import { ArchitectureView } from './ArchitectureView';
import { Badge } from './UiPrimitives';

export type AdvancedToolTab = 'cache' | 'benchmarks' | 'api';

const TOOL_META: Array<{
  id: AdvancedToolTab;
  label: string;
  when: string;
  icon: typeof ShieldCheck;
}> = [
  {
    id: 'cache',
    label: 'Prompt caching check',
    when: 'Use when building an AI app whose repeated system prompt keeps losing its cache discount because a date or ID changes at the top.',
    icon: ShieldCheck,
  },
  {
    id: 'benchmarks',
    label: 'Local benchmarks',
    when: 'Use to test how fast and tightly the browser-only local trimmer shrinks 7 sample technical files.',
    icon: BarChart3,
  },
  {
    id: 'api',
    label: 'API & setup',
    when: 'Use to check live AI configuration, configure Vercel environment variables, or test the optional web API endpoints.',
    icon: Workflow,
  },
];

interface AdvancedToolsViewProps {
  activeTool: AdvancedToolTab;
  onToolChange: (tool: AdvancedToolTab) => void;
  modelId: string;
  onModelChange: (id: string) => void;
  theme: 'dark' | 'light';
  apiHealth: ApiHealthState;
  onBackToShorten: () => void;
}

export function AdvancedToolsView({
  activeTool,
  onToolChange,
  modelId,
  onModelChange,
  theme,
  apiHealth,
  onBackToShorten,
}: AdvancedToolsViewProps) {
  const current = TOOL_META.find((t) => t.id === activeTool) ?? TOOL_META[0];

  return (
    <div className="hs-fade-in flex flex-col gap-4 min-w-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Badge tone="neutral" className="mb-2">
            <Wrench className="h-3 w-3" aria-hidden="true" /> Optional developer tools
          </Badge>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--hs-text)]">
            Advanced tools
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--hs-text-muted)]">
            Extra utilities for developers and site owners. If you just want to shorten a prompt,
            head back to <strong>Shorten</strong>.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToShorten}
          className="hs-btn-ghost inline-flex shrink-0 items-center gap-1.5 self-start px-3 py-2 text-xs font-medium sm:self-auto"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to Shorten
        </button>
      </div>

      {/* Tool Picker Cards */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3" role="tablist" aria-label="Advanced tools">
        {TOOL_META.map((tool) => {
          const Icon = tool.icon;
          const active = tool.id === activeTool;
          return (
            <button
              key={tool.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onToolChange(tool.id)}
              className={`flex flex-col gap-1.5 rounded-xl border p-3.5 text-left transition-colors ${
                active
                  ? 'border-[var(--hs-accent-border)] bg-[var(--hs-accent-soft)]'
                  : 'border-[var(--hs-border)] bg-[var(--hs-surface)] hover:bg-[var(--hs-surface-hover)]'
              }`}
            >
              <div
                className={`flex items-center gap-2 text-xs font-semibold ${
                  active ? 'text-[var(--hs-accent)]' : 'text-[var(--hs-text)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {tool.label}
              </div>
              <p className="text-[11.5px] leading-relaxed text-[var(--hs-text-muted)]">
                {tool.when}
              </p>
            </button>
          );
        })}
      </div>

      {/* Plain-English Divider */}
      <div className="text-xs text-[var(--hs-text-dim)]">
        Viewing <strong className="text-[var(--hs-text)]">{current.label}</strong>
      </div>

      {activeTool === 'cache' && (
        <CacheAlignerView embedded modelId={modelId} onModelChange={onModelChange} />
      )}
      {activeTool === 'benchmarks' && (
        <BenchmarksView embedded modelId={modelId} onModelChange={onModelChange} theme={theme} />
      )}
      {activeTool === 'api' && <ArchitectureView embedded apiHealth={apiHealth} />}
    </div>
  );
}
