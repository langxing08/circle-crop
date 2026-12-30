// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // Chrome
  skipToContent: "Skip to content",
  menu: "Menu",

  // Circle crop tool
  toolLabel: "Circle crop",
  chooseImage: "Choose image",
  replaceImage: "Replace image",
  dropHint: "Drop an image here, paste one, or choose a file",
  fileTypeHint: "PNG, JPG, WebP or GIF, up to 16 MB",
  trySample: "Try this sample",
  sampleBadge: "Sample",
  sampleNote:
    "Runs a built-in sample photo through the tool right on this page, so you can see the cropped result before opening your own image.",
  sampleLoadedNote:
    "The sample is loaded — its cropped result is the circle preview above.",
  sampleCredit: "Sample image generated with Circle Crop and dedicated to the public domain (CC0): free to use for anything, no attribution required.",
  circleSize: "Circle size",
  zoomUnit: "%",
  canvasHint: "Drag the circle to move it, nudge with the arrow keys; double-click resets it. Size it with the Circle size slider.",
  previewAria: "Circle preview over your image. Drag to move the circle, or use the arrow keys; double-click resets it.",
  exportSize: "Export size",
  sizeCustom: "Custom…",
  customSizeLabel: "Custom size (px)",
  sizePlaceholder: "333",
  borderColor: "Border color (hex)",
  borderWidth: "Border thickness (px)",
  borderToggle: "Border",
  borderOff: "No border",
  borderOn: "Border on",
  offsetX: "Offset X",
  offsetY: "Offset Y",
  borderPlaceholder: "#0b5351",
  download: "Export transparent PNG",
  notReadyHint: "Choose an image to crop first",
  notReadyCta: "Choose an image to crop",
  addImage: "Add an image",
  decoding: "Reading your image…",
  resultReady: "{name} is framed. Download it below.",
  startOver: "Start over",
  errorBadType: "That file type can't be read. Try a PNG, JPG, WebP or GIF.",
  errorTooLarge: "That image is over 16 MB. Choose a smaller one.",
  exportFailed: "The download didn't come through. Try again.",
  sampleFailed: "The sample image didn't load. Check your connection and try again.",
  pixels: "px",
  sizeTablePreset: "Size",
  sizeTablePixels: "Pixels",
  sizeTableUse: "Good for",
  sizeUse128: "Favicons, small icons",
  sizeUse256: "Avatars, profile circles",
  sizeUse512: "Posts, stickers, logos",
  sizeUse1024: "Large posts and avatars",
  sizeUseCustom: "Any size 16–4096 px",
  statusBorder: "{width} px border",
  statusTail: "transparent PNG — ready to download",
  customRange: "Custom size must be between 16 and 4096 px.",
  borderColorBad: "Use a hex color like #0b5351, or clear the field.",

  // Home figure (the sample's real cropped output)
  figureCaption: "The sample image cropped to a circle: transparent corners, the edge stays smooth.",
  figureAlt: "Photograph cropped into a circle, shown over a transparency checkerboard",
  sampleBefore: "Original",
  sampleAfter: "Circle PNG",
  sampleSourceAlt: "Square photograph of a lake at dusk, the sample input the tool cuts the circle from",
  alphaAlt: "The sample photograph cropped into a circle, its transparent corners letting a checkerboard and a solid colour show through",
  alphaCaption: "The same circle over a checkerboard and a solid background: the corners are clear, so any page colour shows through.",

  // PNG page figures (the sample's real run, drawn beside the text)
  pipelineAlt: "Three stages of the same export: the square photograph, the dashed crop circle over it, and the finished circle PNG",
  pipelineCaption: "One run of the tool: open the photo, place the circle, export the transparent PNG.",
  rimAlt: "A close-up of the circle's edge: on a JPG the corner pixels fill with white; as PNG a checkerboard shows through",
  rimCaption: "At the edge, pixel by pixel: JPG bakes white into the corners, PNG keeps them clear.",
  jpgPngAlt: "The same circle output twice: saved as JPG the corners are white, saved as PNG a checkerboard shows through",
  jpgPngCaption: "The same crop saved twice: as JPG the corners turn white; as PNG they stay transparent.",
  faqHeading: "Frequently asked questions",
  lastUpdated: "Last updated {date}",

  // Contact form
  formTitle: "Write to the owner",
  formName: "Your name (optional)",
  formNamePlaceholder: "Alex",
  formEmail: "Your email",
  formEmailPlaceholder: "you@example.com",
  formMessage: "Your message",
  formMessagePlaceholder: "What happened, what you expected, what you got instead…",
  formSubmit: "Send message",
  formSending: "Sending…",
  formOk: "Message stored. I read every one and reply by email.",
  formInvalid: "Add a working email address and a message, then send again.",
  formRateLimited: "Several messages just went through from here. Wait a few minutes and try again.",
  formError: "That didn't go through. Try again in a moment.",
  formPrivacyNote: "Only your name, email and message are stored, so the owner can reply.",
  formAria: "Contact form",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
