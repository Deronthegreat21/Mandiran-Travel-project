"use client";

import { useState } from "react";

export function CopyField({ value, label }: { value: string; label: string }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <div className="row">
      <label style={{ flex: "1 1 300px" }}>
        {label}
        <input readOnly value={shown ? value : "•".repeat(48)} onFocus={(e) => shown && e.currentTarget.select()} />
      </label>
      <button type="button" className="btn" onClick={() => setShown((s) => !s)}>{shown ? "Hide" : "Show"}</button>
      <button
        type="button"
        className="btn primary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            setShown(true);
          }
        }}
      >
        {copied ? "Copied!" : "Copy link"}
      </button>
    </div>
  );
}
