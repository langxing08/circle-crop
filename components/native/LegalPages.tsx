import { Faq, Section } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { formatMessage, uiStringsFor } from "@/lib/ui-strings";
import { renderInline } from "./render-inline";

/**
 * The compliance pages — privacy, terms, cookies — share one drawing: the
 * kit's page-head (h1 + lede) on the reading column, the policy's sections
 * in the approved order with their definition lists, and the page's ways
 * out at the end. Each route is its own thin component; the date line
 * renders only when the approved copy carries a date.
 */

function DocHead({ h1, lede, date }: { h1: string; lede: string; date?: string }) {
  const t = uiStringsFor("");
  return (
    <header className="page-head">
      <h1>{h1}</h1>
      {lede ? <p className="ss-lede">{renderInline(lede)}</p> : null}
      {date ? <p className="cc-doc-date">{formatMessage(t.lastUpdated, { date })}</p> : null}
    </header>
  );
}

function LegalDoc({ route, content, config, updated }: NativeRouteProps & { updated?: string }) {
  const primary = content.ctas.find((cta) => cta.primary);
  const secondary = content.ctas.find((cta) => !cta.primary);
  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main" className="cc-doc">
        <DocHead h1={content.h1 ?? content.title} lede={content.heroText ?? ""} date={updated} />
        <article className="ss-article ss-lines">
        {content.sections?.map((section) => (
          <Section key={section.id} id={section.id} title={section.title}>
            {section.body ? <p>{renderInline(section.body)}</p> : null}
            {section.items?.length ? (
              <ul className="cc-term-list">
                {section.items.map((item) => (
                  <li key={item.title}>
                    <strong>{item.title}</strong>
                    <span>{renderInline(item.body)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </Section>
        ))}
        {content.faq?.length ? (
          <Faq
            items={content.faq.map((entry) => ({
              question: entry.question,
              answer: renderInline(entry.answer),
              key: entry.question,
            }))}
          />
        ) : null}
        {primary || secondary ? (
          <footer className="cc-doc-foot">
            <p className="cc-doc-ctas">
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
            </p>
          </footer>
        ) : null}
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

/** /privacy/ — the privacy policy; the date comes from the approved schema's dateModified. */
export function PrivacyPage(props: NativeRouteProps) {
  const date = (props.content.schema as { dateModified?: string } | undefined)?.dateModified;
  return <LegalDoc {...props} updated={date} />;
}

/** /terms/ — the terms of use. */
export function TermsPage(props: NativeRouteProps) {
  return <LegalDoc {...props} />;
}

/** /cookies/ — the cookies policy. */
export function CookiesPage(props: NativeRouteProps) {
  return <LegalDoc {...props} />;
}
