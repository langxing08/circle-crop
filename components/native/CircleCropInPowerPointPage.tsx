import { Cards, Faq, HeroTool, Points, Section } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { ReactNode } from "react";
import { uiStringsFor } from "@/lib/ui-strings";
import { CircleCropTool } from "./CircleCropTool";
import { renderInline, toPoints } from "./render-inline";

/**
 * /circle-crop-in-powerpoint/ — the PowerPoint how-to guide, in the same
 * family as /circle-crop-avatar/, /circle-crop-image/ and /circle-crop-in-canva/:
 * the same circle-crop bench leads (the whole job runs end to end in the
 * editor on this page), then the approved copy renders in its own order —
 * the five steps, where the slide route stops short, the faster way, two
 * worked examples, troubleshooting, the slide-or-file decision and the
 * round-trip back into the deck — the questions visitors ask, and one
 * closing section by its stable id ("related-guides") at the end with its
 * guide card and the actions back to the tools. Every word is the approved
 * copy; only each known section's presentation is fixed here.
 */
type PowerPointSection = NonNullable<NativeRouteProps["content"]["sections"]>[number];

export function CircleCropInPowerPointPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const primary = content.ctas.find((cta) => cta.primary) ?? content.ctas[0];
  const otherCtas = content.ctas.filter((cta) => cta !== primary);
  const sections = content.sections ?? [];
  const closing = sections.find((section) => section.id === "related-guides");
  const body = sections.filter((section) => section !== closing);

  /** Multi-paragraph bodies keep their paragraph breaks. */
  const paragraphs = (text: string): ReactNode =>
    text
      .split("\n\n")
      .map((paragraph, index) => <p key={index}>{renderInline(paragraph)}</p>);

  const presentation: Record<string, (section: PowerPointSection) => ReactNode> = {
    steps: (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    limits: (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "faster-way": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "worked-example": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    troubleshooting: (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "get-started": (section) => (
      <Section key={section.id} id={section.id} title={section.title}>
        {section.body ? paragraphs(section.body) : null}
      </Section>
    ),
    "worked-example-avatar": (section) => (
      <Section key={section.id} id={section.id} title={section.title}>
        {section.body ? paragraphs(section.body) : null}
      </Section>
    ),
    "slide-or-file": (section) => (
      <Section key={section.id} id={section.id} title={section.title}>
        {section.body ? paragraphs(section.body) : null}
      </Section>
    ),
    "png-round-trip": (section) => (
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
              {section.body ? paragraphs(section.body) : null}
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
              {otherCtas.map((cta) => (
                <a className="quiet-link" href={cta.href} key={cta.href}>
                  {cta.label}
                </a>
              ))}
            </div>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
