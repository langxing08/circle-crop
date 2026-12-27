import { Closing, Faq, HeroTool, Points, Section } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { ReactNode } from "react";
import { uiStringsFor } from "@/lib/ui-strings";
import { CircleCropTool } from "./CircleCropTool";
import { renderInline, toPoints } from "./render-inline";

/**
 * /circle-crop-png/ — the transparent-PNG variant of the tool. The same
 * circle-crop bench leads (PNG is already the tool's default export), then
 * the page answers the export questions in order: why the corners are
 * transparent (with the tool's own circle output shown over two backgrounds
 * so the clear corners are visible), the four export steps, how to choose a
 * size, where the PNG goes, the questions visitors ask, and one closing
 * action back at the tool. Sections render in the approved copy's order;
 * only each known section's presentation is fixed here.
 */
type PngSection = NonNullable<NativeRouteProps["content"]["sections"]>[number];

export function CircleCropPngPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const primary = content.ctas.find((cta) => cta.primary) ?? content.ctas[0];
  const secondary = content.ctas.find((cta) => cta !== primary && !cta.primary);
  const sections = content.sections ?? [];
  const closing = sections.find((section) => section.id === "closing");
  const body = sections.filter((section) => section !== closing);

  /**
   * The tool's own circle output (the sample run, generated end-to-end like
   * a visitor's run) over two backgrounds at once: the transparency
   * checkerboard on the left, a solid page colour on the right. Where the
   * PNG has no pixels — the corners — both show through. The dashed ring is
   * the crop guide the tool draws while you position the circle.
   */
  const alphaFigure = (
    <figure className="crop-alpha" data-shipsite-sample>
      <div className="crop-alpha-stage">
        <span className="crop-alpha-half checkerboard" aria-hidden="true" />
        <span className="crop-alpha-half crop-alpha-solid" aria-hidden="true" />
        <svg className="crop-alpha-ring" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          <circle cx="50" cy="50" r="46.5" />
        </svg>
        <img
          src="/images/sample-circle.png"
          alt={t.alphaAlt}
          width={512}
          height={512}
          loading="lazy"
          decoding="async"
        />
      </div>
      <figcaption className="crop-figure-caption">{t.alphaCaption}</figcaption>
      <p className="crop-figure-credit">{t.sampleCredit}</p>
    </figure>
  );

  const presentation: Record<string, (section: PngSection) => ReactNode> = {
    "why-transparent": (section) => (
      <Section
        key={section.id}
        id={section.id}
        title={section.title}
        lead={renderInline(section.body)}
        aside={alphaFigure}
      >
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "how-to-export": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points ordered items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    "choosing-size": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "where-to-use": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <div className="crop-cards">
          {(section.items ?? []).map((item) => (
            <article className="crop-card" key={item.title}>
              <h3>{item.title}</h3>
              <p>{renderInline(item.body)}</p>
            </article>
          ))}
        </div>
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
