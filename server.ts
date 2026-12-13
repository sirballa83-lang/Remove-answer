import { GoogleGenAI, Type } from "@google/genai";
import "dotenv/config";
import express, { type NextFunction, type Request, type Response } from "express";
import fs from "fs";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MAX_PDF_BYTES = 25 * 1024 * 1024;

interface StripOptions {
  stripInlineAnswers: boolean;
  stripAnswerKeys: boolean;
  unmarkMultipleChoice: boolean;
  insertBlankPlaceholders: boolean;
  preserveStructure: boolean;
  customInstructions: string;
}

const DEFAULT_OPTIONS: StripOptions = {
  stripInlineAnswers: true,
  stripAnswerKeys: true,
  unmarkMultipleChoice: true,
  insertBlankPlaceholders: false,
  preserveStructure: true,
  customInstructions: "",
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    const isPdfMime = file.mimetype === "application/pdf";
    const isPdfExt = file.originalname.toLowerCase().endsWith(".pdf");
    if (isPdfMime || isPdfExt) {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files (.pdf) are supported."));
    }
  },
});

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function parseOptions(raw: unknown): StripOptions {
  if (typeof raw !== "string" || !raw.trim()) {
    return DEFAULT_OPTIONS;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<StripOptions>;
    return {
      stripInlineAnswers:
        typeof parsed.stripInlineAnswers === "boolean"
          ? parsed.stripInlineAnswers
          : DEFAULT_OPTIONS.stripInlineAnswers,
      stripAnswerKeys:
        typeof parsed.stripAnswerKeys === "boolean"
          ? parsed.stripAnswerKeys
          : DEFAULT_OPTIONS.stripAnswerKeys,
      unmarkMultipleChoice:
        typeof parsed.unmarkMultipleChoice === "boolean"
          ? parsed.unmarkMultipleChoice
          : DEFAULT_OPTIONS.unmarkMultipleChoice,
      insertBlankPlaceholders:
        typeof parsed.insertBlankPlaceholders === "boolean"
          ? parsed.insertBlankPlaceholders
          : DEFAULT_OPTIONS.insertBlankPlaceholders,
      preserveStructure:
        typeof parsed.preserveStructure === "boolean"
          ? parsed.preserveStructure
          : DEFAULT_OPTIONS.preserveStructure,
      customInstructions:
        typeof parsed.customInstructions === "string"
          ? parsed.customInstructions.slice(0, 600).trim()
          : "",
    };
  } catch {
    return DEFAULT_OPTIONS;
  }
}

function buildInstructionPrompt(options: StripOptions): string {
  const rules: string[] = [
    "Convert the attached PDF into clean, well-structured GitHub-Flavored Markdown while faithfully preserving all questions, prompts, instructions, reading passages, tables, code blocks, point values, and mathematical formulas.",
  ];

  if (options.stripInlineAnswers) {
    rules.push(
      "- REMOVE ALL INLINE ANSWERS & SOLUTIONS: Strip out written answers, worked-out solutions, step-by-step explanations, rationales, teacher notes, sample responses, and student-filled text in fill-in-the-blank items."
    );
  }

  if (options.stripAnswerKeys) {
    rules.push(
      "- REMOVE ANSWER KEY SECTIONS: Completely omit any dedicated Answer Key, Solutions Manual, Marking Scheme, Scoring Rubric, or Appendix containing answers (whether at the end of the document or after each section)."
    );
  }

  if (options.unmarkMultipleChoice) {
    rules.push(
      "- UNMARK MULTIPLE-CHOICE OPTIONS: Keep all answer choices (A, B, C, D, etc.) verbatim in clean list format, but remove any indicators revealing the correct answer—such as checkmarks (✓, ✔), asterisks (*), bold formatting exclusively on the right choice, '[Correct]' tags, highlights, or 'Correct Answer: B' lines."
    );
  }

  if (options.insertBlankPlaceholders) {
    rules.push(
      "- INSERT BLANK RESPONSE LINES: For open-ended or fill-in-the-blank questions where an answer was removed, leave a clean blank placeholder such as `________` or `**Answer:** ________________` so learners have space to respond."
    );
  } else {
    rules.push(
      "- CLEAN REMOVAL: Do not insert filler placeholders where answers or answer keys were removed; keep the question stem and choices clean."
    );
  }

  if (options.preserveStructure) {
    rules.push(
      "- PRESERVE DOCUMENT STRUCTURE: Keep original section headings, question numbering, sub-parts (a, b, c), code fences with language tags, and Markdown tables intact."
    );
  }

  if (options.customInstructions) {
    rules.push(`- ADDITIONAL USER INSTRUCTIONS: ${options.customInstructions}`);
  }

  rules.push(
    "- ACCURACY RULE: Never invent questions that are not in the PDF, and never leave behind hidden answer hints. Output pure Markdown in the `markdown` field."
  );

  return rules.join("\n");
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("GEMINI_API_KEY is not configured")) {
    return { status: 500, message: raw };
  }
  if (raw.includes("API_KEY_INVALID") || raw.includes("400")) {
    return {
      status: 400,
      message:
        "Invalid Gemini API request or key. Please verify your API key in Settings > Secrets and ensure the PDF is valid.",
    };
  }
  if (raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return {
      status: 403,
      message:
        "Gemini API permission denied. Please check your API key in Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message:
        "Rate limit or quota exceeded on the Gemini API. Please wait a moment and try again, or check your quota in Settings > Secrets.",
    };
  }
  return {
    status: 500,
    message: raw || "Failed to process PDF document.",
  };
}

