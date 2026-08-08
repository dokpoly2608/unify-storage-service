import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// ---- token storage ----
const TOKEN_KEY = "uss.token";
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

// ---- domain types ----
export interface Project {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}
export interface Bucket {
  id: number;
  project_id: number;
  name: string;
  visibility: "public" | "private";
  description: string | null;
  cdn_base_url: string | null;
  created_at: string;
  updated_at: string;
}
export interface ApiKey {
  id: number;
  project_id: number;
  name: string;
  key_prefix: string;
  key_secret: string | null;
  status: string;
  expires_at: string | null;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
}
export interface ObjectRow {
  id: number;
  project_id: number;
  bucket_id: number;
  obj_key: string;
  original_name: string | null;
  content_type: string | null;
  size_bytes: number;
  sha256: string | null;
  visibility: string;
  created_at: string;
  deleted_at: string | null;
}
export interface AuditRow {
  id: number;
  project_id: number | null;
  api_key_id: number | null;
  user_id: number | null;
  action: string;
  bucket: string | null;
  obj_key: string | null;
  ip: string | null;
  status: string;
  created_at: string;
}
interface CreateApiKeyResult {
  apiKey: ApiKey;
  secret: string;
}

/** Paginated list payload returned by the admin list endpoints. */
export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

interface Envelope<T> {
  code: number;
  message: string;
  data: T;
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...((init.headers as Record<string, string>) ?? {}),
  };
  if (init.body && !(init.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(path, { ...init, headers });
  const text = await res.text();
  let env: Envelope<T> | undefined;
  try {
    env = text ? (JSON.parse(text) as Envelope<T>) : undefined;
  } catch {
    env = undefined;
  }
  if (!res.ok || !env || env.code !== 0) {
    throw new ApiError(res.status, env?.message ?? `HTTP ${res.status}`);
  }
  return env.data;
}

export const api = {
  get: <T>(p: string) => req<T>(p),
  post: <T>(p: string, body?: unknown) =>
    req<T>(p, { method: "POST", body: body != null ? JSON.stringify(body) : undefined }),
  patch: <T>(p: string, body: unknown) =>
    req<T>(p, { method: "PATCH", body: JSON.stringify(body) }),
  del: <T>(p: string) => req<T>(p, { method: "DELETE" }),
};

// ---- projects ----
export const useProjects = () =>
  useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/api/admin/projects") });

export const useCreateProject = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { name: string; slug?: string; description?: string }) =>
      api.post<Project>("/api/admin/projects", b),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });
};

export const useDeleteProject = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.del(`/api/admin/projects/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });
};

// ---- buckets ----
export const useBuckets = (pid: number) =>
  useQuery({
    queryKey: ["buckets", pid],
    queryFn: () => api.get<Bucket[]>(`/api/admin/projects/${pid}/buckets`),
  });

export const useCreateBucket = (pid: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { name: string; visibility: "public" | "private" }) =>
      api.post<Bucket>(`/api/admin/projects/${pid}/buckets`, b),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["buckets", pid] }),
  });
};

export const useUpdateBucket = (pid: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, visibility }: { id: number; visibility: "public" | "private" }) =>
      api.patch<Bucket>(`/api/admin/projects/${pid}/buckets/${id}`, { visibility }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["buckets", pid] }),
  });
};

export const useDeleteBucket = (pid: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.del(`/api/admin/projects/${pid}/buckets/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["buckets", pid] }),
  });
};

// ---- api keys ----
export const useApiKeys = (pid: number) =>
  useQuery({
    queryKey: ["apiKeys", pid],
    queryFn: () => api.get<ApiKey[]>(`/api/admin/projects/${pid}/api-keys`),
  });

export const useCreateApiKey = (pid: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { name: string }) =>
      api.post<CreateApiKeyResult>(`/api/admin/projects/${pid}/api-keys`, b),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["apiKeys", pid] }),
  });
};

export const useRevokeApiKey = (pid: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.del(`/api/admin/projects/${pid}/api-keys/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["apiKeys", pid] }),
  });
};

// ---- objects (admin) ----
export const useObjects = (pid: number, opts: { page: number; limit?: number }) => {
  const limit = opts.limit ?? 50;
  const offset = (Math.max(1, opts.page) - 1) * limit;
  return useQuery({
    queryKey: ["objects", pid, opts.page, limit],
    queryFn: () =>
      api.get<Page<ObjectRow>>(
        `/api/admin/projects/${pid}/objects?limit=${limit}&offset=${offset}`,
      ),
    // Keep the previous page visible while the next one loads, so the table never
    // unmounts -> the page height stays stable -> the browser doesn't reset scroll.
    placeholderData: keepPreviousData,
  });
};

export const useDeleteObject = (pid: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.del(`/api/admin/projects/${pid}/objects/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["objects", pid] }),
  });
};

export async function fetchObjectUrl(
  pid: number,
  id: number,
  disposition?: "inline" | "attachment",
): Promise<string> {
  const q = disposition ? `?disposition=${disposition}` : "";
  const r = await api.get<{ id: number; url: string; expiresInSeconds: number }>(
    `/api/admin/projects/${pid}/objects/${id}/presign${q}`,
  );
  return r.url;
}

export interface ObjectContent {
  contentType: string | null;
  size: number;
  truncated: boolean;
  content: string;
}

/** Capped UTF-8 text body of an object (for the preview modal). */
export async function fetchObjectContent(pid: number, id: number): Promise<ObjectContent> {
  return api.get<ObjectContent>(`/api/admin/projects/${pid}/objects/${id}/content`);
}

// ---- audit ----
export const useAudit = (pid: number, opts: { page: number; limit?: number }) => {
  const limit = opts.limit ?? 50;
  const offset = (Math.max(1, opts.page) - 1) * limit;
  return useQuery({
    queryKey: ["audit", pid, opts.page, limit],
    queryFn: () =>
      api.get<Page<AuditRow>>(
        `/api/admin/projects/${pid}/audit?limit=${limit}&offset=${offset}`,
      ),
    placeholderData: keepPreviousData,
  });
};
