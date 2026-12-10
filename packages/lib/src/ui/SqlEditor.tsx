import { ReactElement, useMemo, useRef } from "react";
import Editor from "@monaco-editor/react";
import { useTheme } from "./useTheme";

interface SqlEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  height?: string;
  onRunQuery?: () => void;
}

export function SqlEditor({
  value,
  onChange,
  disabled = false,
  height = "280px",
  onRunQuery,
}: SqlEditorProps): ReactElement {
  const { effectiveTheme } = useTheme();
  const onRunQueryRef = useRef(onRunQuery);

  onRunQueryRef.current = onRunQuery;

  const editorOptions = useMemo(
    () => ({
      readOnly: disabled,
      minimap: { enabled: false },
      fontSize: 14,
      scrollBeyondLastLine: false,
      wordWrap: "on" as const,
      automaticLayout: true,
      tabSize: 2,
    }),
    [disabled],
  );

  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <Editor
        height={height}
        language="sql"
        theme={effectiveTheme === "dark" ? "vs-dark" : "vs"}
        value={value}
        onChange={(next) => onChange(next ?? "")}
        onMount={(editor, monaco) => {
          editor.addCommand(
            monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter,
            () => {
              onRunQueryRef.current?.();
            },
          );
        }}
        options={editorOptions}
      />
    </div>
  );
}
