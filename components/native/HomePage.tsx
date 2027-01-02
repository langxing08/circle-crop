import { Closing, Faq, HeroTool, Points, Section } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { ReactNode } from "react";
import { formatMessage, uiStringsFor } from "@/lib/ui-strings";
import { CircleCropTool } from "./CircleCropTool";
import { renderInline, toPoints } from "./render-inline";

/**
 * The home page. The tool is the first screen under one compact line; the
 * approved drawing then answers the visitor's questions in order: how the
 * crop works as the lead under the tool, a row that sets who it is for (the
 * situation cards, each led by the site's ring glyph) beside the tool's own
 * sample run (produced end-to-end like a visitor's run), the questions they
 * ask, and one closing action in the tool's own verb. Sections render in the
 * approved copy's order; only each known section's presentation is fixed here.
 */
type HomeSection = NonNullable<NativeRouteProps["content"]["sections"]>[number];

export function HomePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const dateModified = (content.schema as { dateModified?: string } | undefined)?.dateModified;
  const sections = content.sections ?? [];
  const closing = sections.find(
    (section) => section.id === "closing" || section.id === "start-cropping",
  );
  const answerSection = sections.find((section) => section.id === "what-is");
  const leadSection = sections.find((section) => section.id === "how-it-works");
  const rowSections = sections.filter(
    (section) =>
      section.id !== "how-it-works" &&
      section.id !== "what-is" &&
      section !== closing,
  );

  /**
   * The sample pair: the original square photo on the left, the tool's circle
   * output on the right, over the transparency checkerboard so the clear
   * corners are visible. The tool's own "try the sample" button loads this
   * exact input, so the pair can be reproduced and edited live.
   */
  const sampleFigure = (
    <figure className="crop-sample" data-shipsite-sample>
      <div className="crop-sample-frames">
        <div className="crop-sample-frame">
          <span className="crop-sample-media">
            <img
              src="/images/sample-source.jpg"
              alt={t.sampleSourceAlt}
              width={1600}
              height={1200}
              loading="lazy"
              decoding="async"
            />
          </span>
          <span className="crop-sample-label">{t.sampleBefore}</span>
        </div>
        <div className="crop-sample-frame">
          <span className="crop-sample-media checkerboard">
            <img
              src="/images/sample-circle.png"
              alt={t.figureAlt}
              width={512}
              height={512}
              loading="lazy"
              decoding="async"
            />
          </span>
          <span className="crop-sample-label">{t.sampleAfter}</span>
        </div>
      </div>
      <figcaption className="crop-figure-caption">{t.figureCaption}</figcaption>
      <p className="crop-figure-credit" data-shipsite-example-credit>{t.sampleCredit}</p>
    </figure>
  );

  /**
   * The optimized derived builds of the same sample pair (sample-source and
   * sample-circle), shown beside the direct circle-crop answer so the page
   * cites its own built-in example where the answer to "circle crop" lives.
   */
  const derivedSampleFigure = (
    <figure className="crop-sample" data-shipsite-sample>
      <div className="crop-sample-frames">
        <div className="crop-sample-frame">
          <span className="crop-sample-media">
            <img
              src="/images/derived/sample-source.w480.webp"
              alt={t.sampleSourceAlt}
              width={480}
              height={360}
              loading="lazy"
              decoding="async"
            />
          </span>
          <span className="crop-sample-label">{t.sampleBefore}</span>
        </div>
        <div className="crop-sample-frame">
          <span className="crop-sample-media checkerboard">
            <img
              src="/images/derived/sample-circle.w480.webp"
              alt={t.figureAlt}
              width={480}
              height={480}
              loading="lazy"
              decoding="async"
            />
          </span>
          <span className="crop-sample-label">{t.sampleAfter}</span>
        </div>
      </div>
      <figcaption className="crop-figure-caption">{t.figureCaption}</figcaption>
    </figure>
  );

  const presentation: Record<string, (section: HomeSection) => ReactNode> = {
    "what-is": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        {(section.items ?? []).map((item) => (
          <p key={item.title}>
            <strong>{item.title}:</strong> {renderInline(item.body)}
          </p>
        ))}
      </Section>
    ),
    "how-it-works": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points ordered items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    "use-cases": (section) => (
      <Section
        key={section.id}
        id={section.id}
        title={section.title}
        lead={renderInline(section.body)}
        aside={sampleFigure}
      >
        <div className="crop-cards">
          {(section.items ?? []).map((item) => (
            <article className="crop-card" key={item.title}>
              <span className="crop-card-ring" aria-hidden="true" />
              <h3>{item.title}</h3>
              <p>{renderInline(item.body)}</p>
            </article>
          ))}
        </div>
      </Section>
    ),
    "circle-crop-answer": (section) => (
      <Section
        key={section.id}
        id={section.id}
        title={section.title}
        lead={renderInline(section.body)}
        aside={derivedSampleFigure}
      >
        {(section.items ?? []).map((item) => (
          <p key={item.title}>
            <strong>{item.title}:</strong> {renderInline(item.body)}
          </p>
        ))}
      </Section>
    ),
    "sizes-and-export": (section) => (
      <Section
        key={section.id}
        id={section.id}
        title={section.title}
        lead={renderInline(section.body)}
      >
        {(section.items ?? []).map((item) => (
          <p key={item.title}>
            <strong>{item.title}:</strong> {renderInline(item.body)}
          </p>
        ))}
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
        {answerSection ? presentation["what-is"]?.(answerSection) : null}
        {leadSection ? presentation["how-it-works"]?.(leadSection) : null}
        {rowSections.map((section) =>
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
              <a className="ss-primary" href="#tool">
                {t.notReadyCta}
              </a>
            }
          />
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
