import { type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { Button } from "./ui";

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-800">
      <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-6 py-3">
        <Link to="/" className="flex items-center gap-2 font-semibold text-neutral-900">
          <span className="grid h-7 w-7 place-items-center rounded bg-neutral-900 text-xs font-bold text-white">
            U
          </span>
          Unify Storage
        </Link>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-neutral-500">{user?.username}</span>
          <Button variant="ghost" size="sm" onClick={logout}>
            Sign out
          </Button>
        </div>
      </header>
      <main className="mx-auto w-[92%] min-w-[1100px] max-w-[1600px] px-6 py-8">{children}</main>
    </div>
  );
}
