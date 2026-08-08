import { useEffect, useState, type ReactNode } from "react";
import { marked } from "marked";
import hljs from "highlight.js";
import "highlight.js/styles/github.css";
import { IconButton, Spinner } from "./ui";
import { Download, ExternalLink, X } from "lucide-react";
import { fetchObjectContent, fetchObjectUrl, type ObjectContent, type ObjectRow } from "../api";

// ---- type detection (extension first; many uploads arrive as octet-stream) ----
const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif", "ico"]);
const VIDEO_EXT = new Set(["mp4", "webm", "ogg", "mov", "m4v"]);
const AUDIO_EXT = new Set(["mp3", "wav", "flac", "m4a", "aac"]);
const TEXT_EXT = new Set([
  "txt", "md", "markdown", "json", "csv", "log", "js", "mjs", "cjs", "ts", "tsx", "jsx",
  "py", "rb", "go", "rs", "java", "c", "cc", "cpp", "h", "hpp", "cs", "php", "swift", "kt",
  "sh", "bash", "zsh", "yml", "yaml", "xml", "html", "htm", "css", "scss", "sass", "less",
  "sql", "ini", "toml", "env", "graphql", "proto", "dockerfile", "makefile",
]);

export type Kind = "image" | "video" | "audio" | "pdf" | "text" | "other";

function extOf(o: ObjectRow): string {
  const name = (o.original_name || o.obj_key).toLowerCase();
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1) : "";
}

export function kindOf(o: ObjectRow): Kind {
  const e = extOf(o);
  if (IMAGE_EXT.has(e)) return "image";
  if (VIDEO_EXT.has(e)) return "video";
  if (AUDIO_EXT.has(e)) return "audio";
  if (e === "pdf") return "pdf";
  if (TEXT_EXT.has(e)) return "text";
  const ct = (o.content_type ?? "").toLowerCase();
  if (ct.startsWith("image/")) return "image";
  if (ct.startsWith("video/")) return "video";
  if (ct.startsWith("audio/")) return "audio";
  if (ct === "application/pdf") return "pdf";
  if (ct.startsWith("text/") || ct.includes("json") || ct.includes("xml") || ct.includes("javascript"))
    return "text";
  return "other";
}

export const isPreviewable = (o: ObjectRow): boolean => kindOf(o) !== "other";

function displayName(o: ObjectRow): string {
  return o.original_name || o.obj_key.split("/").pop() || o.obj_key;
}

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

// ---- action helpers (used by the modal and the row buttons) ----
export async function openObjectInTab(pid: number, id: number): Promise<void> {
  try {
    const u = await fetchObjectUrl(pid, id, "inline");
    window.open(u, "_blank");
  } catch (e) {
    window.alert((e as Error).message);
  }
}

export async function downloadObject(pid: number, id: number): Promise<void> {
  try {
    const u = await fetchObjectUrl(pid, id, "attachment");
    // The signed URL carries Content-Disposition: attachment, so navigating to it
    // forces a download while this page stays put.
    window.location.href = u;
  } catch (e) {
    window.alert((e as Error).message);
  }
}

// ---- minimal HTML hardening for rendered markdown (admin preview of uploads) ----
function sanitizeHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+\s*=\s*"[^"]*"/gi, "")
    .replace(/\son\w+\s*=\s*'[^']*'/gi, "")
    .replace(/javascript:/gi, "");
}

