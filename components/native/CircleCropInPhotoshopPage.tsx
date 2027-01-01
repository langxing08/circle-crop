import { Faq, HeroTool, Points, Section } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { ReactNode } from "react";
import { uiStringsFor } from "@/lib/ui-strings";
import { CircleCropTool } from "./CircleCropTool";
import { renderInline, toPoints } from "./render-inline";

/**
 * /circle-crop-photoshop/ — the Photoshop guide, in the same family as
 * /circle-crop-in-powerpoint/ and /circle-crop-in-canva/: the same circle-crop
 * bench leads (the whole job runs end to end in the editor on this page), then
 * the approved copy renders in its own order — the marquee steps, the export
 * rules, the common failures, the route comparison, a practice plan, the
 * related guides — the questions visitors ask, and the actions back to the
 * tools rendered once at the end. Every word is the approved copy; only each
 * known section's presentation is fixed here.
 */
type PhotoshopSection = NonNullable<NativeRouteProps["content"]["sections"]>[number];

export function CircleCropInPhotoshopPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const primary = content.ctas.find((cta) => cta.primary) ?? content.ctas[0];
  const secondary = content.ctas.filter((cta) => cta !== primary);
  const sections = content.sections ?? [];

  const presentation: Record<string, (section: PhotoshopSection) => ReactNode> = {
    "photoshop-steps": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points ordered items={toPoints(section.items)} />
      </Section>
    ),
    export: (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "common-mistakes": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "which-route": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "practice-both-routes": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
        <div className="ss-closing-action">
          {primary ? (
            <a className="ss-primary" href={primary.href}>
              {primary.label}
            </a>
          ) : null}
          {secondary.map((cta) => (
            <a className="quiet-link" href={cta.href} key={cta.href}>
              {cta.label}
            </a>
          ))}
        </div>
      </Section>
    ),
    "related-guides": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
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
        {sections.map(
          (section) =>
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
      </main>
      <SiteFooter config={config} />
    </>
  );
}
