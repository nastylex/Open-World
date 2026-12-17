import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { createApi, newState } from "../runner.js";

async function transact(body, token) {
  const key = "world.json";
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await get(key, { access: "private", useCache: false });
    const state = current
      ? await new Response(current.stream).json()
      : newState();
    let changed = false;
    const api = createApi(state, () => {
      changed = true;
    });
    let result;
    try {
      result = await api(body, token);
    } catch (error) {
      result = { error: error.code ? "Request failed" : error.message };
    }
    if (!changed) return result;
    try {
      await put(key, JSON.stringify(state), {
        access: "private",
        addRandomSuffix: false,
        contentType: "application/json",
        allowOverwrite: !!current,
        ifMatch: current?.blob.etag,
      });
      return result;
    } catch (error) {
      if (
        body.action === "code" ||
        (current && !(error instanceof BlobPreconditionFailedError))
      )
        throw error;
      await new Promise((resolve) => setTimeout(resolve, 100 * (attempt + 1)));
    }
  }
  throw Error("Concurrent update");
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (
    req.method !== "POST" ||
    req.headers["content-type"] !== "application/json"
  )
    return res.status(405).json({ error: "Expected a JSON POST" });
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    const result = await transact(body, req.headers.authorization?.slice(7));
    return res.status(result.error ? 400 : 200).json(result);
  } catch (error) {
    console.error("Storage request failed", error.name);
    return res
      .status(503)
      .json({ error: "Storage unavailable. Try again shortly." });
  }
}
