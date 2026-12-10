import { useRef, useState } from "react";
import { FileUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DOCUMENT_ACCEPT, extractDocument } from "@/lib/documents";

export function DocumentUpload({ onLoaded, maxCharacters, disabled = false, onBusyChange }: {
  onLoaded: (text: string, name: string) => void;
  maxCharacters: number;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  async function load(file: File | undefined) {
    if (!file) return;
    setBusy(true); setError(""); onBusyChange?.(true);
    try {
      const text = await extractDocument(file, maxCharacters);
      onLoaded(text, file.name.replace(/\.[^.]+$/, ""));
      setName(file.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : "This file couldn't be read. Try another document.");
    } finally {
      setBusy(false); onBusyChange?.(false);
      if (input.current) input.current.value = "";
    }
  }
  return <div className="space-y-2">
    <input ref={input} type="file" accept={DOCUMENT_ACCEPT} className="hidden" aria-label="Upload study document" onChange={(e) => void load(e.target.files?.[0])} disabled={disabled || busy} />
    <Button type="button" variant="outline" disabled={disabled || busy} onClick={() => input.current?.click()}>
      {busy ? <Loader2 className="animate-spin" /> : <FileUp />} {busy ? "Reading document…" : "Upload document"}
    </Button>
    <p className="text-xs text-muted-foreground">PDF, Word (.docx), text, Markdown, CSV, JSON or HTML · up to 10 MB</p>
    {name && <p className="break-all text-xs text-success" role="status">Loaded: {name}</p>}
    {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
  </div>;
}