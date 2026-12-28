import { ChatOpenAI } from "@langchain/openai";
import { gateway } from "../shared/lab.ts";
export const makeModel = (onCall: () => void) => new ChatOpenAI({ model: gateway.model, apiKey: gateway.apiKey, configuration: { baseURL: gateway.baseURL }, useResponsesApi: false, callbacks: [{ handleChatModelStart: onCall }] });
export const FC = { method: "functionCalling" } as const;
