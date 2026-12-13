function escapePdfText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

export function createSampleQuizPdfFile(): File {
  const lines = [
    "CS & Calculus Practice Quiz (Instructor Solution Key)",
    "Course: Foundations 101 | Time: 30 Minutes",
    "",
    "Section A: Multiple Choice",
    "1. What is the worst-case time complexity of binary search on a sorted array?",
    "   A) O(n)",
    "   B) O(log n) [CORRECT]",
    "   C) O(n log n)",
    "   D) O(1)",
    "   Explanation: Binary search halves the search interval at each step.",
    "",
    "2. Which HTTP status code indicates a resource was successfully created?",
    "   A) 200 OK",
    "   B) 201 Created  <-- Correct Answer",
    "   C) 204 No Content",
    "   D) 400 Bad Request",
    "",
    "Section B: Short Answer & Derivatives",
    "3. Find the derivative of f(x) = 3x^2 + 5x - 7.",
    "   Solution: Applying the power rule term by term gives f'(x) = 6x + 5.",
    "",
    "4. Fill in the blank: In relational databases, a _______ uniquely identifies each row.",
    "   Answer: primary key",
    "",
    "5. Explain why idempotency matters for HTTP PUT requests.",
    "   Sample Answer: Repeating an identical PUT request produces the same server state,",
    "   allowing clients to safely retry failed network requests without duplicating data.",
    "",
    "Answer Key Summary",
    "Q1: B | Q2: B | Q3: 6x + 5 | Q4: primary key | Q5: Safe retries without side effects.",
  ];

  const streamLines: string[] = ["BT", "/F1 11 Tf", "54 745 Td", "16 TL"];
  lines.forEach((line, index) => {
    if (index === 0) {
      streamLines.push(`(${escapePdfText(line)}) Tj`);
    } else {
      streamLines.push(`T* (${escapePdfText(line)}) Tj`);
    }
  });
  streamLines.push("ET");

  const streamContent = streamLines.join("\n");

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  const bytes = new TextEncoder().encode(pdf);
  return new File([bytes], "practice-quiz-with-solutions.pdf", {
    type: "application/pdf",
  });
}
