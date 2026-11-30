import type { Breadcrumb } from "@cloudflare/nimbus-docs/types";
import { withBase } from "@cloudflare/nimbus-docs/runtime";

interface BreadcrumbListItem {
  "@type": "ListItem";
  position: number;
  name: string;
  item?: string;
}

interface BreadcrumbListNode {
  "@context": "https://schema.org";
  "@type": "BreadcrumbList";
  itemListElement: BreadcrumbListItem[];
}

/**
 * 將 Nimbus 的 `breadcrumbs` 轉為 Schema.org `BreadcrumbList` JSON-LD。
 * Google 規範要求至少 2 層才輸出；首頁與無麵包屑的頁面（例如 404）回傳 null。
 */
export function buildBreadcrumbJsonLd(
  breadcrumbs: Breadcrumb[] | undefined,
  site: URL | undefined,
  baseUrl: string
): BreadcrumbListNode | null {
  if (!site || !breadcrumbs || breadcrumbs.length < 2) return null;
  // Google 規範要求除最後一層外每層都必須有 item URL；若有缺少則不輸出，避免產生錯誤。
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
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement,
  };
}
