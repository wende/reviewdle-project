import { z } from "zod";
import { createRouter, publicQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { scores } from "@db/schema";
import { desc, gte, and, eq } from "drizzle-orm";

export const leaderboardRouter = createRouter({
  top: publicQuery
    .input(
      z
        .object({
          limit: z.number().min(1).max(100).default(20),
          period: z.enum(["all", "week", "today"]).default("all"),
        })
        .optional()
    )
    .query(async ({ input }) => {
      const db = getDb();
      const limit = input?.limit || 20;
      void input?.period; // acknowledged, used in future

      let query = db
        .select({
          id: scores.id,
          userDisplayName: scores.userDisplayName,
          score: scores.score,
          movieTitle: scores.movieTitle,
          reviewsRevealed: scores.reviewsRevealed,
          won: scores.won,
          createdAt: scores.createdAt,
        })
        .from(scores)
        .where(eq(scores.won, true))
        .orderBy(desc(scores.score))
        .limit(limit);

      const results = await query;

      return results.map((r, i) => ({
        rank: i + 1,
        displayName: r.userDisplayName,
        score: r.score,
        movieTitle: r.movieTitle,
        reviewsRevealed: r.reviewsRevealed,
        date: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString(),
      }));
    }),

  weekly: publicQuery
    .input(
      z
        .object({
          limit: z.number().min(1).max(100).default(20),
        })
        .optional()
    )
    .query(async ({ input }) => {
      const db = getDb();
      const limit = input?.limit || 20;
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);

      const results = await db
        .select()
        .from(scores)
        .where(and(gte(scores.createdAt, weekAgo), eq(scores.won, true)))
        .orderBy(desc(scores.score))
        .limit(limit);

      return results.map((r, i) => ({
        rank: i + 1,
        displayName: r.userDisplayName,
        score: r.score,
        movieTitle: r.movieTitle,
        reviewsRevealed: r.reviewsRevealed,
        date: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString(),
      }));
    }),

  personal: publicQuery
    .input(
      z.object({
        username: z.string(),
        limit: z.number().min(1).max(50).default(20),
      })
    )
    .query(async ({ input }) => {
      const db = getDb();

      const results = await db
        .select()
        .from(scores)
        .orderBy(desc(scores.createdAt))
        .limit(input.limit);

      return results
        .filter((r) => r.letterboxdUsername === input.username)
        .map((r, i) => ({
          rank: i + 1,
          movieTitle: r.movieTitle,
          score: r.score,
          won: r.won,
          reviewsRevealed: r.reviewsRevealed,
          date: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString(),
        }));
    }),

  stats: publicQuery.query(async () => {
    const db = getDb();

    const allScores = await db
      .select()
      .from(scores)
      .limit(1000);

    const totalGames = allScores.length;
    const totalWins = allScores.filter((s) => s.won).length;
    const totalLosses = totalGames - totalWins;
    const avgScore =
      totalGames > 0
        ? Math.round(allScores.reduce((sum, s) => sum + s.score, 0) / totalGames)
        : 0;
    const bestScore =
      allScores.length > 0
        ? Math.max(...allScores.map((s) => s.score))
        : 0;

    return {
      totalGames,
      totalWins,
      totalLosses,
      avgScore,
      bestScore,
      winRate: totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0,
    };
  }),
});
