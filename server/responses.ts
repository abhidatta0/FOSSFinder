import { OpenRouter } from "@openrouter/sdk";

const openRouter = new OpenRouter({ apiKey: process.env.OPENROUTER_API_KEY });

export async function runResponses(): Promise<string> {
  const model = process.env.OPENROUTER_AIMODEL;
  if (!model) {
    throw new Error("OPENROUTER_AIMODEL is not set");
  }

  const result = await openRouter.chat.send({
    chatRequest: {
      messages: [
        {
          role: "user",
          content: "Hello, how are you?",
        },
      ],
      model,
      provider: {
        zdr: true,
      },
      stream: true,
    },
  });

  let response = "";
  for await (const chunk of result) {
    response += chunk.choices[0]?.delta.content ?? "";
  }

  return response;
}
