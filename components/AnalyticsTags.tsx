"use client";

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

/**
 * The owner's analytics tags (lib/site-config.json, analyticsTags), loaded
 * once per page on the production build only. Renders nothing: the effect
 * below appends each configured vendor's script to <head> and writes the
 * vendor's bootstrap as ordinary code (never script text). Preview builds
 * (NEXT_PUBLIC_BUILD_ENV !== "production") load no analytics at all, so QA
 * traffic never lands in the owner's reports.
 *
 * The vendor hosts are already allowed by the site's CSP: worker.mjs's
 * MEASUREMENT_SCRIPT_HOSTS / MEASUREMENT_CONNECT_HOSTS and the postbuild
 * csp.json manifest (scripts/csp-script-hosts.mjs) both carry them.
 */

type AnalyticsTags = {
  ga4?: string;
  gtm?: string;
  clarity?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string };
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
  }
}

let mounted = false;

function loadScript(src: string, attrs: Record<string, string> = {}) {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
  document.head.appendChild(script);
}

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production" || mounted) return;
    const tags = siteConfig.analyticsTags as AnalyticsTags | undefined;
    if (!tags) return;
    mounted = true;

    // Google Analytics 4
    const ga4 = typeof tags.ga4 === "string" ? tags.ga4.trim() : "";
    if (ga4) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () {
        window.dataLayer?.push(arguments);
      };
      window.gtag("js", new Date());
      window.gtag("config", ga4);
      loadScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
    }

    // Microsoft Clarity
    const clarityId = typeof tags.clarity === "string" ? tags.clarity.trim() : "";
    if (clarityId) {
      window.clarity =
        window.clarity ||
        function () {
          (window.clarity!.q = window.clarity!.q || []).push(arguments);
        };
      loadScript(`https://www.clarity.ms/tag/${encodeURIComponent(clarityId)}`);
    }

    // Google Tag Manager
    const gtm = typeof tags.gtm === "string" ? tags.gtm.trim() : "";
    if (gtm) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      loadScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`);
    }

    // Cloudflare Web Analytics
    const cfToken = typeof tags.cloudflare === "string" ? tags.cloudflare.trim() : "";
    if (cfToken) {
      loadScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: cfToken }),
      });
    }

    // Plausible (self-hosted src comes from the config, never written here)
    const plausibleSrc = tags.plausible?.src;
    if (typeof plausibleSrc === "string" && plausibleSrc.trim()) {
      try {
        if (new URL(plausibleSrc).protocol === "https:") {
          loadScript(plausibleSrc, {
            ...(tags.plausible?.domain ? { "data-domain": tags.plausible.domain } : {}),
          });
        }
      } catch {
        // An invalid URL is skipped, never loaded.
      }
    }
  }, []);

  return null;
}
