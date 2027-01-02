import { Cards, Closing, Faq, HeroTool, Points, Section } from "@/components/Layout";
import type { NativeRouteProps } from "@/components/native/registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { ReactNode } from "react";
import { formatMessage, uiStringsFor } from "@/lib/ui-strings";
import { CircleCropTool } from "./CircleCropTool";
import { renderInline, toPoints } from "./render-inline";

/**
 * /circle-crop-image-to-transparent-png/ — the end-to-end walkthrough of the
 * job the tool exists for: circle crop image to transparent PNG. The same
 * circle-crop bench leads (the editor on the first screen runs every step the
 * guide describes), then the page walks upload → circle crop → keep the
 * corners clear → export PNG: the ordered steps with the sample pipeline
 * shown, why the corners come out transparent (the tool's own circle output
 * over two backgrounds), erasing vs. circle cropping, why PNG and not JPG
 * (the same export written both ways), the export sizes as a true table, a
 * worked sample run, the questions visitors ask, and one closing band with
 * the related family guides and the actions back to the tool. Inline links
 * point at /circle-crop-image/, /circle-crop-avatar/, /circle-crop-png/,
 * /circle-crop-in-canva/ and /circle-crop-on-iphone/.
 *
 * Like the rest of the family the page is content-driven: once the approved
 * copy for this route arrives, every word comes from its content sections
 * (keyed by the ids in the presentation map) and only each known section's
 * presentation is fixed here. Until that copy lands, the page renders the
 * authored copy held in this file, so the route is complete on day one.
 */
type TransparentPngSection = NonNullable<NativeRouteProps["content"]["sections"]>[number];

const DEFAULT_H1 = "Circle Crop Image to Transparent PNG";

const DEFAULT_HERO =
  "Circle crop image to transparent PNG in one pass: drop in a photo, frame the circle, and download a file whose corners are truly clear. Everything runs in your browser — no account, no watermark, and nothing is uploaded.";

const DEFAULT_FAQ: Array<{ question: string; answer: string }> = [
  {
    question: "Are the corners of the PNG really transparent?",
    answer:
      "Yes. The export writes a PNG with an alpha channel, and only the pixels inside your circle receive colour. Place the file over any background and the corners let it show through.",
  },
  {
    question: "Do I have to erase the background first?",
    answer:
      "No. For a circular result the crop is the erase: everything outside the ring is left empty when the PNG is written, so there is no separate eraser step to get wrong.",
  },
  {
    question: "Why did my circle come back with white corners?",
    answer:
      "That happens after the download, in another tool: JPG cannot hold transparency, so re-saving the PNG as a JPG bakes the corners to solid white. Export it again here and keep the file as PNG.",
  },
  {
    question: "How large can I export the PNG?",
    answer:
      "Pick a preset — 128, 256, 512 or 1024 px — or choose Custom and enter any size from 16 to 4096 px. The circle is re-rendered at exactly that size, corners still clear.",
  },
  {
    question: "Is my image uploaded to a server?",
    answer:
      "No. Decoding, cropping and the PNG export all run in your browser, so nothing is sent anywhere — which is also why the tool keeps working on a slow connection once the page has loaded.",
  },
];

