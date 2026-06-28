import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createRouter, publicQuery } from "./middleware";
import { fetchWatchedList, getCachedWatchedList } from "./lib/letterboxd-scraper";

export const watchedListRouter = createRouter({
  fetch: publicQuery
    .input(
      z.object({
        username: z.string().min(1).max(50),
      })
    )
    .mutation(async ({ input }) => {
      try {
        const films = await fetchWatchedList(input.username);

        return {
          username: input.username,
          films: films.map((f) => ({
            title: f.title,
            year: f.year,
            normalizedTitle: f.normalizedTitle,
          })),
          count: films.length,
          cached: false,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to fetch watched list";
        throw new TRPCError({
          code: "BAD_REQUEST",
          message,
        });
      }
    }),

  getCached: publicQuery
    .input(
      z.object({
        username: z.string().min(1).max(50),
      })
    )
    .query(({ input }) => {
      const cached = getCachedWatchedList(input.username);
      return {
        username: input.username,
        films: cached || [],
        count: cached?.length || 0,
        cached: true,
      };
    }),
});
