import { CircleAlert, CircleCheck, X } from "lucide-react";

export interface ToastItem {
  id: number;
  kind: "ok" | "error";
  title: string;
  sub?: string;
}

export function Toasts({ items, onDismiss }: { items: ToastItem[]; onDismiss: (id: number) => void }) {
  return (
    <div className="toasts" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} role="status" className={`toast ${t.kind === "error" ? "error" : ""}`}>
          {t.kind === "ok" ? (
            <CircleCheck size={18} color="var(--sun)" aria-hidden="true" />
          ) : (
            <CircleAlert size={18} color="var(--crimson)" aria-hidden="true" />
          )}
          <div className="stack" style={{ flex: 1, gap: 2 }}>
            <p style={{ fontWeight: 600 }}>{t.title}</p>
            {t.sub && <p className="toast-sub">{t.sub}</p>}
          </div>
          <button type="button" className="btn btn-ghost btn-sm btn-icon" style={{ color: "inherit" }} aria-label="Dismiss" onClick={() => onDismiss(t.id)}>
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
