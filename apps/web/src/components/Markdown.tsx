import { Fragment, type ReactNode } from 'react';

/** Tiny safe Markdown renderer (headings, lists, code fences, bold, inline code, links). */
export function Markdown({ content, className }: { content?: string | null; className?: string }) {
  if (!content) return null;
  const blocks = content.replace(/\r\n/g, '\n').split(/```/);
  const nodes: ReactNode[] = [];

  blocks.forEach((block, bi) => {
    if (bi % 2 === 1) {
      const [lang, ...code] = block.split('\n');
      nodes.push(
        <pre key={`c${bi}`}>
          <code>{(code.join('\n') || lang).trim()}</code>
        </pre>,
      );
      return;
    }
    const lines = block.split('\n');
    let list: { ordered: boolean; items: string[] } | null = null;
    const flush = (key: string) => {
      if (!list) return;
      const Tag = list.ordered ? 'ol' : 'ul';
      nodes.push(
        <Tag key={key}>
          {list.items.map((it, i) => (
            <li key={i}>{renderInline(it)}</li>
          ))}
        </Tag>,
      );
      list = null;
    };
    lines.forEach((raw, li) => {
      const line = raw.trimEnd();
      const ul = line.match(/^\s*[-*]\s+(.*)$/);
      const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
      if (ul || ol) {
        const ordered = Boolean(ol);
        const text = (ul?.[1] ?? ol?.[1] ?? '').trim();
        if (!list || list.ordered !== ordered) {
          flush(`l${bi}-${li}`);
          list = { ordered, items: [] };
        }
        list.items.push(text);
        return;
      }
      flush(`l${bi}-${li}`);
      if (!line.trim()) return;
      const h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) {
        const level = h[1].length;
        const Tag = (`h${level}` as any) as keyof JSX.IntrinsicElements;
        nodes.push(<Tag key={`h${bi}-${li}`}>{renderInline(h[2])}</Tag>);
        return;
      }
      if (/^[-*_]{3,}$/.test(line)) {
        nodes.push(<hr key={`r${bi}-${li}`} className="my-4 border-border" />);
        return;
      }
      nodes.push(<p key={`p${bi}-${li}`}>{renderInline(line)}</p>);
    });
    flush(`end${bi}`);
  });

  return <div className={className ?? 'md-body'}>{nodes}</div>;
}

function renderInline(text: string): ReactNode {
  // Tokenize inline code, bold, links, italic.
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    if (!part) return null;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) return <a key={i} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}