function highlight(code: string, lang?: string): string {
  try {
    if (lang && hljs.getLanguage(lang)) return hljs.highlight(code, { language: lang }).value;
    return hljs.highlightAuto(code).value;
  } catch {
    return code.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
}

// ---- modal ----
export function ObjectPreviewModal({
  pid,
  object,
  onClose,
}: {
  pid: number;
  object: ObjectRow;
  onClose: () => void;
}) {
  const kind = kindOf(object);
  const name = displayName(object);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-neutral-900" title={name}>
              {name}
            </div>
            <div className="text-xs text-neutral-400">
              {object.content_type ?? "unknown"} · {humanSize(object.size_bytes)}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <IconButton label="Open in new tab" variant="outline" onClick={() => openObjectInTab(pid, object.id)}>
              <ExternalLink size={15} />
            </IconButton>
            <IconButton label="Download" variant="outline" onClick={() => downloadObject(pid, object.id)}>
              <Download size={15} />
            </IconButton>
            <IconButton label="Close" variant="ghost" onClick={onClose}>
              <X size={16} />
            </IconButton>
          </div>
        </header>
        <div className="uss-scroll min-h-0 flex-1 overflow-auto bg-neutral-50 p-4">
          <PreviewBody pid={pid} object={object} kind={kind} />
        </div>
      </div>
    </div>
  );
}

function PreviewBody({ pid, object, kind }: { pid: number; object: ObjectRow; kind: Kind }) {
  if (kind === "text") return <TextPreview pid={pid} object={object} />;
  if (kind === "image")
    return <MediaPreview pid={pid} object={object} render={(url) => <img src={url} alt={object.obj_key} className="mx-auto max-h-[75vh] max-w-full rounded" />} />;
  if (kind === "video")
    return <MediaPreview pid={pid} object={object} render={(url) => <video src={url} controls className="mx-auto max-h-[75vh] max-w-full" />} />;
  if (kind === "audio")
    return <MediaPreview pid={pid} object={object} render={(url) => <audio src={url} controls className="mx-auto w-full" />} />;
  if (kind === "pdf")
    return <MediaPreview pid={pid} object={object} render={(url) => <iframe src={url} title={object.obj_key} className="h-[75vh] w-full rounded border border-neutral-200" />} />;
  return <div className="py-10 text-center text-sm text-neutral-400">Preview not available for this type.</div>;
}

/** Media preview: fetch an inline presigned URL and hand it to a render prop. */
function MediaPreview({
  pid,
  object,
  render,
}: {
  pid: number;
  object: ObjectRow;
  render: (url: string) => ReactNode;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setUrl(null);
    setError(null);
    fetchObjectUrl(pid, object.id, "inline")
      .then((u) => alive && setUrl(u))
      .catch((e) => alive && setError((e as Error).message));
    return () => {
      alive = false;
    };
  }, [pid, object.id]);
  if (error) return <div className="text-sm text-red-600">{error}</div>;
  if (!url) return <Spinner />;
  return <>{render(url)}</>;
}

/** Text/code preview: fetch the capped body and render per extension. */
function TextPreview({ pid, object }: { pid: number; object: ObjectRow }) {
  const [data, setData] = useState<ObjectContent | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setData(null);
    setError(null);
    fetchObjectContent(pid, object.id)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError((e as Error).message));
    return () => {
      alive = false;
    };
  }, [pid, object.id]);

  if (error) return <div className="text-sm text-red-600">{error}</div>;
  if (!data) return <Spinner />;

  const ext = extOf(object);
  let body: ReactNode;
  if (ext === "md" || ext === "markdown") {
    const raw = marked.parse(data.content, { async: false }) as string;
    body = <div className="uss-md" dangerouslySetInnerHTML={{ __html: sanitizeHtml(raw) }} />;
  } else {
    let code = data.content;
    let lang: string | undefined = ext;
    if (ext === "json") {
      try {
        code = JSON.stringify(JSON.parse(data.content), null, 2);
      } catch {
        /* leave raw */
      }
      lang = "json";
    }
    body = (
      <pre className="overflow-auto rounded border border-neutral-200 bg-white p-3 text-xs leading-relaxed">
        <code className="hljs" dangerouslySetInnerHTML={{ __html: highlight(code, lang) }} />
      </pre>
    );
  }

  return (
    <div className="space-y-2">
      {data.truncated && (
        <div className="rounded border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs text-amber-800">
          Showing first {humanSize(data.content.length)} of {humanSize(data.size)} — download for the full file.
        </div>
      )}
      {body}
    </div>
  );
}
