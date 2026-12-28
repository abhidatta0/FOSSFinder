import { OpenRouter } from "@openrouter/sdk";
import { callModel, type Item, tool } from "@openrouter/agent";
import { z } from "zod";

const maxIterationLoop = 5,
  turnCounter = 0;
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

  const inputContext: Item[] = [
    {
      role: "system",
      content: `You are a helpful AI assistant named FOSSFinder that provides information about open source software news.
          Use the getLatestOSSNews tool only if someone asks for latest open source news
          `,
    },
    {
      role: "user",
      content: "Hello, tell me about latest india?",
    },
  ];

  while (turnCounter <= maxIterationLoop) {
    const result = callModel(openRouterClient, {
      model: "openai/gpt-5-nano",
      input: inputContext,
      tools: [getLatestOSSNews] as const,
    });

    const response = await result.getResponse();

    const latestOutputItem = response.output.at(-1);

    console.log({ latestOutputItem });
    if (!latestOutputItem) continue;

    if (latestOutputItem.type === "message") {
      if (
        Array.isArray(latestOutputItem.content) &&
        latestOutputItem.content.length > 0
      ) {
        const firstContent = latestOutputItem.content[0];
        if (
          "text" in firstContent &&
          typeof (firstContent as { text?: unknown }).text === "string"
        ) {
          return (firstContent as { text: string }).text;
        }
      }
      return "";
    }

    if (latestOutputItem.type === "function_call") {
      console.log(
        "Tool request:",
        JSON.stringify(latestOutputItem.name, null, 2),
      );
    }
  }

  return "Maximum limit reached";
}
