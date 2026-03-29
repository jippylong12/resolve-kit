import Markdown from 'react-markdown';
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark, oneLight } from "react-syntax-highlighter/dist/esm/styles/prism";

interface IssueMarkdownProps {
  body: string;
  className?: string;
}

export function IssueMarkdown({ body, className }: IssueMarkdownProps) {
  const isDark = document.documentElement.classList.contains("dark");

  return (
    <div
      className={`prose prose-sm dark:prose-invert max-w-none ${className ?? ""}`}
      style={{ lineHeight: 1.6, fontSize: 14 }}
    >
      <Markdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw]}
        components={{
          code({ className: cls, children, ...props }) {
            const match = /language-(\w+)/.exec(cls || "");
            const isBlock = !!match;
            return isBlock ? (
              <SyntaxHighlighter
                style={isDark ? oneDark : oneLight}
                language={match[1]}
                PreTag="div"
                customStyle={{ borderRadius: 6, margin: "8px 0", fontSize: 13 }}
              >
                {String(children).replace(/\n$/, "")}
              </SyntaxHighlighter>
            ) : (
              <code
                className="bg-muted text-amber-400 rounded px-1.5 py-0.5 text-[13px] font-mono"
                {...props}
              >
                {children}
              </code>
            );
          },
          a({ href, children }) {
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-amber-500 hover:underline"
              >
                {children}
              </a>
            );
          },
          blockquote({ children }) {
            return (
              <blockquote className="border-l-4 border-amber-500/30 pl-4 text-muted-foreground italic">
                {children}
              </blockquote>
            );
          },
        }}
      >
        {body}
      </Markdown>
    </div>
  );
}
