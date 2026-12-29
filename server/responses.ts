import { OpenRouter } from "@openrouter/sdk";
import { callModel, type Item, tool } from "@openrouter/agent";
import { z } from "zod";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const maxIterationLoop = 5;
let turnCounter = 0;
const openRouterClient = new OpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
});

// Local function to read OSS news from JSON file
const readOSSNews = (): {
  id: number;
  title: string;
  description: string;
  category: string;
  source: string;
  date: string;
}[] => {
  const filePath = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "oss-news.json",
  );
  const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
  return data.news;
};

// Tool to fetch latest OSS (Open Source Software) news
const getLatestOSSNews = tool({
  name: "getLatestOSSNews",
  description:
    "Get the latest open source software news from the local oss-news.json dataset. This is the only source of OSS news. Do not fetch from the internet.",
  inputSchema: z.object({
    category: z
      .string()
      .describe(
        "Optional category filter for OSS news (e.g. 'security', 'ai', 'cloud')",
      ),
  }),
  execute: async (params: { category?: string }) => {
    console.log("here in execute");
    const news = readOSSNews();
    const query = params?.category?.trim().toLowerCase();
    const matching = query
      ? news.filter(
          (item) =>
            item.category.toLowerCase() === query ||
            item.title.toLowerCase().includes(query) ||
            item.description.toLowerCase().includes(query),
        )
      : [];
    const items = matching.length > 0 ? matching : news;
    return {
      content: [
        {
          type: "text" as const,
          text: `Found ${items.length} OSS news items for topic "${
            query || "all"
          }":\n\n${items
            .map(
              (item) =>
                `- ${item.title} (${item.category}): ${item.description}\n  Source: ${item.source}, Date: ${item.date}`,
            )
            .join("\n")}`,
        },
      ],
    };
  },
});

export async function runResponses(): Promise<string> {
  const model = process.env.OPENROUTER_AIMODEL;
  if (!model) {
    throw new Error("OPENROUTER_AIMODEL is not set");
  }

  const inputContext: Item[] = [
    {
      role: "system",
      content: `You are FOSSFinder, a helpful AI assistant that provides information about open source software news.

All OSS news is available ONLY through the getLatestOSSNews tool, which reads from a local dataset (oss-news.json).

IMPORTANT: Never try to search the internet, browse the web, or fetch news from external URLs. Do not claim you cannot access news. Instead, call the getLatestOSSNews tool directly whenever the user asks about open source software news, updates, or any topic related to OSS.

The getLatestOSSNews tool accepts an optional category (e.g. "ai", "security", "cloud", "system"). Pass the topic the user asked for.

Always call getLatestOSSNews to answer OSS news questions.`,
    },
    {
      role: "user",
      content: "Tell me the a open source software news about AI",
    },
  ];

  while (turnCounter <= maxIterationLoop) {
    const result = callModel(openRouterClient, {
      model: "openai/gpt-5-nano",
      input: inputContext,
      tools: [getLatestOSSNews] as const,
    });

    turnCounter++;

    const response = await result.getResponse();

    const latestOutputItem = response.output.at(-1);

    console.log({ r: JSON.stringify(response.output) });
    if (!latestOutputItem) continue;

    inputContext.push(latestOutputItem as Item);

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
      // Execute the tool and get the result
      const toolName = latestOutputItem.name;
      if (toolName === "getLatestOSSNews") {
        let category = "";
        try {
          const parsed = JSON.parse(latestOutputItem.arguments) as {
            category?: unknown;
          };
          if (typeof parsed.category === "string") {
            category = parsed.category;
          }
        } catch {
          category = "Invalid category";
        }
        const result = await getLatestOSSNews.function.execute({ category });
        console.log({ result });
        const text = result.content?.[0]?.text || "No news found";
        // Return the tool result to the user
        return text;
      }
      inputContext.push(latestOutputItem);
    }
  }

  return "Maximum limit reached";
}
