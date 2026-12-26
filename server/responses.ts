import { OpenRouter } from "@openrouter/sdk";
import { callModel, tool } from "@openrouter/agent";
import { z } from "zod";

const openRouterClient = new OpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
});

// Tool to fetch latest OSS (Open Source Software) news
const getLatestOSSNews = tool({
  name: "getLatestOSSNews",
  description:
    "Fetch latest open source software news and updates from various sources only if someone asks for open source news",
  inputSchema: z.object({
    category: z
      .string()
      .describe(
        "Optional category filter for OSS news (e.g. 'security', 'ai', 'cloud')",
      ),
  }),
  execute: false,
});

export async function runResponses(): Promise<string> {
  const model = process.env.OPENROUTER_AIMODEL;
  if (!model) {
    throw new Error("OPENROUTER_AIMODEL is not set");
  }

  const result = callModel(openRouterClient, {
    model: "openai/gpt-5-nano",
    input: [
      {
        role: "system",
        content: `You are a helpful AI assistant named FOSSFinder that provides information about open source software news.
          Use the getLatestOSSNews tool incase someone asks for latest open source news
          `,
      },
      {
        role: "user",
        content: "Hello, tell me about latest india?",
      },
    ],
    tools: [getLatestOSSNews] as const,
  });

  const toolCalls = await result.getToolCalls();
  console.log("Tool calls:", JSON.stringify(toolCalls, null, 2));

  const response = await result.getResponse();
  console.log(response.usage); // { inputTokens, outputTokens, cachedTokens }

  return response.outputText ?? "";
}
