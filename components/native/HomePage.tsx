import { Closing, Faq, HeroTool, Points, Section } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { ReactNode } from "react";
import { uiStringsFor } from "@/lib/ui-strings";
import { CircleCropTool } from "./CircleCropTool";
import { renderInline, toPoints } from "./render-inline";

/**
 * The home page. The tool is the first screen under one compact line; the
 * short answer sits directly under it, then the sections answer the
 * visitor's questions in order — how the crop works, what people crop
 * (beside the tool's own sample output), the questions they ask, and one
 * closing action in the tool's own verb. Sections render in the approved
 * copy's order; only each known section's presentation is fixed here.
 */
type HomeSection = NonNullable<NativeRouteProps["content"]["sections"]>[number];

export function HomePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const primary = content.ctas.find((cta) => cta.primary) ?? content.ctas[0];
  const secondary = content.ctas.find((cta) => cta !== primary && !cta.primary);
  const sections = content.sections ?? [];
  const closing = sections.find((section) => section.id === "closing");
  const body = sections.filter((section) => section !== closing);

  const sampleFigure = (
    <figure className="crop-figure" data-shipsite-sample>
      <div className="crop-figure-media checkerboard">
        <img
          src="/images/sample-circle.png"
          alt={t.figureAlt}
          width={1024}
          height={1024}
          loading="lazy"
          decoding="async"
        />
      </div>
      <figcaption className="crop-figure-caption">{t.figureCaption}</figcaption>
      <p className="crop-figure-credit">{t.sampleCredit}</p>
    </figure>
  );

  const presentation: Record<string, (section: HomeSection) => ReactNode> = {
    "how-it-works": (section) => (
      <Section key={section.id} id={section.id} title={section.title}>
        <p>{renderInline(section.body)}</p>
        <Points ordered items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    "use-cases": (section) => (
      <Section
        key={section.id}
        id={section.id}
        title={section.title}
        aside={sampleFigure}
      >
        <p>{renderInline(section.body)}</p>
        <Points items={toPoints(section.items ?? section.steps)} />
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
          <Closing
            id={closing.id}
            title={closing.title}
            line={renderInline(closing.body)}
            action={
              <>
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
              </>
            }
          />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
