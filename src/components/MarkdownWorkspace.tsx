import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileText,
  RefreshCw,
} from "lucide-react";
import { useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ProcessedDocument, ViewMode } from "../types";

interface MarkdownWorkspaceProps {
  doc: ProcessedDocument | null;
  editedMarkdown: string;
  outputFilename: string;
  onChangeMarkdown: (value: string) => void;
  onChangeFilename: (value: string) => void;
  onDownload: () => void;
  onTrySample: () => void;
  onTriggerUpload: () => void;
  onRetry: () => void;
  isProcessing: boolean;
  error: string | null;
  hasSelectedFile: boolean;
}

export function MarkdownWorkspace({
  doc,
  editedMarkdown,
  outputFilename,
  onChangeMarkdown,
  onChangeFilename,
  onDownload,
  onTrySample,
  onTriggerUpload,
  onRetry,
  isProcessing,
  error,
  hasSelectedFile,
}: MarkdownWorkspaceProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("preview");
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!editedMarkdown) return;
    try {
      await navigator.clipboard.writeText(editedMarkdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const lineCount = editedMarkdown ? editedMarkdown.split("\n").length : 0;
  const wordCount = editedMarkdown.trim()
    ? editedMarkdown.trim().split(/\s+/).length
    : 0;
  const charCount = editedMarkdown.length;

  return (
    <section
      aria-label="Markdown output workspace"
      className="flex flex-col rounded-xl border border-slate-200 bg-white min-h-[620px] overflow-hidden"
    >
      {/* Workspace Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode("preview")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === "preview"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Preview
            </button>
            <button
              type="button"
              onClick={() => setViewMode("split")}
              className={`hidden sm:inline-flex rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === "split"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Split View
            </button>
            <button
              type="button"
              onClick={() => setViewMode("raw")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === "raw"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Raw .md
            </button>
          </div>

          {doc && (
            <div className="hidden lg:flex items-center gap-1.5 min-w-0 max-w-[260px]">
              <label htmlFor="output-filename" className="sr-only">
                Download filename
              </label>
              <input
                id="output-filename"
                type="text"
                value={outputFilename}
                onChange={(e) => onChangeFilename(e.target.value)}
                aria-label="Output Markdown filename"
                className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 focus:border-indigo-600 focus:bg-white focus:outline-none"
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!editedMarkdown || isProcessing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy Markdown</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onDownload}
            disabled={!editedMarkdown || isProcessing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download .md</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        {error && !isProcessing && (
          <div className="m-5 flex items-start justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900">
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                aria-hidden="true"
              />
              <div>
                <p className="font-medium">Unable to process PDF</p>
                <p className="mt-0.5 text-red-700">{error}</p>
              </div>
            </div>
            {hasSelectedFile && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        {isProcessing ? (
          <div className="flex-1 p-6 md:p-8 space-y-6" aria-busy="true">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-900">
                  Reading PDF and removing answers...
                </span>
                <span className="font-mono text-xs text-slate-500">
                  Formatting Markdown
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full w-2/3 animate-pulse rounded-full bg-indigo-600" />
              </div>
            </div>

            <div className="space-y-4 pt-2">
              <div className="h-7 w-2/5 rounded bg-slate-100 animate-pulse" />
              <div className="h-4 w-4/5 rounded bg-slate-100 animate-pulse" />
              <div className="pt-2 space-y-2.5">
                <div className="h-4 w-full rounded bg-slate-100 animate-pulse" />
                <div className="h-4 w-11/12 rounded bg-slate-100 animate-pulse" />
                <div className="h-4 w-3/4 rounded bg-slate-100 animate-pulse" />
              </div>
              <div className="pt-3 space-y-2.5">
                <div className="h-4 w-5/6 rounded bg-slate-100 animate-pulse" />
                <div className="h-4 w-2/3 rounded bg-slate-100 animate-pulse" />
                <div className="h-4 w-4/5 rounded bg-slate-100 animate-pulse" />
              </div>
            </div>
          </div>
        ) : !doc ? (
          <div className="flex-1 flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600">
              <FileText className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold text-slate-900 text-balance">
              Clean Markdown without answer keys
            </h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
              Upload any exam, workbook, or practice sheet PDF on the left.
              BlankPage strips inline solutions, answer keys, and marked choices,
              then lets you review and download the clean{" "}
              <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
                .md
              </code>{" "}
              file.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onTriggerUpload}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Choose PDF File
              </button>
              <button
                type="button"
                onClick={onTrySample}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Try Sample Quiz PDF
              </button>
            </div>
          </div>
        ) : (
          <div
            className={`flex-1 grid ${
              viewMode === "split"
                ? "grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
                : "grid-cols-1"
            }`}
          >
            {(viewMode === "raw" || viewMode === "split") && (
              <div className="flex flex-col min-h-[520px] bg-slate-50/60">
                <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-2 text-xs font-medium text-slate-500">
                  <span>Markdown Source (Editable)</span>
                  <span className="font-mono tabular-nums">
                    {lineCount} lines
                  </span>
                </div>
                <textarea
                  value={editedMarkdown}
                  onChange={(e) => onChangeMarkdown(e.target.value)}
                  spellCheck={false}
                  aria-label="Editable Markdown source"
                  className="flex-1 w-full resize-none bg-transparent p-5 font-mono text-[13px] leading-relaxed text-slate-800 focus:outline-none"
                />
              </div>
            )}

            {(viewMode === "preview" || viewMode === "split") && (
              <div className="flex flex-col min-h-[520px] bg-white">
                {viewMode === "split" && (
                  <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-2 text-xs font-medium text-slate-500">
                    <span>Rendered Document Preview</span>
                    <span>GitHub-Flavored Markdown</span>
                  </div>
                )}
                <div className="flex-1 overflow-y-auto px-6 py-6 md:px-8 md:py-7">
                  <article className="markdown-preview max-w-none">
                    <Markdown remarkPlugins={[remarkGfm]}>
                      {editedMarkdown}
                    </Markdown>
                  </article>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Workspace Metadata Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-xs text-slate-500">
        {doc ? (
          <>
            <div className="flex flex-wrap items-center gap-2 tabular-nums">
              <span className="font-medium text-slate-700">
                {doc.questionsPreserved} questions preserved
              </span>
              <span aria-hidden="true">·</span>
              <span>{doc.answersRemovedCount} answers stripped</span>
              <span aria-hidden="true">·</span>
              <span>{wordCount} words</span>
              <span aria-hidden="true">·</span>
              <span>{charCount} chars</span>
            </div>
            <div className="font-mono text-slate-600 truncate max-w-[240px]">
              {outputFilename}
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2">
            <span>Supports exams, quizzes, worksheets, and study guides up to 25 MB</span>
          </div>
        )}
      </div>
    </section>
  );
}
