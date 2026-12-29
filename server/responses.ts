import { OpenRouter } from "@openrouter/sdk";
import { callModel, type Item, tool } from "@openrouter/agent";
import { z } from "zod";
import fs from "fs";
import path from "path";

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
  const filePath = path.join(__dirname, "oss-news.json");
  const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
  return data.news;
};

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
  execute: async () => {
    const news = readOSSNews();
    return {
      content: [
        {
          type: "text" as const,
          text: `Found ${news.length} OSS news items:\n\n${news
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

    turnCounter++;

    const response = await result.getResponse();

    const latestOutputItem = response.output.at(-1);

    inputContext.push(latestOutputItem);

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
      // Execute the tool and get the result
      const toolName = latestOutputItem.name;
      if (toolName === "getLatestOSSNews") {
        const result = await getLatestOSSNews.execute();
        const text = result.content?.[0]?.text || "No news found";
        // Return the tool result to the user
        return text;
      }
      inputContext.push(latestOutputItem);
    }
  }

  return "Maximum limit reached";
}
