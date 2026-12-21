import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { runResponses } from "./responses.ts";

const app = new Hono();

app.get("/api/hello", async (c) => {
  const response = await runResponses();
  return c.json({ status: "ok", response });
});

app.onError((error, c) => {
  console.error(error);
  return c.json({ status: "error", message: "Something went wrong" }, 500);
});

const PORT = Number(process.env.PORT ?? 3001);
serve({ fetch: app.fetch, port: PORT }, () => {
  console.log(`Demo server running at http://localhost:${PORT}`);
});
