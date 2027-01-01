import { Faq, HeroTool, Points, Section } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { ReactNode } from "react";

/**
 * /circle-crop-photoshop/ — the Photoshop guide, in the same family as
 * /circle-crop-in-canva/ and /circle-crop-in-powerpoint/: the same header,
 * footer, type and palette, the approved copy rendered verbatim in its own
 * order — the five steps, the export settings, the honest costs, the browser
 * faster-way, the two worked examples, troubleshooting — the questions
 * visitors ask, and one closing section by its stable id ("which-route") at
 * the end with its guide links and the actions back to the tools. This page
 * is content only: no tool, no upload, no price. Every word is the approved
 * copy; only each known section's presentation is fixed here.
 */
type PhotoshopSection = NonNullable<
  NativeRouteProps["content"]["sections"]
>[number];

/**
 * The guide's bodies carry the same inline constructs the other guides do —
 * [links](/targets/) — plus **bold** lead-ins on the troubleshooting bullets
 * and "Split on blank lines" multi-paragraph bodies. Render those three and
 * nothing else, so the page shows the exact approved words with working
 * links and real emphasis.
 */
function bolds(segment: string, base: number): ReactNode[] {
  const parts = segment.split(/\*\*([^*]+)\*\*/g);
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={`b${base}-${i}`}>{part}</strong> : part,
  );
}

function inlineGuide(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(...bolds(text.slice(last, match.index), key));
    nodes.push(
      <a key={`l${key++}`} href={match[2]}>
        {match[1]}
      </a>,
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push(...bolds(text.slice(last), key));
  return nodes;
}

/** Paragraph bodies: blank-line-separated paragraphs, "- " lines a list. */
function guideBody(body: string): ReactNode[] {
  const out: ReactNode[] = [];
  let list: ReactNode[] = [];
  const flush = () => {
    if (list.length) {
      out.push(<ul key={`ul${out.length}`}>{list}</ul>);
      list = [];
    }
  };
  for (const [index, para] of body.split("\n\n").entries()) {
    if (para.startsWith("- ")) {
      list.push(<li key={index}>{inlineGuide(para.slice(2))}</li>);
    } else {
      flush();
      out.push(<p key={index}>{inlineGuide(para)}</p>);
    }
  }
  flush();
  return out;
}

export function CircleCropPhotoshopPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const primary = content.ctas.find((cta) => cta.primary) ?? content.ctas[0];
  const secondary = content.ctas.find((cta) => cta !== primary && !cta.primary);
  const sections = content.sections ?? [];
  const closing = sections.find((section) => section.id === "which-route");
  const body = sections.filter((section) => section !== closing);

  const presentation: Record<string, (section: PhotoshopSection) => ReactNode> = {
    "photoshop-steps": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={inlineGuide(section.body)}>
        <Points ordered items={toPoints(section.items)} />
      </Section>
    ),
    "export": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={inlineGuide(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "limits": (section) => (
      <Section key={section.id} id={section.id} title={section.title}>
        {guideBody(section.body ?? "")}
      </Section>
    ),
    "faster-way": (section) => (
      <Section key={section.id} id={section.id} title={section.title}>
        {guideBody(section.body ?? "")}
      </Section>
    ),
    "worked-example": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={inlineGuide(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "troubleshooting": (section) => (
      <Section key={section.id} id={section.id} title={section.title}>
        {guideBody(section.body ?? "")}
      </Section>
    ),
    "worked-example-avatar": (section) => (
      <Section key={section.id} id={section.id} title={section.title}>
        {guideBody(section.body ?? "")}
      </Section>
    ),
    "practice-both-routes": (section) => (
      <Section key={section.id} id={section.id} title={section.title}>
        {guideBody(section.body ?? "")}
      </Section>
    ),
  };

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <HeroTool id="tool" title={content.h1 ?? content.title} lead={inlineGuide(content.heroText)}>
          <div className="ss-closing-action">
            {primary ? (
              <a className="ss-primary" href={primary.href}>
                {primary.label}
              </a>
            ) : null}
            {secondary ? (
              <a className="quiet-link" href={secondary.href}>
                {secondary.label}
              </a>
            ) : null}
          </div>
        </HeroTool>
        {body.map((section) =>
          presentation[section.id]?.(section) ?? (
            <Section key={section.id} id={section.id} title={section.title}>
              {section.body ? <p>{inlineGuide(section.body)}</p> : null}
            </Section>
          ),
        )}
        {content.faq?.length ? (
          <Section id="questions" title={t.faqHeading}>
            <Faq
              items={content.faq.map((entry) => ({
                question: entry.question,
                answer: inlineGuide(entry.answer),
                key: entry.question,
              }))}
            />
          </Section>
        ) : null}
        {closing ? (
          <Section
            id={closing.id}
            title={closing.title}
            lead={inlineGuide(closing.body)}
            band
            className="ss-closing"
          >
            <div className="ss-closing-action">
              {primary ? (
                <a className="ss-primary" href={primary.href}>
                  {primary.label}
                </a>
              ) : null}
              {secondary ? (
                <a className="quiet-link" href={secondary.href}>
                  {secondary.label}
                </a>
              ) : null}
            </div>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

/**
 * The approved content's list items are {title, body}; the layout kit's
 * Points take {title, text}. Map at the page so no approved body is lost,
 * rendering inline links on the way (same shape as the other guides' pages).
 */
function toPoints(
  items?: readonly { title?: string; body?: string }[],
): { title?: ReactNode; text?: ReactNode; key?: string }[] {
  return (items ?? [])
    .filter((item) => item?.title)
    .map((item) => ({
      title: item.title,
      text: item.body ? inlineGuide(item.body) : undefined,
      key: item.title,
    }));
}
