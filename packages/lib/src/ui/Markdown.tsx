import "katex/dist/katex.min.css";
import "highlight.js/styles/github.css";
import "./markdown.css";

import classNames from "classnames";
import { ReactElement, ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { Link } from "./Link";

function MarkdownLink({
  href,
  children,
}: {
  href?: string;
  children?: ReactNode;
}): ReactElement {
  const url = href ?? "";
  const external = /^https?:\/\//.test(url);
  return (
    <Link href={url} external={external}>
      {children}
    </Link>
  );
}

function MarkdownParagraph({
  children,
}: {
  children?: ReactNode;
}): ReactElement {
  return <span>{children}</span>;
}

function MarkdownPre({ children }: { children?: ReactNode }): ReactElement {
  return (
    <pre className="overflow-x-auto rounded border border-border bg-surface-2 px-3 py-1.5 font-mono text-sm leading-normal text-primary">
      {children}
    </pre>
  );
}

function MarkdownCode({
  className,
  children,
}: {
  className?: string;
  children?: ReactNode;
}): ReactElement {
  return <code className={className}>{children}</code>;
}

export function Markdown({
  children,
  blocks = false,
}: {
  children: string;
  blocks?: boolean;
}): ReactElement {
  const components: Components = {
    a: MarkdownLink,
    pre: MarkdownPre,
    code: MarkdownCode,
  };
  if (!blocks) {
    components.p = MarkdownParagraph;
  }

  return (
    <div
      className={classNames(
        "markdown-body prose prose-sm dark:prose-invert max-w-none leading-normal",
        "prose-a:no-underline prose-code:bg-transparent prose-code:font-normal",
        "prose-code:before:content-none prose-code:after:content-none",
        "[&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.9em]",
        blocks
          ? [
              "[&>*]:my-0",
              "[&>p]:mb-2 [&>pre]:mb-2 [&>ul]:mb-2 [&>ol]:mb-2",
              "[&>:is(h1,h2,h3,h4)]:mt-3 [&>:is(h1,h2,h3,h4)]:mb-1",
              "[&>:first-child]:mt-0 [&>:last-child]:mb-0",
            ]
          : "prose-p:my-0",
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, rehypeHighlight]}
        components={components}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
