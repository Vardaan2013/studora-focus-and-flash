export const DOCUMENT_ACCEPT = ".pdf,.docx,.txt,.md,.markdown,.csv,.json,.html,.htm";
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

export function validateDocument(name: string, size: number) {
  const extension = name.toLowerCase().split(".").pop() ?? "";
  if (!["pdf", "docx", "txt", "md", "markdown", "csv", "json", "html", "htm"].includes(extension))
    throw new Error("Choose a PDF, Word (.docx), text, Markdown, CSV, JSON or HTML file. Older .doc files must be saved as .docx first.");
  if (size > MAX_DOCUMENT_BYTES) throw new Error("Choose a file under 10 MB.");
  if (!size) throw new Error("That file is empty.");
  return extension;
}

export function validateExtractedText(text: string, maxCharacters: number) {
  const cleaned = text.replace(/\u0000/g, "").trim();
  if (cleaned.length < 20) throw new Error("No readable notes were found. Scanned PDFs need selectable text; try exporting with OCR or pasting the notes.");
  if (cleaned.length > maxCharacters)
    throw new Error(`This document exceeds ${maxCharacters.toLocaleString()} characters. Upload a chapter or shorter section instead.`);
  return cleaned;
}

/** Browser-only readers are loaded on upload, never during SSR. */
export async function extractDocument(file: File, maxCharacters: number): Promise<string> {
  const extension = validateDocument(file.name, file.size);
  let text: string;
  if (extension === "pdf") {
    const pdfjs = await import("pdfjs-dist");
    const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    const loading = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false });
    try {
      const pdf = await loading.promise;
      if (pdf.numPages > 100) throw new Error("Upload a PDF with 100 pages or fewer.");
      const pages: string[] = [];
      let length = 0;
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const value = content.items.map((item) => "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "").join("");
        pages.push(value);
        length += value.length;
        if (length > maxCharacters) throw new Error(`This PDF exceeds ${maxCharacters.toLocaleString()} characters. Upload a shorter section.`);
      }
      text = pages.join("\n\n");
    } finally {
      await loading.destroy();
    }
  } else if (extension === "docx") {
    const mammoth = await import("mammoth");
    text = (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
  } else {
    text = await file.text();
    if (extension === "html" || extension === "htm") {
      const doc = new DOMParser().parseFromString(text, "text/html");
      doc.querySelectorAll("script,style").forEach((node) => node.remove());
      text = doc.body.textContent ?? "";
    }
  }
  return validateExtractedText(text, maxCharacters);
}