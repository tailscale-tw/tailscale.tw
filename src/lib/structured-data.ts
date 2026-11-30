import type { Breadcrumb } from "@cloudflare/nimbus-docs/types";
import { withBase } from "@cloudflare/nimbus-docs/runtime";

interface BreadcrumbListItem {
  "@type": "ListItem";
  position: number;
  name: string;
  item?: string;
}

interface BreadcrumbListNode {
  "@type": "BreadcrumbList";
  itemListElement: BreadcrumbListItem[];
}

interface OrganizationNode {
  "@type": "Organization";
  "@id": string;
  name: string;
  url: string;
  sameAs?: string[];
}

interface TechArticleNode {
  "@type": "TechArticle";
  headline: string;
  description?: string;
  url: string;
  inLanguage: string;
  image?: string;
  datePublished?: string;
  dateModified?: string;
  author: OrganizationNode;
  publisher: OrganizationNode;
  mainEntityOfPage: {
    "@type": "WebPage";
    "@id": string;
  };
}

type SchemaNode = BreadcrumbListNode | OrganizationNode | TechArticleNode;

export interface PageJsonLdOptions {
  site: URL | undefined;
  baseUrl: string;
  siteTitle: string;
  siteGithub?: string | null;
  lang: string;
  canonical: string | null;
  isHomePage: boolean;
  isArticle: boolean;
  title: string;
  description?: string;
  imageUrl?: string | null;
  datePublished?: Date;
  dateModified?: Date;
  breadcrumbs?: Breadcrumb[];
}

/**
 * 將 Nimbus 的 `breadcrumbs` 轉為 Schema.org `BreadcrumbList` 節點。
 * Google 規範要求至少 2 層且除最後一層外每層皆須有 item URL；不符合則回傳 null。
 */
function buildBreadcrumbNode(
  breadcrumbs: Breadcrumb[] | undefined,
  site: URL,
  baseUrl: string
): BreadcrumbListNode | null {
  if (!breadcrumbs || breadcrumbs.length < 2) return null;
  if (breadcrumbs.slice(0, -1).some(crumb => !crumb.href)) return null;

  const itemListElement: BreadcrumbListItem[] = breadcrumbs.map((crumb, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: crumb.label,
    ...(crumb.href
      ? { item: new URL(withBase(crumb.href, baseUrl), site).href }
      : {}),
  }));

  return {
    "@type": "BreadcrumbList",
    itemListElement,
  };
}

/**
 * 建立站點補遺用的 JSON-LD（搭配 NimbusHead 輸出的 WebSite／WebPage）：
 * - 首頁：輸出 `Organization`（含 `sameAs`）
 * - 分類首頁與 `/about/`：輸出 `BreadcrumbList`
 * - 文章頁：以 `@graph` 同時輸出 `BreadcrumbList` 與 `TechArticle`
 * - 其他頁面（例如 404）：回傳 null
 */
export function buildPageJsonLd(
  options: PageJsonLdOptions
): Record<string, unknown> | null {
  const {
    site,
    baseUrl,
    siteTitle,
    siteGithub,
    lang,
    canonical,
    isHomePage,
    isArticle,
    title,
    description,
    imageUrl,
    datePublished,
    dateModified,
    breadcrumbs,
  } = options;

  if (!site || !canonical) return null;

  const homeUrl = new URL(withBase("/", baseUrl), site).href;
  const organizationRef: OrganizationNode = {
    "@type": "Organization",
    "@id": new URL("#organization", homeUrl).href,
    name: siteTitle,
    url: homeUrl,
  };

  const nodes: SchemaNode[] = [];

  if (isHomePage) {
    nodes.push({
      ...organizationRef,
      ...(siteGithub ? { sameAs: [siteGithub] } : {}),
    });
  }

  const breadcrumbNode = buildBreadcrumbNode(breadcrumbs, site, baseUrl);
  if (breadcrumbNode) {
    nodes.push(breadcrumbNode);
  }

  if (isArticle && !isHomePage) {
    nodes.push({
      "@type": "TechArticle",
      headline: title,
      ...(description ? { description } : {}),
      url: canonical,
      inLanguage: lang,
      ...(imageUrl ? { image: imageUrl } : {}),
      ...(datePublished ? { datePublished: datePublished.toISOString() } : {}),
      ...(dateModified ? { dateModified: dateModified.toISOString() } : {}),
      author: organizationRef,
      publisher: organizationRef,
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": canonical,
      },
    });
  }

  if (nodes.length === 0) return null;
  if (nodes.length === 1) {
    return {
      "@context": "https://schema.org",
      ...nodes[0],
    };
  }
  return {
    "@context": "https://schema.org",
    "@graph": nodes,
  };
}
