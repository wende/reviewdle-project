import { z } from "zod";
import { createRouter, publicQuery, adminQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { messages } from "@db/schema";
import { desc } from "drizzle-orm";

export const contactRouter = createRouter({
  submit: publicQuery
    .input(
      z.object({
        name: z.string().min(1).max(100),
        email: z.string().email(),
        content: z.string().min(1).max(2000),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      await db.insert(messages).values({
        name: input.name,
        email: input.email,
        content: input.content,
      });
      return { success: true };
    }),

  list: adminQuery.query(async () => {
    const db = getDb();
    const allMessages = await db
      .select()
      .from(messages)
      .orderBy(desc(messages.createdAt))
      .limit(100);
    return allMessages;
  }),
});
