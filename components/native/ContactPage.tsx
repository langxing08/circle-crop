import { Points, Section } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { ContactForm } from "./ContactForm";
import { renderInline, toPoints } from "./render-inline";

/**
 * /contact/ — the way to reach the owner is the page's centre of gravity:
 * the kit's page-head (h1 + one line), then the working form on the reading
 * column, then what to write about and what is out of scope, and the way
 * back to the tool at the end. The form posts to the site's own Worker,
 * which stores the message in D1 and answers in the status line.
 */
export function ContactPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const primary = content.ctas.find((cta) => cta.primary) ?? content.ctas[0];
  const sections = content.sections ?? [];

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main" className="cc-doc cc-doc-form">
        <header className="page-head">
          <h1>{content.h1 ?? content.title}</h1>
          <p className="ss-lede">{renderInline(content.heroText)}</p>
        </header>
        <article className="ss-article ss-lines">
          <div className="cc-form-row">
            <ContactForm strings={t} />
          </div>
        {sections.map((section) => (
          <Section key={section.id} id={section.id} title={section.title}>
            {section.body ? <p>{renderInline(section.body)}</p> : null}
            {section.items?.length ? <Points items={toPoints(section.items)} /> : null}
          </Section>
        ))}
        {primary ? (
          <footer className="cc-doc-foot">
            <p className="cc-doc-ctas">
              <a className="ss-primary" href={primary.href}>
                {primary.label}
              </a>
            </p>
          </footer>
        ) : null}
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
