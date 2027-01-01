import { Cards, Faq, HeroTool, Points, Section } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { formatMessage, uiStringsFor } from "@/lib/ui-strings";
import type { ReactNode } from "react";
import { CircleCropTool } from "./CircleCropTool";
import { renderInline, toPoints } from "./render-inline";

/**
 * /circle-crop-in-canva/ — the Canva guide in the same family as
 * /circle-crop-image/: the same circle-crop bench leads (the "faster way"
 * the copy describes is runnable right here, on the first screen), then the
 * approved copy renders in its own order — the two Canva methods, the six
 * steps, why this tool is faster, which route fits which job — the questions
 * visitors ask, and one closing section by its stable id ("related-guides")
 * at the end with its guide cards and the actions back to the tools. Every
 * word is the approved copy; only each known section's presentation is fixed
 * here.
 */
type CanvaSection = NonNullable<NativeRouteProps["content"]["sections"]>[number];

export function CircleCropInCanvaPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const dateModified = (content.schema as { dateModified?: string } | undefined)?.dateModified;
  const primary = content.ctas.find((cta) => cta.primary) ?? content.ctas[0];
  const secondary = content.ctas.find((cta) => cta !== primary && !cta.primary);
  const sections = content.sections ?? [];
  const closing = sections.find((section) => section.id === "related-guides");
  const body = sections.filter((section) => section !== closing);

  const presentation: Record<string, (section: CanvaSection) => ReactNode> = {
    "canva-methods": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    "canva-steps": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points ordered items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    "faster-way": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    "which-to-choose": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.steps ?? section.items)} />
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
            <p>
              Working on a PowerPoint slide instead? The same job has its own
              walkthrough: <a href="/circle-crop-in-powerpoint/">how to circle crop an image in PowerPoint</a>.
            </p>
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
