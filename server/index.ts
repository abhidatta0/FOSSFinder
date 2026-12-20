import { Hono } from "hono";
import { serve } from "@hono/node-server";

const app = new Hono();

app.get("/api/hello", (c) => {
  console.log("hello");
  return c.json({ status: "ok" });
});

app.onError((error, c) => {
  console.error(error);
  return c.json({ status: "error", message: "Something went wrong" }, 500);
});

const PORT = 3001;
serve({ fetch: app.fetch, port: PORT }, () => {
  console.log(`Demo server running at http://localhost:${PORT}`);
});
