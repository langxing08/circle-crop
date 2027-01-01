import { Cards, Faq, Points, Section } from "@/components/Layout";
import type { ReactNode } from "react";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { renderInline, toPoints } from "./render-inline";

/**
 * /about/ — the site's methodology/trust page, in the same family as
 * /circle-crop-avatar/: the same header and footer, the kit's page-head
 * (h1 + one lede line — the approved heroText, rendered once here),
 * the approved sections in their approved order, the questions visitors
 * ask, and the page's ways out at the end. Every word is the approved
 * copy; only each known section's presentation is fixed here. Step-like
 * sections render as ordered/unordered Points; the item galleries render
 * as equal-width Cards.
 */
type AboutSection = NonNullable<NativeRouteProps["content"]["sections"]>[number];

export function AboutPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const sections = content.sections ?? [];

  const presentation: Record<string, (section: AboutSection) => ReactNode> = {
    "how-it-works": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points ordered items={toPoints(section.items)} />
      </Section>
    ),
    privacy: (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Cards>
          {(section.items ?? []).map((item) => (
            <div className="crop-card" key={item.title}>
              <h3>{item.title}</h3>
              <p>{renderInline(item.body)}</p>
            </div>
          ))}
        </Cards>
      </Section>
    ),
    "what-it-is-not": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Cards>
          {(section.items ?? []).map((item) => (
            <div className="crop-card" key={item.title}>
              <h3>{item.title}</h3>
              <p>{renderInline(item.body)}</p>
            </div>
          ))}
        </Cards>
      </Section>
    ),
    "entry-points": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Cards>
          {(section.items ?? []).map((item) => (
            <div className="crop-card" key={item.title}>
              <h3>{item.title}</h3>
              <p>{renderInline(item.body)}</p>
            </div>
          ))}
        </Cards>
      </Section>
    ),
    contact: (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Cards>
          {(section.items ?? []).map((item) => (
            <div className="crop-card" key={item.title}>
              <h3>{item.title}</h3>
              <p>{renderInline(item.body)}</p>
            </div>
          ))}
        </Cards>
      </Section>
    ),
    approach: (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
  };

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main" className="cc-doc">
        <header className="page-head">
          <h1>{content.h1 ?? content.title}</h1>
          <p className="ss-lede">{renderInline(content.heroText)}</p>
        </header>
        <article className="ss-article ss-lines">
          {sections.map((section) =>
            presentation[section.id]?.(section) ?? (
              <Section key={section.id} id={section.id} title={section.title}>
                {section.body ? <p>{renderInline(section.body)}</p> : null}
                {section.items?.length ? <Points items={toPoints(section.items)} /> : null}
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
          {content.ctas.length ? (
            <footer className="cc-doc-foot">
              <p className="cc-doc-ctas">
                {content.ctas.map((cta) => (
                  <a
                    key={cta.href}
                    className={cta.primary ? "ss-primary" : "quiet-link"}
                    href={cta.href}
                  >
                    {cta.label}
                  </a>
                ))}
              </p>
            </footer>
          ) : null}
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
