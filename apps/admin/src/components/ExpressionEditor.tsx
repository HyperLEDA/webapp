import Editor from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import type { editor, Position } from "monaco-editor";
import { ReactElement } from "react";
import { useTheme } from "@leda/lib/ui";
import {
  CROSSMATCH_EXPRESSION_TOKENS,
  EXPRESSION_TOKENS,
} from "./expressionTokens";

const LANGUAGE_ID = "leda-expression";
const CROSSMATCH_LANGUAGE_ID = "leda-crossmatch-expression";
const CROSSMATCH_FIELDS = [
  "ra",
  "e_ra",
  "dec",
  "e_dec",
  "redshift",
  "redshift_error",
  "type",
  "name",
];

const registeredLanguages = new Set<string>();

function registerExpressionLanguage(
  monaco: typeof Monaco,
  languageId: string,
): void {
  if (registeredLanguages.has(languageId)) {
    return;
  }
  const crossmatch = languageId === CROSSMATCH_LANGUAGE_ID;
  const tokens = crossmatch ? CROSSMATCH_EXPRESSION_TOKENS : EXPRESSION_TOKENS;
  monaco.languages.register({ id: languageId });
  monaco.languages.setMonarchTokensProvider(languageId, {
    keywords: tokens.map((token) => token.label),
    tokenizer: {
      root: [
        [/"(?:\\.|[^"\\])*"/, "string"],
        [/'[^']*'/, "string"],
        [/\d+(?:\.\d+)?/, "number"],
        [/[+\-*/%=()<>!&|,]/, "delimiter"],
        [
          /[a-zA-Z_]\w*/,
          {
            cases: {
              "@keywords": "keyword",
              "@default": "identifier",
            },
          },
        ],
      ],
    },
  });
  monaco.languages.registerCompletionItemProvider(languageId, {
    triggerCharacters: crossmatch ? ["(", '"', "'"] : ["(", '"'],
    provideCompletionItems(model: editor.ITextModel, position: Position) {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      if (crossmatch) {
        const prefix = model
          .getLineContent(position.lineNumber)
          .slice(0, position.column - 1);
        const lookup = /\b(record|candidate)\(\s*["']\w*$/u.exec(prefix)?.[1];
        if (lookup) {
          const fields = [
            lookup === "record" ? "id" : "pgc",
            ...CROSSMATCH_FIELDS,
          ];
          return {
            suggestions: fields.map((field) => ({
              label: field,
              kind: monaco.languages.CompletionItemKind.Field,
              insertText: field,
              range,
            })),
          };
        }
      }
      return {
        suggestions: tokens.map((token) => ({
          label: token.label,
          kind:
            token.kind === "function"
              ? monaco.languages.CompletionItemKind.Function
              : monaco.languages.CompletionItemKind.Constant,
          insertText: token.insert,
          insertTextRules:
            monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: token.detail,
          documentation: token.detail,
          range,
        })),
      };
    },
  });
  monaco.languages.registerHoverProvider(languageId, {
    provideHover(model: editor.ITextModel, position: Position) {
      const word = model.getWordAtPosition(position);
      if (!word) {
        return null;
      }
      const token = tokens.find((item) => item.label === word.word);
      if (!token) {
        return null;
      }
      return {
        range: {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn,
        },
        contents: [{ value: `**${token.label}**` }, { value: token.detail }],
      };
    },
  });
  registeredLanguages.add(languageId);
}

const EDITOR_HEIGHT_PX = 110;

export function ExpressionEditor({
  value,
  onChange,
  disabled,
  ariaLabel,
  crossmatch = false,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  ariaLabel?: string;
  crossmatch?: boolean;
}): ReactElement {
  const { effectiveTheme } = useTheme();
  const languageId = crossmatch ? CROSSMATCH_LANGUAGE_ID : LANGUAGE_ID;

  return (
    <div className="overflow-hidden rounded border border-border bg-surface-2 focus-within:ring-2 focus-within:ring-accent focus-within:border-transparent">
      <Editor
        height={`${EDITOR_HEIGHT_PX}px`}
        language={languageId}
        theme={effectiveTheme === "dark" ? "vs-dark" : "light"}
        value={value}
        onChange={(next) => {
          onChange(next ?? "");
        }}
        beforeMount={(monaco) => {
          registerExpressionLanguage(monaco, languageId);
        }}
        options={{
          ariaLabel,
          readOnly: disabled,
          minimap: { enabled: false },
          lineNumbers: "off",
          folding: false,
          glyphMargin: false,
          lineDecorationsWidth: 12,
          lineNumbersMinChars: 0,
          scrollBeyondLastLine: false,
          wordWrap: "on",
          fontSize: 14,
          lineHeight: 22,
          padding: { top: 10, bottom: 10 },
          overviewRulerLanes: 0,
          hideCursorInOverviewRuler: true,
          renderLineHighlight: "none",
          scrollbar: {
            vertical: "auto",
            horizontal: "hidden",
            alwaysConsumeMouseWheel: false,
          },
          quickSuggestions: { other: true, comments: false, strings: true },
          wordBasedSuggestions: "off",
          suggestOnTriggerCharacters: true,
          acceptSuggestionOnEnter: "off",
          tabCompletion: "on",
          automaticLayout: true,
          contextmenu: false,
          fixedOverflowWidgets: true,
        }}
        loading={<div style={{ height: EDITOR_HEIGHT_PX }} />}
      />
    </div>
  );
}
