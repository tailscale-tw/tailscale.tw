import { llmsRoute } from "@cloudflare/nimbus-docs/agent-endpoints";
import { insertDisclaimer } from "../lib/llms-disclaimer";

export const prerender = true;
export const GET = llmsRoute({ body: insertDisclaimer }).GET;