async function startServer() {
  const app = express();

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post(
    "/api/process-pdf",
    upload.single("file"),
    async (req: Request, res: Response) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: "Please upload a PDF file." });
          return;
        }

        const options = parseOptions(req.body?.options);
        const ai = getGeminiClient();

        const base64Pdf = req.file.buffer.toString("base64");
        const promptText = buildInstructionPrompt(options);

        const response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: "application/pdf",
                  data: base64Pdf,
                },
              },
              {
                text: promptText,
              },
            ],
          },
          config: {
            systemInstruction:
              "You are a precise academic and technical document parser. Your job is to transcribe PDFs into clean, accurate Markdown with all answers, solutions, and answer keys completely removed, returning structured JSON matching the requested schema.",
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                documentTitle: {
                  type: Type.STRING,
                  description:
                    "Clean document title inferred from the PDF header or filename.",
                },
                markdown: {
                  type: Type.STRING,
                  description:
                    "The complete cleaned document formatted as clean GitHub-Flavored Markdown with answers removed.",
                },
                questionsPreserved: {
                  type: Type.INTEGER,
                  description:
                    "Total count of questions or items preserved in the output.",
                },
                answersRemovedCount: {
                  type: Type.INTEGER,
                  description:
                    "Approximate count of inline answers, solutions, or marked keys stripped from the document.",
                },
                removedItemsSummary: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description:
                    "Concise bullet descriptions of what answer content or key sections were removed (e.g., 'Stripped inline worked solutions for Questions 1–12', 'Removed Answer Key on page 5').",
                },
              },
              required: [
                "documentTitle",
                "markdown",
                "questionsPreserved",
                "answersRemovedCount",
                "removedItemsSummary",
              ],
            },
          },
        });

        const rawJson = (response.text ?? "").trim();
        if (!rawJson) {
          res.status(502).json({
            error: "The model returned an empty response for this PDF.",
          });
          return;
        }

        const parsed = JSON.parse(rawJson) as {
          documentTitle: string;
          markdown: string;
          questionsPreserved: number;
          answersRemovedCount: number;
          removedItemsSummary: string[];
        };

        res.json({
          fileName: req.file.originalname,
          fileSize: req.file.size,
          documentTitle: parsed.documentTitle || req.file.originalname.replace(/\.pdf$/i, ""),
          markdown: parsed.markdown || "",
          questionsPreserved: parsed.questionsPreserved ?? 0,
          answersRemovedCount: parsed.answersRemovedCount ?? 0,
          removedItemsSummary: Array.isArray(parsed.removedItemsSummary)
            ? parsed.removedItemsSummary
            : [],
        });
      } catch (err) {
        const { status, message } = extractGeminiError(err);
        res.status(status).json({ error: message });
      }
    }
  );

  // Multer & express error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        res.status(413).json({
          error: "PDF file exceeds the 25 MB upload limit.",
        });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    res.status(400).json({ error: err.message || "Unexpected server error." });
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Build not found. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BlankPage server running at http://localhost:${PORT}`);
  });
}

startServer();
