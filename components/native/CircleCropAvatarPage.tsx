import { Cards, Closing, Faq, HeroTool, Points, Section } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { ReactNode } from "react";
import { uiStringsFor } from "@/lib/ui-strings";
import { CircleCropTool } from "./CircleCropTool";
import { renderInline, toPoints } from "./render-inline";

/**
 * /circle-crop-avatar/ — the profile-picture guide. The same circle-crop
 * bench leads (the avatar job is the tool's core flow end to end), then the
 * approved copy renders in its own order: the five steps, a worked example,
 * framing, export sizes, the border ring, the export and privacy questions,
 * the same crop in heavier tools as equal-width cards, the questions
 * visitors ask, and one closing action back at the tool. Only each known
 * section's presentation is fixed here; every word is the approved copy.
 */
type AvatarSection = NonNullable<NativeRouteProps["content"]["sections"]>[number];

export function CircleCropAvatarPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const primary = content.ctas.find((cta) => cta.primary) ?? content.ctas[0];
  const secondary = content.ctas.find((cta) => cta !== primary && !cta.primary);
  const sections = content.sections ?? [];
  const closing = sections.find(
    (section) => section.id === "closing" || section.id === "get-your-avatar",
  );
  const body = sections.filter((section) => section !== closing);

  /** The heavier-tools section as equal-width cards in the kit's grid. */
  const toolCard = (section: AvatarSection) => (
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
  );

  const presentation: Record<string, (section: AvatarSection) => ReactNode> = {
    "how-to-crop": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points ordered items={toPoints(section.items)} />
      </Section>
    ),
    "worked-example": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points ordered items={toPoints(section.items)} />
      </Section>
    ),
    "framing-faces": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "avatar-sizes": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
        <p>
          Working from an ordinary photo rather than a profile picture? The{" "}
          <a href="/circle-crop-image/">circle crop image guide</a> walks any
          photo through the same editor, from upload to the finished circle.
        </p>
        <p>
          Working on a phone instead? The{" "}
          <a href="/circle-crop-on-iphone/">circle crop on iPhone guide</a> runs
          the same job in Safari, with no app to install.
        </p>
      </Section>
    ),
    border: (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    export: (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
        <p>
          For how the editor works end to end and why nothing is uploaded, read{" "}
          <a href="/about/">About Circle Crop</a>.
        </p>
      </Section>
    ),
    "other-tools": toolCard,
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