export function CircleCropTransparentPngPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const dateModified = (content.schema as { dateModified?: string } | undefined)?.dateModified;
  const primary = content.ctas.find((cta) => cta.primary) ?? content.ctas[0];
  const secondary = content.ctas.find((cta) => cta !== primary && !cta.primary);
  const sections = content.sections ?? [];
  const closing = sections.find((section) => section.id === "closing" || section.id === "get-your-png");
  const related = sections.find((section) => section.id === "related-guides");
  const body = sections.filter((section) => section !== closing && section !== related);
  const hasContent = sections.length > 0;
  const h1 = content.h1 ?? (hasContent ? content.title : DEFAULT_H1);
  const heroLead = content.heroText ?? (hasContent ? "" : DEFAULT_HERO);
  const faqList: Array<{ question: string; answer: string }> = hasContent
    ? (content.faq ?? []).map((entry) => ({ question: entry.question, answer: entry.answer }))
    : DEFAULT_FAQ;

  /**
   * The tool's own circle output (the sample run, generated end-to-end like a
   * visitor's run) over two backgrounds at once: the transparency
   * checkerboard on the left, a solid page colour on the right. Where the
   * PNG has no pixels — the corners — both show through.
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

  const presentation: Record<string, (section: TransparentPngSection) => ReactNode> = {
    steps: (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)} aside={pipelineFigure}>
        <Points ordered items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
    "why-transparent-corners": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)} aside={alphaFigure}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "erase-vs-circle": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "jpg-vs-png": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)} aside={jpgFigure}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "export-sizes": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        {sizeTable}
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "circle-border": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points items={toPoints(section.items)} />
      </Section>
    ),
    "worked-example": (section) => (
      <Section key={section.id} id={section.id} title={section.title} lead={renderInline(section.body)}>
        <Points ordered items={toPoints(section.steps ?? section.items)} />
      </Section>
    ),
  };

  const fallbackSection = (section: TransparentPngSection) => (
    <Section key={section.id} id={section.id} title={section.title}>
      {section.body ? <p>{renderInline(section.body)}</p> : null}
    </Section>
  );

  const actions = (
    <>
      {primary ? (
        <a className="ss-primary" href={primary.href}>
          {primary.label}
        </a>
      ) : (
        <a className="ss-primary" href="#tool">
          Circle crop image to transparent PNG now
        </a>
      )}
      {secondary ? (
        <a className="quiet-link" href={secondary.href}>
          {secondary.label}
        </a>
      ) : (
        <a className="quiet-link" href="/circle-crop-png/">
          PNG sizes and export questions
        </a>
      )}
    </>
  );

  /** The authored copy rendered until the route's own content copy lands. */
  const builtinBody = (
    <>
      <Section
        id="steps"
        title="How to circle crop an image to a transparent PNG"
        lead="Four moves on the editor above — add the picture, frame the circle, leave the corners empty, download. The transparent part is the pixels you never draw."
        aside={pipelineFigure}
      >
        <Points
          ordered
          items={toPoints([
            {
              title: "Add your image",
              body: "Drop a JPG, PNG, WebP or GIF onto the panel above, paste from the clipboard, or click to choose a file up to 16 MB. The picture never leaves your device.",
            },
            {
              title: "Frame the circle",
              body: "Drag the dashed ring over the part you want to keep, nudge it with the arrow keys, or type exact Offset X / Y values — the slider sets how much of the photo the circle covers.",
            },
            {
              title: "Keep the corners clear, by doing nothing",
              body: "There is no eraser pass: the export never draws outside the ring, and PNG stores those empty corner pixels as true transparency rather than a fill colour.",
            },
            {
              title: "Download the PNG",
              body: "Choose a preset (128, 256, 512 or 1024 px) or a custom size from 16 to 4096 px and press Download — the file saves as yourname-circle.png with clear corners.",
            },
          ])}
        />
      </Section>

      <Section
        id="why-transparent-corners"
        title="Why the corners come out transparent"
        lead="Transparency is not painted on at the end — it is whatever the crop never drew."
        aside={alphaFigure}
      >
        <Points
          items={toPoints([
            {
              title: "The export starts blank",
              body: "The export starts from a blank canvas: every pixel of the output begins fully transparent.",
            },
            {
              title: "Only inside the ring",
              body: "The circle is clipped into that canvas, so only the pixels inside the ring ever receive colour.",
            },
            {
              title: "PNG keeps the alpha channel",
              body: "The result is written as PNG, a format that keeps an alpha channel, so the untouched corners stay empty in the file itself.",
            },
            {
              title: "Any background shows through",
              body: "Drop the finished file onto any background — a web page, a slide, a video — and the background shows through the corners.",
            },
          ])}
        />
      </Section>

      <Section
        id="erase-vs-circle"
        title="Erasing the background vs. circle cropping it"
        lead="If the shape you need is a circle, the crop is the erase — one decisive step instead of tracing an outline pixel by pixel."
      >
        <Points
          items={toPoints([
            {
              title: "One pass, not pixel by pixel",
              body: "A background eraser removes pixels one at a time; a circle crop discards everything outside one shape in a single pass.",
            },
            {
              title: "When the circle is the shape",
              body: "For avatars, badges, logos and stickers the circle is the shape, so cropping straight to a transparent PNG is the shorter road.",
            },
            {
              title: "No fill colour in the corners",
              body: "The corners are not filled with white or any page colour — the downloaded PNG simply has no pixels there.",
            },
            {
              title: "Want a coloured rim instead of bare corners?",
              body: "Turn the border ring on and pick its colour and thickness before you download.",
            },
          ])}
        />
      </Section>

      <Section
        id="jpg-vs-png"
        title="Why PNG and not JPG"
        lead="The file format decides whether the clear corners survive the trip to your disk."
        aside={jpgFigure}
      >
        <Points
          items={toPoints([
            {
              title: "JPG cannot hold transparency",
              body: "JPG has no alpha channel: it cannot record the absence of a pixel, so the corners get baked to a solid fill, usually white.",
            },
            {
              title: "PNG keeps the corners clear",
              body: "PNG keeps every empty pixel empty, exactly as the circle crop left it.",
            },
            {
              title: "PNG is the default here",
              body: "The editor on this page writes PNG every time, so a transparent download is the default — there is no format switch to remember.",
            },
            {
              title: "After the download",
              body: "Keep the file as PNG through any later edits; re-saving it as a JPG is what turns clear corners white.",
            },
          ])}
        />
      </Section>

      <Section
        id="export-sizes"
        title="Pick the export size"
        lead="The circle you framed is re-rendered at the exact size you choose, and the corners stay transparent at every one of them."
      >
        {sizeTable}
        <p>
          Need an exact size? Choose <strong>Custom</strong> and type anything from 16 to 4096 px —
          the circle is redrawn at that pixel size, corners still clear.
        </p>
        <p>
          Using the result as a profile picture? The{" "}
          <a href="/circle-crop-avatar/">round profile picture guide</a> lists the sizes each
          platform expects, and the <a href="/circle-crop-image/">circle crop image guide</a> walks
          any photo through the same editor from upload to finished circle.
        </p>
      </Section>

      <Section
        id="worked-example"
        title="A worked example, start to finish"
        lead="The sample inside the tool runs this exact pipeline on a built-in photo, so you can watch the job before touching your own files."
      >
        <Points
          ordered
          items={toPoints([
            {
              title: "Try the sample",
              body: 'Press "Try the sample" at the foot of the editor — dusk-lake-sample.jpg loads onto the canvas, no file of your own needed.',
            },
            {
              title: "Check the readout",
              body: "The dashed circle sits centred on the photo, and the readout already answers the two settings that matter: 512 × 512 · PNG.",
            },
            {
              title: "Download",
              body: "Press Download. The browser saves dusk-lake-sample-circle.png — a circle with transparent corners, produced by the same export path your own image takes.",
            },
          ])}
        />
        <p>
          Doing the same job inside a design tool instead? The{" "}
          <a href="/circle-crop-in-canva/">circle crop in Canva guide</a> compares Canva's two
          methods with this one-step editor, and the{" "}
          <a href="/circle-crop-on-iphone/">circle crop on iPhone guide</a> runs it in Safari with
          no app to install.
        </p>
      </Section>
    </>
  );

  /** Closing band for the authored copy: related guides plus the actions. */
  const builtinClosing = (
    <Section
      id="related-guides"
      title="More circle crop guides"
      lead="Every guide on this site drives the same editor from a different angle — pick the card that matches where your PNG is going."
      band
      className="ss-closing"
    >
      <Cards>
        <div className="crop-card">
          <h3>Circle Crop Image</h3>
          <p>
            Any photo, from upload to a finished circle —{" "}
            <a href="/circle-crop-image/">read the circle crop image guide</a>.
          </p>
        </div>
        <div className="crop-card">
          <h3>Circle Crop Avatar</h3>
          <p>
            A round profile picture, with framing tips and each platform's sizes —{" "}
            <a href="/circle-crop-avatar/">the avatar guide</a>.
          </p>
        </div>
        <div className="crop-card">
          <h3>Circle Crop PNG</h3>
          <p>
            Formats, the size table, and when JPG, when PNG —{" "}
            <a href="/circle-crop-png/">the PNG export guide</a>.
          </p>
        </div>
        <div className="crop-card">
          <h3>Circle Crop in Canva</h3>
          <p>
            The same circle job inside Canva, both of its methods compared —{" "}
            <a href="/circle-crop-in-canva/">the Canva guide</a>.
          </p>
        </div>
        <div className="crop-card">
          <h3>Circle Crop on iPhone</h3>
          <p>
            This editor in Safari, no app to install —{" "}
            <a href="/circle-crop-on-iphone/">the iPhone guide</a>.
          </p>
        </div>
      </Cards>
      <p>
        The editor at the top of this page is the whole job — circle crop image to transparent PNG
        in one download — and each card above covers a place those files end up.
      </p>
      <div className="ss-closing-action">
        <a className="ss-primary" href="#tool">
          Circle crop image to transparent PNG now
        </a>
        <a className="quiet-link" href="/circle-crop-png/">
          PNG sizes and export questions
        </a>
      </div>
    </Section>
  );

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <HeroTool id="tool" title={h1} lead={renderInline(heroLead)}>
          <CircleCropTool
            strings={t}
            sampleSrc="/images/sample-source.jpg"
            sampleName="dusk-lake-sample.jpg"
          />
        </HeroTool>
        {hasContent
          ? body.map((section) => presentation[section.id]?.(section) ?? fallbackSection(section))
          : builtinBody}
        {faqList.length ? (
          <Section id="questions" title={t.faqHeading}>
            <Faq
              items={faqList.map((entry) => ({
                question: entry.question,
                answer: renderInline(entry.answer),
                key: entry.question,
              }))}
            />
          </Section>
        ) : null}
        {hasContent && closing ? (
          <Closing
            id={closing.id}
            title={closing.title}
            line={renderInline(closing.body)}
            action={actions}
          />
        ) : null}
        {hasContent && related ? (
          <Section
            id={related.id}
            title={related.title}
            lead={renderInline(related.body)}
            band
            className="ss-closing"
          >
            <Cards>
              {(related.items ?? []).map((item) => (
                <div className="crop-card" key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{renderInline(item.body)}</p>
                </div>
              ))}
            </Cards>
            <div className="ss-closing-action">{actions}</div>
          </Section>
        ) : null}
        {!hasContent ? builtinClosing : null}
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
