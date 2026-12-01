import { llmsSectionRoute } from "@cloudflare/nimbus-docs/agent-endpoints";
import { insertDisclaimer } from "../../lib/llms-disclaimer";

export const prerender = true;
export const { GET, getStaticPaths } = llmsSectionRoute({
  body: insertDisclaimer,
});
