import { Cards, Faq, HeroTool, Points, Section } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { ReactNode } from "react";
import { formatMessage, uiStringsFor } from "@/lib/ui-strings";
import { CircleCropTool } from "./CircleCropTool";
import { renderInline, toPoints } from "./render-inline";

/**
 * /circle-crop-on-iphone/ — the iPhone guide, in the same family as
 * /circle-crop-image/ and /circle-crop-in-canva/: the same circle-crop bench
 * leads (the whole job runs end to end in the editor on this page), then the
 * approved copy renders in its own order — what Photos can and cannot do, the
 * Safari walkthrough, a worked example, export sizes, touch tips, the
 * workarounds, the bordered example and the quick fixes — the questions
 * visitors ask, and one closing section by its stable id ("using-the-png")
 * once at the end with its guide cards and the actions back to the tools.
 * Every word is the approved copy; only each known section's presentation is
 * fixed here.
 */
type IphoneSection = NonNullable<NativeRouteProps["content"]["sections"]>[number];

/** The approved prose carries its own blank-line paragraph breaks. */
function paragraphs(body: string): ReactNode[] {
  return body
    .split(/\n\n+/)
    .filter((paragraph) => paragraph.trim().length > 0)
    .map((paragraph, index) => <p key={index}>{renderInline(paragraph.trim())}</p>);
}

export function CircleCropOnIphonePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const dateModified = (content.schema as { dateModified?: string } | undefined)?.dateModified;
  const primary = content.ctas.find((cta) => cta.primary) ?? content.ctas[0];
  const secondary = content.ctas.find((cta) => cta !== primary && !cta.primary);
  const sections = content.sections ?? [];
  const closing = sections.find((section) => section.id === "using-the-png");
  const body = sections.filter((section) => section !== closing);

  const presentation: Record<string, (section: IphoneSection) => ReactNode> = {
    "photos-app": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "safari-tool": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points ordered items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    "worked-example": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points ordered items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    "export-sizes": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "touch-tips": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    alternatives: (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "bordered-example": (section) => (
      <Section key={section.id} id={section.id} title={section.title}>
        {section.body ? paragraphs(section.body) : null}
      </Section>
    ),
    troubleshooting: (section) => (
      <Section key={section.id} id={section.id} title={section.title}>
        {section.body ? paragraphs(section.body) : null}
      </Section>
    ),
  };

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <HeroTool id="tool" title={content.h1 ?? content.title} lead={renderInline(content.heroText)}>
          <CircleCropTool
            strings={t}
            sampleSrc="/images/sample-source.jpg"
            sampleName="dusk-lake-sample.jpg"
          />
        </HeroTool>
        {body.map((section) =>
          presentation[section.id]?.(section) ?? (
            <Section key={section.id} id={section.id} title={section.title}>
              {section.body ? <p>{renderInline(section.body)}</p> : null}
            </Section>
          ),
        )}
        {content.faq?.length ? (
          <Section id="questions" title={t.faqHeading}>
            <Faq
              items={content.faq.map((entry) => ({
                question: entry.question,
                answer: renderInline(entry.answer),
                key: entry.question,
              }))}
            />
          </Section>
        ) : null}
        {closing ? (
          <Section
            id={closing.id}
            title={closing.title}
            lead={renderInline(closing.body)}
            band
            className="ss-closing"
          >
            <Cards>
              {(closing.items ?? []).map((item) => (
                <div className="crop-card" key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{renderInline(item.body)}</p>
                </div>
              ))}
            </Cards>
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
        {dateModified ? (
          <p className="cc-doc-date ss-container">
            {formatMessage(t.lastUpdated, { date: dateModified })}
          </p>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
