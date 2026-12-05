import { ReactElement, useState } from "react";
import { MdCheck, MdContentCopy } from "react-icons/md";

export function TapTableName({ table }: { table: string }): ReactElement {
  const [copied, setCopied] = useState(false);

  async function handleCopy(): Promise<void> {
    await navigator.clipboard.writeText(table);
    setCopied(true);
    setTimeout(() => setCopied(false), 1000);
  }

  return (
    <button
      type="button"
      onClick={() => {
        void handleCopy();
      }}
      title={copied ? "Copied" : `Copy ${table}`}
      className="inline-flex items-center gap-1.5 bg-surface-2 border-2 border-border text-primary rounded px-1.5 py-0.5 text-sm"
    >
      <span className="font-mono tracking-tight">{table}</span>
      {copied ? <MdCheck size={14} /> : <MdContentCopy size={14} />}
    </button>
  );
}
