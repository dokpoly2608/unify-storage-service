import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  useApiKeys,
  useAudit,
  useBuckets,
  useCreateApiKey,
  useCreateBucket,
  useDeleteBucket,
  useDeleteObject,
  useObjects,
  useRevokeApiKey,
  useUpdateBucket,
  type Bucket,
  type ObjectRow,
} from "../api";
import { Badge, Button, Card, CopyButton, Empty, Field, IconButton, Input, Pagination, Select, Spinner } from "../components/ui";
import { Ban, Download, ExternalLink, Eye, EyeOff, RotateCw, Trash2 } from "lucide-react";
import {
  ObjectPreviewModal,
  downloadObject,
  isPreviewable,
  openObjectInTab,
} from "../components/ObjectPreview";
import { fmt } from "./Projects";

const TABS = ["buckets", "keys", "objects", "audit"] as const;
type Tab = (typeof TABS)[number];

export function ProjectDetail() {
  const { id, tab } = useParams();
  const navigate = useNavigate();
  const pid = Number(id);
  if (!Number.isFinite(pid)) return <div className="text-red-600">Invalid project</div>;
  // The active tab lives in the URL path (/projects/:id/:tab). Redirect bare or
  // unknown values to the default so the URL always reflects the current view.
  if (!tab || !(TABS as readonly string[]).includes(tab)) {
    return <Navigate to={`/projects/${pid}/buckets`} replace />;
  }
  const activeTab = tab as Tab;

  const tabs: { key: Tab; label: string }[] = [
    { key: "buckets", label: "Buckets" },
    { key: "keys", label: "API Keys" },
    { key: "objects", label: "Objects" },
    { key: "audit", label: "Audit" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-sm text-neutral-500">
        <Link to="/" className="hover:underline">Projects</Link>
        <span>/</span>
        <span className="text-neutral-900">#{pid}</span>
      </div>
      <div className="flex gap-1 border-b border-neutral-200">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => navigate(`/projects/${pid}/${t.key}`)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
              activeTab === t.key
                ? "border-neutral-900 text-neutral-900"
                : "border-transparent text-neutral-500 hover:text-neutral-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {activeTab === "buckets" && <BucketsTab pid={pid} />}
      {activeTab === "keys" && <KeysTab pid={pid} />}
      {activeTab === "objects" && <ObjectsTab pid={pid} />}
      {activeTab === "audit" && <AuditTab pid={pid} />}
    </div>
  );
}

function BucketsTab({ pid }: { pid: number }) {
  const { data, isLoading } = useBuckets(pid);
  const create = useCreateBucket(pid);
  const update = useUpdateBucket(pid);
  const del = useDeleteBucket(pid);
  const [name, setName] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("private");

  function onCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    create.mutate({ name: name.trim(), visibility }, { onSuccess: () => setName("") });
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={onCreate} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[16rem] flex-1">
            <Field label="Bucket name (lowercase, 3-63 chars)">
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
          </div>
          <Field label="Visibility">
            <Select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as "public" | "private")}
            >
              <option value="private">private</option>
              <option value="public">public</option>
            </Select>
          </Field>
          <Button type="submit" disabled={create.isPending}>Create bucket</Button>
        </form>
        {create.isError && (
          <div className="mt-2 text-sm text-red-600">{(create.error as Error).message}</div>
        )}
      </Card>

      <Card>
        {isLoading ? (
          <div className="p-4"><Spinner /></div>
        ) : !data || data.length === 0 ? (
          <Empty text="No buckets" />
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs uppercase text-neutral-400">
              <tr>
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Visibility</th>
                <th className="px-4 py-2">Created</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.map((b: Bucket) => (
                <tr key={b.id} className="border-b border-neutral-100 last:border-0">
                  <td className="px-4 py-2.5 font-mono text-xs">{b.name}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={b.visibility === "public" ? "green" : "neutral"}>{b.visibility}</Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-neutral-500">{fmt(b.created_at)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <IconButton
                        label={`Make ${b.visibility === "public" ? "private" : "public"}`}
                        variant="outline"
                        onClick={() =>
                          update.mutate({
                            id: b.id,
                            visibility: b.visibility === "public" ? "private" : "public",
                          })
                        }
                      >
                        <RotateCw size={15} />
                      </IconButton>
                      <IconButton
                        label="Delete"
                        variant="ghost"
                        onClick={() => window.confirm(`Delete bucket ${b.name}?`) && del.mutate(b.id)}
                      >
                        <Trash2 size={15} />
                      </IconButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

function KeysTab({ pid }: { pid: number }) {
  const { data, isLoading } = useApiKeys(pid);
  const create = useCreateApiKey(pid);
  const revoke = useRevokeApiKey(pid);
  const [name, setName] = useState("");
  const [created, setCreated] = useState<string | null>(null);

  function onCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    create.mutate({ name: name.trim() }, {
      onSuccess: (r) => {
        setCreated(r.secret);
        setName("");
      },
    });
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={onCreate} className="flex items-end gap-3">
          <div className="flex-1">
            <Field label="Key name">
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
          </div>
          <Button type="submit" disabled={create.isPending}>Create key</Button>
        </form>
        {created && (
          <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
            <div className="font-medium text-amber-800">
              New secret created — copy it now. You can also re-copy it from the list below.
            </div>
            <code className="mt-1 block break-all rounded bg-white p-2 font-mono text-xs">{created}</code>
            <div className="mt-2">
              <CopyButton value={created} />
            </div>
          </div>
        )}
      </Card>

      <Card>
        {isLoading ? (
          <div className="p-4"><Spinner /></div>
        ) : !data || data.length === 0 ? (
          <Empty text="No API keys" />
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs uppercase text-neutral-400">
              <tr>
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Secret</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Last used</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.map((k) => (
                <tr key={k.id} className="border-b border-neutral-100 last:border-0">
                  <td className="px-4 py-2.5">{k.name}</td>
                  <td className="px-4 py-2.5"><KeySecretCell secret={k.key_secret} /></td>
                  <td className="px-4 py-2.5">
                    <Badge tone={k.status === "active" ? "green" : "red"}>{k.status}</Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-neutral-500">
                    {k.last_used_at ? fmt(k.last_used_at) : "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    {k.status === "active" && (
                      <IconButton label="Revoke" variant="ghost" onClick={() => revoke.mutate(k.id)}>
                        <Ban size={15} />
                      </IconButton>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

/** Masked-by-default secret with a reveal toggle and a copy button. */
function KeySecretCell({ secret }: { secret: string | null }) {
  const [revealed, setRevealed] = useState(false);
  if (!secret) return <span className="text-xs text-neutral-400">—</span>;
  return (
    <div className="flex items-center gap-1.5">
      <code className="font-mono text-xs text-neutral-600">
        {revealed ? secret : `${secret.slice(0, 8)}${"•".repeat(10)}`}
      </code>
      <IconButton label={revealed ? "Hide" : "Show"} variant="ghost" onClick={() => setRevealed((v) => !v)}>
        {revealed ? <EyeOff size={15} /> : <Eye size={15} />}
      </IconButton>
      <CopyButton value={secret} />
    </div>
  );
}

function ObjectsTab({ pid }: { pid: number }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const limit = Math.min(200, Math.max(1, Number(searchParams.get("limit")) || 50));
  const { data, isLoading } = useObjects(pid, { page, limit });
  const del = useDeleteObject(pid);
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const [preview, setPreview] = useState<ObjectRow | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [page, limit]);

  const onPage = (p: number) =>
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (p === 1) next.delete("page");
      else next.set("page", String(p));
      return next;
    });
  const onPageSize = (n: number) =>
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("limit", String(n));
      next.delete("page");
      return next;
    });

  return (
    <>
      <Card>
        {isLoading ? (
          <div className="p-4"><Spinner /></div>
        ) : !data || data.items.length === 0 ? (
          <Empty text="No objects yet (consumers upload via API key)" />
        ) : (
          <>
            <div ref={scrollRef} className="max-h-[calc(100vh-17rem)] overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 border-b border-neutral-200 bg-neutral-50 text-left text-xs uppercase text-neutral-400">
                  <tr>
                    <th className="px-4 py-2">Key</th>
                    <th className="px-4 py-2">Type</th>
                    <th className="px-4 py-2">Size</th>
                    <th className="px-4 py-2">Visibility</th>
                    <th className="px-4 py-2">Created</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((o) => (
                    <tr key={o.id} className="border-b border-neutral-100 bg-white last:border-0">
                      <td className="max-w-[28rem] truncate px-4 py-2.5 font-mono text-xs" title={o.obj_key}>
                        {o.obj_key}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-neutral-500">{o.content_type ?? "—"}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-neutral-500">{humanSize(o.size_bytes)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Badge tone={o.visibility === "public" ? "green" : "neutral"}>{o.visibility}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-neutral-500">{fmt(o.created_at)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {isPreviewable(o) ? (
                            <IconButton label="Preview" variant="outline" onClick={() => setPreview(o)}>
                              <Eye size={15} />
                            </IconButton>
                          ) : (
                            <IconButton label="Open in new tab" variant="outline" onClick={() => openObjectInTab(pid, o.id)}>
                              <ExternalLink size={15} />
                            </IconButton>
                          )}
                          <IconButton label="Download" variant="ghost" onClick={() => downloadObject(pid, o.id)}>
                            <Download size={15} />
                          </IconButton>
                          <IconButton
                            label="Delete"
                            variant="ghost"
                            onClick={() => window.confirm("Delete object?") && del.mutate(o.id)}
                          >
                            <Trash2 size={15} />
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-neutral-100">
              <Pagination
                page={page}
                totalPages={totalPages}
                pageSize={limit}
                onChange={onPage}
                onPageSizeChange={onPageSize}
              />
            </div>
          </>
        )}
      </Card>
      {preview && (
        <ObjectPreviewModal pid={pid} object={preview} onClose={() => setPreview(null)} />
      )}
    </>
  );
}

function AuditTab({ pid }: { pid: number }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const limit = Math.min(200, Math.max(1, Number(searchParams.get("limit")) || 50));
  const { data, isLoading } = useAudit(pid, { page, limit });
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [page, limit]);

  const onPage = (p: number) =>
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (p === 1) next.delete("page");
      else next.set("page", String(p));
      return next;
    });
  const onPageSize = (n: number) =>
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("limit", String(n));
      next.delete("page");
      return next;
    });

  return (
    <Card>
      {isLoading ? (
        <div className="p-4"><Spinner /></div>
      ) : !data || data.items.length === 0 ? (
        <Empty text="No audit entries" />
      ) : (
        <>
          <div ref={scrollRef} className="max-h-[calc(100vh-17rem)] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 border-b border-neutral-200 bg-neutral-50 text-left text-xs uppercase text-neutral-400">
                <tr>
                  <th className="px-4 py-2">Time</th>
                  <th className="px-4 py-2">Action</th>
                  <th className="px-4 py-2">Bucket</th>
                  <th className="px-4 py-2">Key</th>
                  <th className="px-4 py-2">IP</th>
                  <th className="px-4 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((a) => (
                  <tr key={a.id} className="border-b border-neutral-100 bg-white last:border-0">
                    <td className="whitespace-nowrap px-4 py-2.5 text-neutral-500">{fmt(a.created_at)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs">{a.action}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-neutral-500">{a.bucket ?? "—"}</td>
                    <td className="max-w-[20rem] truncate px-4 py-2.5 font-mono text-xs text-neutral-500" title={a.obj_key ?? ""}>
                      {a.obj_key ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-neutral-500">{a.ip ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <Badge tone={a.status === "ok" ? "green" : "red"}>{a.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-neutral-100">
            <Pagination
              page={page}
              totalPages={totalPages}
              pageSize={limit}
              onChange={onPage}
              onPageSizeChange={onPageSize}
            />
          </div>
        </>
      )}
    </Card>
  );
}

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
