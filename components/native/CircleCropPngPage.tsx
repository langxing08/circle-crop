import { Closing, Faq, HeroTool, Points, Section } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { ReactNode } from "react";
import { formatMessage, uiStringsFor } from "@/lib/ui-strings";
import { CircleCropTool } from "./CircleCropTool";
import { renderInline, toPoints } from "./render-inline";

/**
 * /circle-crop-png/ — the transparent-PNG variant of the tool. The same
 * circle-crop bench leads (PNG is already the tool's default export), then
 * the page answers the export questions in the approved drawing's order: the
 * export steps, why the corners are transparent (the tool's own circle
 * output over two backgrounds, the clear corners visible), the border ring,
 * the size presets as a true table, one closing action back at the tool,
 * and the questions visitors ask last. Sections render in the approved
 * copy's order; only each known section's presentation is fixed here.
 */
type PngSection = NonNullable<NativeRouteProps["content"]["sections"]>[number];

export function CircleCropPngPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const dateModified = (content.schema as { dateModified?: string } | undefined)?.dateModified;
  const primary = content.ctas.find((cta) => cta.primary) ?? content.ctas[0];
  const secondary = content.ctas.find((cta) => cta !== primary && !cta.primary);
  const sections = content.sections ?? [];
  const closing = sections.find(
    (section) => section.id === "closing" || section.id === "get-your-png",
  );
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
      <p className="crop-figure-credit" data-shipsite-example-credit>{t.sampleCredit}</p>
    </figure>
  );

  /**
   * One run of the tool in three stills, all of the sample: the square
   * photograph, the dashed crop circle placed over it, and the exported
   * circle PNG on the transparency checkerboard.
   */
  const pipelineFigure = (
    <figure className="crop-alpha" data-shipsite-sample>
      <div className="crop-pipeline">
        <span>
          <img src="/images/sample-source.jpg" alt="" width={512} height={384} loading="lazy" decoding="async" />
        </span>
        <span>
          <img src="/images/sample-source.jpg" alt="" width={512} height={384} loading="lazy" decoding="async" />
          <svg className="crop-alpha-ring" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
            <circle cx="50" cy="50" r="46.5" />
          </svg>
        </span>
        <span>
          <img className="crop-pipe-result" src="/images/sample-circle.png" alt="" width={512} height={512} loading="lazy" decoding="async" />
        </span>
      </div>
      <figcaption className="crop-figure-caption">{t.pipelineCaption}</figcaption>
      <p className="crop-figure-credit" data-shipsite-example-credit>{t.sampleCredit}</p>
    </figure>
  );

  /**
   * The circle's edge up close, pixel by pixel: written as a JPG the
   * corner pixels bake to solid white; written as PNG a checkerboard
   * shows through. Drawn in code so the difference is exact.
   */
  const rimFigure = (
    <figure className="crop-alpha">
      <svg className="crop-rim-svg" viewBox="0 0 180 90" role="img" aria-label={t.rimAlt} focusable="false">
        <defs>
          <pattern id="cc-rim-check" width="10" height="10" patternUnits="userSpaceOnUse">
            <rect width="10" height="10" fill="#ffffff" />
            <rect width="5" height="5" fill="#d9dee3" />
            <rect x="5" y="5" width="5" height="5" fill="#d9dee3" />
          </pattern>
        </defs>
        <rect x="10" y="10" width="75" height="70" rx="3" fill="#ffffff" stroke="#c9ced4" />
        <path d="M 55 10 A 45 45 0 0 0 10 55" fill="none" stroke="#0b5351" strokeWidth="2" />
        <rect x="95" y="10" width="75" height="70" rx="3" fill="url(#cc-rim-check)" stroke="#c9ced4" />
        <path d="M 140 10 A 45 45 0 0 0 95 55" fill="none" stroke="#0b5351" strokeWidth="2" />
      </svg>
      <figcaption className="crop-figure-caption">{t.rimCaption}</figcaption>
    </figure>
  );

  /**
   * The same exported circle written twice: as JPG (corners filled with
   * solid white, the transparency gone from the file) and as PNG (the
   * checkerboard showing through the clear corners).
   */
  const jpgFigure = (
    <figure className="crop-alpha" data-shipsite-sample>
      <div className="crop-alpha-stage crop-jpg-stage">
        <span className="crop-alpha-half crop-jpg-white" aria-hidden="true" />
        <span className="crop-alpha-half checkerboard" aria-hidden="true" />
        <img src="/images/sample-circle.png" alt="" width={512} height={512} loading="lazy" decoding="async" />
      </div>
      <figcaption className="crop-figure-caption">{t.jpgPngCaption}</figcaption>
      <p className="crop-figure-credit" data-shipsite-example-credit>{t.sampleCredit}</p>
    </figure>
  );

  /** The size presets as a true table with px columns; on a phone each row
   * restacks into a labelled block (CSS turns the table into cards). */
  const sizeRows: Array<[string, string, string]> = [
    ["128", "128 × 128 px", t.sizeUse128],
    ["256", "256 × 256 px", t.sizeUse256],
    ["512", "512 × 512 px", t.sizeUse512],
    ["1024", "1024 × 1024 px", t.sizeUse1024],
    [t.sizeCustom, "16 – 4096 px", t.sizeUseCustom],
  ];
  const sizeTable = (
    <div className="ss-scroll">
      <table className="cc-size-table">
        <thead>
          <tr>
            <th scope="col">{t.sizeTablePreset}</th>
            <th scope="col">{t.sizeTablePixels}</th>
            <th scope="col">{t.sizeTableUse}</th>
          </tr>
        </thead>
        <tbody>
          {sizeRows.map(([preset, pixels, use]) => (
            <tr key={preset}>
              <th scope="row" data-th={t.sizeTablePreset}>
                {preset}
              </th>
              <td data-th={t.sizeTablePixels}>{pixels}</td>
              <td data-th={t.sizeTableUse}>{use}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const presentation: Record<string, (section: PngSection) => ReactNode> = {
    "how-to-export": (section) => (
      <Section
        key={section.id}
        id={section.id}
        title={section.title}
        lead={renderInline(section.body)}
        aside={pipelineFigure}
      >
        <Points ordered items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    "why-transparent-corners": (section) => (
      <Section
        key={section.id}
        id={section.id}
        title={section.title}
        lead={renderInline(section.body)}
        aside={rimFigure}
      >
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "three-steps": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points ordered items={toPoints(section.steps)} />
      </Section>
    ),
    "when-jpg-when-png": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "jpg-vs-png": (section) => (
      <Section
        key={section.id}
        id={section.id}
        title={section.title}
        lead={renderInline(section.body)}
        aside={jpgFigure}
      >
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "export-sizes": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "why-png": (section) => (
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
    "circle-border": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    sizes: (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        {sizeTable}
        <Points items={toPoints(section.items)} />
        <p>
          Using these presets for a profile picture? The same editor walks the
          round-profile-picture job step by step in{" "}
          <a href="/circle-crop-avatar/">Circle Crop Avatar: How to Make a Round Profile Picture</a>.
        </p>
        <p>
          Starting from a plain photo instead? The whole job, from upload to a
          finished circle, is walked through in{" "}
          <a href="/circle-crop-image/">Circle Crop Image – Turn Any Photo Into a Perfect Circle Online</a>.
        </p>
        <p>
          Doing all of this on a phone? The{" "}
          <a href="/circle-crop-on-iphone/">circle crop on iPhone guide</a>{" "}
          covers the same editor in Safari, no app needed.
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
