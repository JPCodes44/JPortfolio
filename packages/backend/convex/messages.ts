import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const list = query({
  args: {},
  handler: async (ctx) => ctx.db.query("messages").order("desc").take(20),
});

export const send = mutation({
  args: { name: v.string(), body: v.string() },
  handler: async (ctx, { name, body }) => {
    const trimmed = body.trim();
    if (!trimmed) throw new Error("Message is empty");
    await ctx.db.insert("messages", {
      name: name.trim() || "Anonymous",
      body: trimmed.slice(0, 500),
    });
  },
});
