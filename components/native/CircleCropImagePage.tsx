import { Cards, Faq, HeroTool, Points, Section } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { ReactNode } from "react";
import { formatMessage, uiStringsFor } from "@/lib/ui-strings";
import { CircleCropTool } from "./CircleCropTool";
import { renderInline, toPoints } from "./render-inline";

/**
 * /circle-crop-image/ — the general "circle crop image" guide, in the same
 * family as /circle-crop-avatar/ and /circle-crop-png/: the same circle-crop
 * bench leads (the whole job runs end to end in the editor on this page),
 * then the approved copy renders in its own order — what the job is, the six
 * steps, a worked example, sizes, transparency, placement — the questions
 * visitors ask, and one closing section by its stable id ("related-guides")
 * at the end with its guide cards and the actions back to the tools. Every
 * word is the approved copy; only each known section's presentation is fixed
 * here.
 */
type ImageSection = NonNullable<NativeRouteProps["content"]["sections"]>[number];

export function CircleCropImagePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const dateModified = (content.schema as { dateModified?: string } | undefined)?.dateModified;
  const primary = content.ctas.find((cta) => cta.primary) ?? content.ctas[0];
  const secondary = content.ctas.find((cta) => cta !== primary && !cta.primary);
  const sections = content.sections ?? [];
  const closing = sections.find((section) => section.id === "related-guides");
  const body = sections.filter((section) => section !== closing);

  const presentation: Record<string, (section: ImageSection) => ReactNode> = {
    "what-is": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    "how-to": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points ordered items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    "worked-example": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points ordered items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    sizes: (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    "transparent-png": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    placement: (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.steps ?? section.items)} />
        <p>
          Dropping the circle into a slide deck instead? The walkthrough at{" "}
          <a href="/circle-crop-in-powerpoint/">how to circle crop an image in PowerPoint</a>{" "}
          covers the same job inside PowerPoint. Working from an iPhone? The{" "}
          <a href="/circle-crop-on-iphone/">circle crop on iPhone</a> walkthrough runs
          the same job in Safari. Curious how the tool works and who runs
          it? Read <a href="/about/">About Circle Crop</a>.
        </p>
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
