import type { ReactNode } from "react";

/**
 * Approved copy sometimes carries inline markdown links ("[privacy policy](/privacy/)").
 * This renders that one construct — text and links only, nothing else — so the
 * page shows the exact approved words with working links. No other markdown.
 */
export function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    nodes.push(
      <a key={key++} href={match[2]}>
        {match[1]}
      </a>,
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

/**
 * The approved content's list items are {title, body}; the layout kit's
 * Points take {title, text}. Map at the page so no approved body is lost,
 * rendering inline links through renderInline on the way.
 */
export function toPoints(
  items?: readonly { title?: string; body?: string }[],
): { title?: ReactNode; text?: ReactNode; key?: string }[] {
  return (items ?? [])
    .filter((item) => item?.title)
    .map((item) => ({
      title: item.title,
      text: item.body ? renderInline(item.body) : undefined,
      key: item.title,
    }));
}
