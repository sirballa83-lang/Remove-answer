import { Download, Upload } from "lucide-react";

interface TopBarProps {
  hasResult: boolean;
  onTriggerUpload: () => void;
  onDownload: () => void;
  onTrySample: () => void;
  onReset: () => void;
  isProcessing: boolean;
}

export function TopBar({
  hasResult,
  onTriggerUpload,
  onDownload,
  onTrySample,
  onReset,
  isProcessing,
}: TopBarProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-8 px-6 py-3.5">
        <a
          href="#top"
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 rounded"
        >
          BlankPage
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a
            href="#workspace"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Workspace
          </a>
          <a
            href="#rules"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Removal Rules
          </a>
          <button
            type="button"
            onClick={onTrySample}
            disabled={isProcessing}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
          >
            Sample PDF
          </button>
          <button
            type="button"
            onClick={onReset}
            disabled={isProcessing}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
          >
            Reset
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          {hasResult ? (
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download .md</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onTriggerUpload}
              disabled={isProcessing}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Upload PDF</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
