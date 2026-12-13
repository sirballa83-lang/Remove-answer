import {
  CheckCircle2,
  FileUp,
  History,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { MarkdownWorkspace } from "./components/MarkdownWorkspace";
import { TopBar } from "./components/TopBar";
import type { ProcessedDocument, StripOptions } from "./types";
import { createSampleQuizPdfFile } from "./utils/samplePdf";

const HISTORY_STORAGE_KEY = "blankpage_recent_docs_v1";

const DEFAULT_OPTIONS: StripOptions = {
  stripInlineAnswers: true,
  stripAnswerKeys: true,
  unmarkMultipleChoice: true,
  insertBlankPlaceholders: false,
  preserveStructure: true,
  customInstructions: "",
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function buildDefaultMdFilename(pdfName: string): string {
  const base = pdfName.replace(/\.pdf$/i, "").trim() || "document";
  return `${base}-no-answers.md`;
}

function normalizeMdFilename(name: string): string {
  const cleaned = name.trim() || "document-no-answers.md";
  return cleaned.toLowerCase().endsWith(".md") ? cleaned : `${cleaned}.md`;
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [options, setOptions] = useState<StripOptions>(DEFAULT_OPTIONS);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentDoc, setCurrentDoc] = useState<ProcessedDocument | null>(null);
  const [editedMarkdown, setEditedMarkdown] = useState("");
  const [outputFilename, setOutputFilename] = useState("document-no-answers.md");

  const [history, setHistory] = useState<ProcessedDocument[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 5)));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  const handleSelectFile = (file: File | null) => {
    if (!file) return;
    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setError("Please select a valid PDF (.pdf) file.");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError("Selected PDF exceeds the 25 MB limit.");
      return;
    }
    setError(null);
    setSelectedFile(file);
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    handleSelectFile(file);
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    handleSelectFile(file);
  };

  const processFile = async (fileToProcess: File, activeOptions: StripOptions) => {
    setIsProcessing(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", fileToProcess);
      formData.append("options", JSON.stringify(activeOptions));

      const response = await fetch("/api/process-pdf", {
        method: "POST",
        body: formData,
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || "Failed to process PDF.");
      }

      const processed: ProcessedDocument = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        fileName: payload.fileName || fileToProcess.name,
        fileSize: payload.fileSize ?? fileToProcess.size,
        documentTitle: payload.documentTitle || fileToProcess.name,
        markdown: payload.markdown || "",
        questionsPreserved: payload.questionsPreserved ?? 0,
        answersRemovedCount: payload.answersRemovedCount ?? 0,
        removedItemsSummary: Array.isArray(payload.removedItemsSummary)
          ? payload.removedItemsSummary
          : [],
        createdAt: new Date().toISOString(),
      };

      setCurrentDoc(processed);
      setEditedMarkdown(processed.markdown);
      setOutputFilename(buildDefaultMdFilename(processed.fileName));
      setHistory((prev) => [processed, ...prev.filter((d) => d.fileName !== processed.fileName)].slice(0, 5));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unexpected error occurred while processing the PDF."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleProcessClick = () => {
    if (!selectedFile) {
      fileInputRef.current?.click();
      return;
    }
    void processFile(selectedFile, options);
  };

  const handleTrySample = () => {
    const sampleFile = createSampleQuizPdfFile();
    setSelectedFile(sampleFile);
    setError(null);
    void processFile(sampleFile, options);
  };

  const handleDownloadMarkdown = () => {
    if (!editedMarkdown) return;
    const filename = normalizeMdFilename(outputFilename);
    const blob = new Blob([editedMarkdown], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setSelectedFile(null);
    setCurrentDoc(null);
    setEditedMarkdown("");
    setOutputFilename("document-no-answers.md");
    setError(null);
  };

  const loadFromHistory = (item: ProcessedDocument) => {
    setCurrentDoc(item);
    setEditedMarkdown(item.markdown);
    setOutputFilename(buildDefaultMdFilename(item.fileName));
    setError(null);
  };

  const toggleOption = (key: keyof Omit<StripOptions, "customInstructions">) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        hasResult={Boolean(editedMarkdown)}
        onTriggerUpload={() => fileInputRef.current?.click()}
        onDownload={handleDownloadMarkdown}
        onTrySample={handleTrySample}
        onReset={handleReset}
        isProcessing={isProcessing}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleFileInputChange}
        className="hidden"
        aria-label="Upload PDF file"
      />

      <main className="mx-auto w-full max-w-[1400px] flex-1 px-6 py-8">
        <div className="mb-7 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Strip answers from PDFs and export clean Markdown
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
              Upload an exam, worksheet, or quiz PDF to remove inline solutions,
              marked choices, and answer keys while keeping every question intact.
            </p>
          </div>
          {currentDoc && (
            <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums shrink-0">
              <span>{currentDoc.fileName}</span>
              <span aria-hidden="true">·</span>
              <span>{formatFileSize(currentDoc.fileSize)}</span>
            </div>
          )}
        </div>

        <div
          id="workspace"
          className="grid grid-cols-1 lg:grid-cols-[376px_minmax(0,1fr)] gap-7 items-start"
        >
          {/* Left Column: Upload, Removal Rules & Summary */}
          <aside className="space-y-6">
            {/* Upload Card */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Source PDF
                </h2>
                {selectedFile && (
                  <button
                    type="button"
                    onClick={() => setSelectedFile(null)}
                    disabled={isProcessing}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors cursor-pointer disabled:opacity-45"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              <div
                role="button"
                tabIndex={0}
                onClick={() => !isProcessing && fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && !isProcessing) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-lg border border-dashed px-4 py-6 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                  isDragging
                    ? "border-indigo-600 bg-indigo-50/70"
                    : selectedFile
                    ? "border-slate-300 bg-slate-50/80"
                    : "border-slate-300 bg-slate-50/50 hover:border-slate-400 hover:bg-slate-50"
                }`}
              >
                <FileUp
                  className={`mx-auto h-6 w-6 ${
                    isDragging ? "text-indigo-700" : "text-slate-500"
                  }`}
                  aria-hidden="true"
                />

                {selectedFile ? (
                  <div className="mt-2.5">
                    <p className="text-sm font-medium text-slate-900 truncate px-2">
                      {selectedFile.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 tabular-nums">
                      {formatFileSize(selectedFile.size)} · Click to replace
                    </p>
                  </div>
                ) : (
                  <div className="mt-2.5">
                    <p className="text-sm font-medium text-slate-800">
                      Drop a PDF here or browse
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      PDF up to 25 MB
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={handleProcessClick}
                  disabled={isProcessing}
                  className="w-full rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-800 transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                >
                  {isProcessing
                    ? "Removing Answers..."
                    : currentDoc && selectedFile
                    ? "Re-process PDF"
                    : selectedFile
                    ? "Remove Answers & Convert"
                    : "Select PDF to Convert"}
                </button>

                {!selectedFile && (
                  <button
                    type="button"
                    onClick={handleTrySample}
                    disabled={isProcessing}
                    className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer"
                  >
                    Try with Sample Quiz PDF
                  </button>
                )}
              </div>
            </div>

            {/* Removal Rules Card */}
            <div
              id="rules"
              className="rounded-xl border border-slate-200 bg-white overflow-hidden"
            >
              <div className="border-b border-slate-200 px-5 py-3.5">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Answer Removal Rules
                </h2>
              </div>

              <div className="divide-y divide-slate-100 px-5">
                <RuleCheckbox
                  label="Strip inline answers & solutions"
                  description="Remove worked steps, explanations, and filled blanks."
                  checked={options.stripInlineAnswers}
                  onChange={() => toggleOption("stripInlineAnswers")}
                />
                <RuleCheckbox
                  label="Remove answer key sections"
                  description="Omit trailing answer keys, rubrics, and solution pages."
                  checked={options.stripAnswerKeys}
                  onChange={() => toggleOption("stripAnswerKeys")}
                />
                <RuleCheckbox
                  label="Unmark multiple-choice options"
                  description="Keep all A/B/C/D options while removing checkmarks or bolding."
                  checked={options.unmarkMultipleChoice}
                  onChange={() => toggleOption("unmarkMultipleChoice")}
                />
                <RuleCheckbox
                  label="Insert blank answer lines"
                  description="Add ________ placeholders where open answers were stripped."
                  checked={options.insertBlankPlaceholders}
                  onChange={() => toggleOption("insertBlankPlaceholders")}
                />
                <RuleCheckbox
                  label="Preserve headings, tables & LaTeX"
                  description="Maintain section numbering, code blocks, and math syntax."
                  checked={options.preserveStructure}
                  onChange={() => toggleOption("preserveStructure")}
                />
              </div>

              <div className="border-t border-slate-200 bg-slate-50/70 px-5 py-4">
                <label
                  htmlFor="custom-instructions"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Custom instructions (optional)
                </label>
                <textarea
                  id="custom-instructions"
                  rows={2}
                  value={options.customInstructions}
                  onChange={(e) =>
                    setOptions((prev) => ({
                      ...prev,
                      customInstructions: e.target.value,
                    }))
                  }
                  placeholder="e.g., Keep hints in Part 1, remove instructor notes..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Removal Audit Summary */}
            {currentDoc && currentDoc.removedItemsSummary.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center gap-2 text-slate-900">
                  <CheckCircle2
                    className="h-4 w-4 text-emerald-600 shrink-0"
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-sm font-semibold">
                    Removed from Document
                  </h2>
                </div>
                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
                  {currentDoc.removedItemsSummary.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1 w-1 rounded-full bg-slate-400 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Recent Conversions */}
            {history.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
                  <div className="flex items-center gap-2 text-slate-900">
                    <History className="h-4 w-4 text-slate-500" aria-hidden="true" />
                    <h2 className="font-display text-sm font-semibold">
                      Recent Exports
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHistory([])}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {history.map((item) => {
                    const isActive = currentDoc?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => loadFromHistory(item)}
                        className={`w-full px-5 py-3 text-left transition-colors cursor-pointer ${
                          isActive ? "bg-indigo-50/50" : "hover:bg-slate-50"
                        }`}
                      >
                        <p className="text-xs font-medium text-slate-900 truncate">
                          {item.documentTitle}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                          {item.questionsPreserved} questions ·{" "}
                          {item.answersRemovedCount} stripped
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>

          {/* Right Column: Live Preview & Raw Markdown Editor */}
          <MarkdownWorkspace
            doc={currentDoc}
            editedMarkdown={editedMarkdown}
            outputFilename={outputFilename}
            onChangeMarkdown={setEditedMarkdown}
            onChangeFilename={setOutputFilename}
            onDownload={handleDownloadMarkdown}
            onTrySample={handleTrySample}
            onTriggerUpload={() => fileInputRef.current?.click()}
            onRetry={handleProcessClick}
            isProcessing={isProcessing}
            error={error}
            hasSelectedFile={Boolean(selectedFile)}
          />
        </div>
      </main>
    </div>
  );
}

interface RuleCheckboxProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: () => void;
}

function RuleCheckbox({
  label,
  description,
  checked,
  onChange,
}: RuleCheckboxProps) {
  return (
    <label className="flex items-start gap-3 py-3.5 cursor-pointer select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-700 focus:ring-indigo-600 cursor-pointer"
      />
      <span className="text-sm leading-snug">
        <span className="block font-medium text-slate-900">{label}</span>
        <span className="mt-0.5 block text-xs text-slate-500">{description}</span>
      </span>
    </label>
  );
}
