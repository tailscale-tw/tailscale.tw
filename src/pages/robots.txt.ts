import { withBase } from "@cloudflare/nimbus-docs/runtime";
import { config } from "virtual:nimbus/config";

export const prerender = true;

// 政策：本站的目的是讓 Tailscale 中文資料容易被找到與引用，所以對 AI 爬蟲
// 全部允許（訓練、搜尋、使用者觸發的抓取皆是）。爬蟲只會套用最符合自己的
// 那一組規則，不會再回頭看 `*`，因此每一組都要自己帶 Allow 與 Content-Signal。
// 不在這份清單的爬蟲，一律適用最後的 `*`（同樣是全部允許）。
const CONTENT_SIGNAL = "Content-Signal: ai-train=yes, search=yes, ai-input=yes";

const AI_CRAWLERS: { vendor: string; agents: string[] }[] = [
  { vendor: "OpenAI", agents: ["GPTBot", "OAI-SearchBot", "ChatGPT-User"] },
  {
    vendor: "Anthropic",
    agents: ["ClaudeBot", "Claude-SearchBot", "Claude-User"],
  },
  { vendor: "Perplexity", agents: ["PerplexityBot", "Perplexity-User"] },
  // Google-Extended、Applebot-Extended 只是控制權杖，不會真的來抓取；
  // 它們決定的是 Googlebot／Applebot 抓到的內容能否用於 AI 訓練與回答。
  { vendor: "Google", agents: ["Google-Extended"] },
  { vendor: "Apple", agents: ["Applebot-Extended"] },
  { vendor: "Common Crawl", agents: ["CCBot"] },
];

export function GET() {
  const body = [
    ...AI_CRAWLERS.flatMap(({ vendor, agents }) => [
      `# ${vendor}`,
      ...agents.map(agent => `User-agent: ${agent}`),
      CONTENT_SIGNAL,
      "Allow: /",
      "",
    ]),
    "# 其他所有爬蟲",
    "User-agent: *",
    CONTENT_SIGNAL,
    "Allow: /",
    "",
    `Sitemap: ${new URL(withBase("/sitemap-index.xml", import.meta.env.BASE_URL), config.site).href}`,
    "",
  ].join("\n");

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
