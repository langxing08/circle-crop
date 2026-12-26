import { Closing, Faq, HeroTool, Points, Section } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { ReactNode } from "react";
import { uiStringsFor } from "@/lib/ui-strings";
import { CircleCropTool } from "./CircleCropTool";
import { renderInline, toPoints } from "./render-inline";

/**
 * /circle-crop-png/ — the transparent-PNG variant of the tool. The same
 * matte tool card leads (PNG is already the tool's default export), then
 * the page answers the export questions in order: why PNG keeps the round
 * corners, the four steps, the format comparison as a real table, the
 * preset sizes as tiles with code-drawn circular swatches, the border
 * option, the questions visitors ask, and one closing action back at the
 * tool. Sections render in the approved copy's order; only each known
 * section's presentation is fixed here.
 */
type PngSection = NonNullable<NativeRouteProps["content"]["sections"]>[number];

/**
 * Code-drawn circular size swatches for the preset tiles: a circle over the
 * transparency checkerboard, sized to the use — a filled avatar disc, a tiny
 * favicon dot, an exact-pixel circle with its measuring ticks.
 */
function PresetSwatch({ r, ticks = false }: { r: number; ticks?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" width={48} height={48} aria-hidden="true" className="cc-swatch checkerboard">
      <circle cx="24" cy="24" r={r} />
      {ticks ? (
        <>
          <line x1="24" y1="3" x2="24" y2="9" />
          <line x1="24" y1="39" x2="24" y2="45" />
          <line x1="3" y1="24" x2="9" y2="24" />
          <line x1="39" y1="24" x2="45" y2="24" />
        </>
      ) : null}
    </svg>
  );
}

const PRESET_SWATCHES: { r: number; ticks?: boolean }[] = [
  { r: 19 },
  { r: 8 },
  { r: 13, ticks: true },
];

export function CircleCropPngPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const primary = content.ctas.find((cta) => cta.primary) ?? content.ctas[0];
  const secondary = content.ctas.find((cta) => cta !== primary && !cta.primary);
  const sections = content.sections ?? [];
  const closing = sections.find((section) => section.id === "closing");
  const body = sections.filter((section) => section !== closing);

  const presentation: Record<string, (section: PngSection) => ReactNode> = {
    "why-png": (section) => (
      <Section key={section.id} id={section.id} title={section.title}>
        <p>{renderInline(section.body)}</p>
      </Section>
    ),
    "how-to-export": (section) => (
      <Section key={section.id} id={section.id} title={section.title}>
        <p>{renderInline(section.body)}</p>
        <Points ordered items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    "format-comparison": (section) => (
      <Section key={section.id} id={section.id} title={section.title}>
        <p>{renderInline(section.body)}</p>
        {section.table ? (
          <div className="ss-scroll">
            <table className="data-table">
              {section.table.caption ? <caption>{section.table.caption}</caption> : null}
              <thead>
                <tr>
                  {section.table.columns.map((column) => (
                    <th key={column} scope="col">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {section.table.rows.map((row) => (
                  <tr key={row.cells[0]}>
                    {row.cells.map((cell, index) =>
                      index === 0 ? (
                        <th key={index} scope="row">
                          {cell}
                        </th>
                      ) : (
                        <td key={index}>{cell}</td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Section>
    ),
    "size-presets": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <div className="cc-presets">
          {(section.items ?? []).map((item, index) => {
            const swatch = PRESET_SWATCHES[index % PRESET_SWATCHES.length]!;
            return (
              <div className="cc-preset" key={item.title}>
                <PresetSwatch r={swatch.r} ticks={swatch.ticks} />
                <div>
                  <h3>{item.title}</h3>
                  <p>{renderInline(item.body)}</p>
                </div>
              </div>
            );
          })}
        </div>
      </Section>
    ),
    "circle-border": (section) => (
      <Section key={section.id} id={section.id} title={section.title}>
        <p>{renderInline(section.body)}</p>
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
