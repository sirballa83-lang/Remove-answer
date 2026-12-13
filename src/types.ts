export interface StripOptions {
  stripInlineAnswers: boolean;
  stripAnswerKeys: boolean;
  unmarkMultipleChoice: boolean;
  insertBlankPlaceholders: boolean;
  preserveStructure: boolean;
  customInstructions: string;
}

export interface ProcessedDocument {
  id: string;
  fileName: string;
  fileSize: number;
  documentTitle: string;
  markdown: string;
  questionsPreserved: number;
  answersRemovedCount: number;
  removedItemsSummary: string[];
  createdAt: string;
}

export type ViewMode = "preview" | "split" | "raw";
