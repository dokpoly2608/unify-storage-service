import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useCreateProject, useDeleteProject, useProjects } from "../api";
import { Badge, Button, Card, Empty, Field, IconButton, Input, Spinner } from "../components/ui";
import { Trash2 } from "lucide-react";

export function Projects() {
  const { data, isLoading } = useProjects();
  const create = useCreateProject();
  const del = useDeleteProject();
  const [name, setName] = useState("");

  function onCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    create.mutate({ name: name.trim() }, { onSuccess: () => setName("") });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">Projects</h1>
        <p className="text-sm text-neutral-500">
          Each consuming app is a project with its own buckets and API keys.
        </p>
      </div>

      <Card className="p-4">
        <form onSubmit={onCreate} className="flex items-end gap-3">
          <div className="flex-1">
            <Field label="New project name">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. snapshot-kb" />
            </Field>
          </div>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? "Creating…" : "Create"}
          </Button>
        </form>
        {create.isError && (
          <div className="mt-2 text-sm text-red-600">{(create.error as Error).message}</div>
        )}
      </Card>

      <Card>
        {isLoading ? (
          <div className="p-4"><Spinner /></div>
        ) : !data || data.length === 0 ? (
          <Empty text="No projects yet" />
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-neutral-200 text-left text-xs uppercase text-neutral-400">
              <tr>
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Slug</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Created</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.map((p) => (
                <tr key={p.id} className="border-b border-neutral-100 last:border-0">
                  <td className="px-4 py-2.5">
                    <Link to={`/projects/${p.id}`} className="font-medium text-neutral-900 hover:underline">
                      {p.name}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-neutral-500">{p.slug}</td>
                  <td className="whitespace-nowrap px-4 py-2.5"><Badge tone="green">{p.status}</Badge></td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-neutral-500">{fmt(p.created_at)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <IconButton
                      label="Delete"
                      variant="ghost"
                      onClick={() => window.confirm(`Delete ${p.name}?`) && del.mutate(p.id)}
                    >
                      <Trash2 size={15} />
                    </IconButton>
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

export function fmt(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}
