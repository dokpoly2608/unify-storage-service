import { createRoot } from "react-dom/client";
import "./index.css";

// Placeholder root. The full admin console (login, project/key/bucket/object
// browsers, presign, allowlist, audit, usage) is built in Phase 6.
function App() {
  return (
    <div className="min-h-screen flex items-center justify-center text-neutral-600">
      <div className="text-center">
        <h1 className="text-2xl font-semibold text-neutral-900">Unify Storage</h1>
        <p className="mt-2 text-sm">Admin console — scaffolded. See Phase 6.</p>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
