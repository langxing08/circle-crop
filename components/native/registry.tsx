import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import { HomePage } from "./HomePage";
import { AboutPage } from "./AboutPage";
import { CircleCropPngPage } from "./CircleCropPngPage";
import { CircleCropAvatarPage } from "./CircleCropAvatarPage";
import { CircleCropImagePage } from "./CircleCropImagePage";
import { CircleCropOnIphonePage } from "./CircleCropOnIphonePage";
import { CircleCropInCanvaPage } from "./CircleCropInCanvaPage";
import { CircleCropInPowerpointPage } from "./CircleCropInPowerpointPage";
import { CircleCropInPhotoshopPage } from "./CircleCropInPhotoshopPage";
import { CircleCropTransparentPngPage } from "./CircleCropTransparentPngPage";
import { ContactPage } from "./ContactPage";
import { CookiesPage } from "./LegalPages";
import { PrivacyPage } from "./LegalPages";
import { TermsPage } from "./LegalPages";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/circle-crop-png/": CircleCropPngPage,
  "/circle-crop-avatar/": CircleCropAvatarPage,
  "/circle-crop-image/": CircleCropImagePage,
  "/circle-crop-on-iphone/": CircleCropOnIphonePage,
  "/circle-crop-in-canva/": CircleCropInCanvaPage,
  "/circle-crop-in-powerpoint/": CircleCropInPowerpointPage,
  "/circle-crop-photoshop/": CircleCropInPhotoshopPage,
  "/circle-crop-image-to-transparent-png/": CircleCropTransparentPngPage,
  "/contact/": ContactPage,
  "/about/": AboutPage,
  "/cookies/": CookiesPage,
  "/privacy/": PrivacyPage,
  "/terms/": TermsPage,
};

