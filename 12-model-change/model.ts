import { ChatOpenAI } from "@langchain/openai";
import { checkedFetch, gateway } from "../shared/lab.ts";
export const makeModel = (onCall: () => void) => new ChatOpenAI({ model: gateway.model, apiKey: gateway.apiKey, configuration: { baseURL: gateway.baseURL, fetch: checkedFetch }, useResponsesApi: false, callbacks: [{ handleChatModelStart: onCall }] });
export const FC = { method: "functionCalling" } as const;
