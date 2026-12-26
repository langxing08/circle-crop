import { Brand, Footer, Header } from "@/components/Layout";
import type { Route, SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";

/**
 * The site's shared chrome. Every page renders <SiteHeader /> as the first
 * thing inside <body> (the skip link is its first element) and
 * <SiteFooter /> as the last thing inside <main>'s sibling position. The
 * platform paints none of this: the look lives in the site's stylesheets,
 * the words in lib/ui-strings.ts, the links in lib/site-config.json.
 */

export function SiteHeader({ config, route }: { config: SiteConfig; route?: Route }) {
  const t = uiStringsFor(config.language);
  return (
    <>
      <a className="ss-skip" href="#main">{t.skipToContent}</a>
      <Header
        brand={<Brand name={config.brandName} logo={config.brandLogo} />}
        menuLabel={t.menu}
        links={config.nav.map((link) => (
          <a
            key={link.href}
            href={link.href}
            aria-current={route && route.path === link.href ? "page" : undefined}
          >
            {link.label}
          </a>
        ))}
      />
    </>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  return (
    <Footer smallprint={<span>{config.footerNote}</span>}>
      {(config.footerGroups ?? []).map((group) => (
        <div key={group.title} className="ss-footer-group">
          <p className="ss-footer-heading">{group.title}</p>
          <ul className="ss-footer-list">
            {group.links.map((link) => (
              <li key={link.href}>
                <a href={link.href}>{link.label}</a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Footer>
  );
}
