import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createRouter, publicQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { gameStates, scores } from "@db/schema";
import { eq } from "drizzle-orm";
import {
  submitGuess,
  skipReview,
  getGameState,
  storeGame,
  getGame,
  removeGame,
} from "./lib/game-engine";
import {
  loadCSV,
  selectTopReviews,
  csvIsLoaded,
  getEligibleFilms,
  normalizeTitle,
  type FilmData,
} from "./lib/csv-loader";
import { fetchWatchedList, getCachedWatchedList } from "./lib/letterboxd-scraper";
import type { GameData } from "./lib/game-engine";

// Ensure CSV is loaded
loadCSV();

export const gameRouter = createRouter({
  start: publicQuery
    .input(
      z.object({
        letterboxdUsername: z.string().min(1).max(50),
        fallbackMode: z.boolean().default(false),
        userId: z.number().optional(),
        userType: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        // 1. Ensure CSV is loaded
        if (!csvIsLoaded()) {
          loadCSV();
        }

        const eligibleFilms = getEligibleFilms();
        if (eligibleFilms.length === 0) {
          throw new Error("No films available. The review dataset may not have loaded correctly.");
        }

        // 2. Determine the film pool
        let pool: FilmData[];

        if (!input.fallbackMode) {
          // Watchlist mode: scrape Letterboxd and intersect
          let watchedFilms = getCachedWatchedList(input.letterboxdUsername) ?? [];
          if (watchedFilms.length === 0) {
            watchedFilms = await fetchWatchedList(input.letterboxdUsername);
          }
          const watchedMap = new Map(watchedFilms.map((w) => [w.normalizedTitle, w]));
          pool = eligibleFilms.filter((f) => watchedMap.has(f.normalizedTitle));
          if (pool.length < 5) {
            throw new Error(
              `Only ${pool.length} of your ${watchedFilms.length} watched films are in our dataset. Try "Any Film" mode instead.`
            );
          }
        } else {
          // Any Film mode: use entire dataset
          pool = eligibleFilms;
        }

        // 3. Pick a random film and select 5 reviews
        const targetFilm = pool[Math.floor(Math.random() * pool.length)];
        const reviews = selectTopReviews(targetFilm, 5);
        if (reviews.length < 5) {
          throw new Error("Selected film does not have enough reviews.");
        }

        // 4. Persist to database
        const db = getDb();
        const insertResult = await db.insert(gameStates).values({
          userId: input.userId || null,
          userType: input.userType || "anonymous",
          letterboxdUsername: input.letterboxdUsername,
          targetMovieTitle: targetFilm.title,
          targetMovieYear: targetFilm.year ?? null,
          targetMovieNormalizedTitle: normalizeTitle(targetFilm.title),
          reviews: [{ text: reviews[0].reviewText, rating: reviews[0].rating }],
          guessHistory: [],
          status: "playing",
        });

        const rawInsertId = insertResult[0].insertId;
        if (!rawInsertId) {
          throw new Error("Failed to create game record — database did not return an ID.");
        }
        const gameId = typeof rawInsertId === "bigint" ? Number(rawInsertId) : Number(rawInsertId);

        // 5. Store FULL game data in memory (keyed by DB id — ALL 5 reviews)
        const gameData: GameData = {
          targetFilm: {
            title: targetFilm.title,
            year: targetFilm.year,
            normalizedTitle: normalizeTitle(targetFilm.title),
            reviews: reviews.map((r) => ({
              movieTitle: targetFilm.title,
              movieYear: targetFilm.year,
              reviewer: "anonymous",
              rating: r.rating,
              reviewText: r.reviewText,
            })),
          },
          reviews: reviews.map((r) => ({
            movieTitle: targetFilm.title,
            movieYear: targetFilm.year,
            reviewer: "anonymous",
            rating: r.rating,
            reviewText: r.reviewText,
          })),
          currentReviewIndex: 0,
          guessesUsed: 0,
          guessHistory: [],
          status: "playing",
        };

        storeGame(String(gameId), gameData);

        return {
          gameId,
          targetMovie: {
            title: targetFilm.title,
            year: targetFilm.year,
          },
          firstReview: {
            text: reviews[0].reviewText,
            rating: reviews[0].rating,
          },
          guessCounter: 0,
          maxGuesses: 5,
          status: "playing" as const,
          eligibleCount: pool.length,
          fallbackMode: input.fallbackMode,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to start game";
        throw new TRPCError({
          code: "BAD_REQUEST",
          message,
        });
      }
    }),

  guess: publicQuery
    .input(
      z.object({
        gameId: z.number(),
        guess: z.string().min(1).max(200),
      })
    )
    .mutation(async ({ input }) => {
      const gameKey = String(input.gameId);
      const result = submitGuess(gameKey, input.guess);

      // Update DB
      const db = getDb();
      const existing = await db
        .select()
        .from(gameStates)
        .where(eq(gameStates.id, input.gameId))
        .limit(1);

      if (existing.length > 0) {
        const game = existing[0];
        const history = (game.guessHistory as Array<{ guess: string; correct: boolean }>) || [];
        history.push({ guess: input.guess, correct: result.correct });

        const updates: Record<string, unknown> = {
          guessesUsed: result.gameState.guessesUsed,
          guessHistory: history,
          status: result.gameState.status,
        };

        if (result.gameState.nextReview) {
          const currentReviews = (game.reviews as Array<{ text: string; rating: number }>) || [];
          currentReviews.push(result.gameState.nextReview);
          updates.reviews = currentReviews;
          updates.currentReviewIndex = result.gameState.currentReviewIndex;
        }

        if (result.gameState.score !== undefined) {
          updates.score = result.gameState.score;
        }

        await db.update(gameStates).set(updates).where(eq(gameStates.id, input.gameId));

        // If game ended, save to scores
        if (result.gameState.status === "won" || result.gameState.status === "lost") {
          await db.insert(scores).values({
            userId: game.userId,
            userType: game.userType,
            userDisplayName: game.letterboxdUsername,
            letterboxdUsername: game.letterboxdUsername,
            movieTitle: game.targetMovieTitle,
            movieYear: game.targetMovieYear,
            reviewsRevealed: result.gameState.currentReviewIndex + 1,
            score: result.gameState.score || 0,
            won: result.gameState.status === "won",
            guessHistory: history,
          });

          removeGame(gameKey);
        }
      }

      return result;
    }),

  skip: publicQuery
    .input(
      z.object({
        gameId: z.number(),
      })
    )
    .mutation(async ({ input }) => {
      const gameKey = String(input.gameId);
      const result = skipReview(gameKey);

      // Update DB
      const db = getDb();
      const existing = await db
        .select()
        .from(gameStates)
        .where(eq(gameStates.id, input.gameId))
        .limit(1);

      if (existing.length > 0) {
        const game = existing[0];
        const history = (game.guessHistory as Array<{ guess: string; correct: boolean; skipped?: boolean }>) || [];
        history.push({ guess: "(skipped)", correct: false, skipped: true });

        const updates: Record<string, unknown> = {
          guessesUsed: result.guessesUsed,
          currentReviewIndex: result.currentReviewIndex,
          guessHistory: history,
          status: result.status,
        };

        if (result.nextReview?.text) {
          const currentReviews = (game.reviews as Array<{ text: string; rating: number }>) || [];
          currentReviews.push(result.nextReview);
          updates.reviews = currentReviews;
        }

        await db.update(gameStates).set(updates).where(eq(gameStates.id, input.gameId));

        // If game ended (lost)
        if (result.status === "lost") {
          await db.insert(scores).values({
            userId: game.userId,
            userType: game.userType,
            userDisplayName: game.letterboxdUsername,
            letterboxdUsername: game.letterboxdUsername,
            movieTitle: game.targetMovieTitle,
            movieYear: game.targetMovieYear,
            reviewsRevealed: result.currentReviewIndex + 1,
            score: 0,
            won: false,
            guessHistory: history,
          });

          removeGame(gameKey);
        }
      }

      return result;
    }),

  state: publicQuery
    .input(
      z.object({
        gameId: z.number(),
      })
    )
    .query(async ({ input }) => {
      const gameKey = String(input.gameId);
      const memGame = getGame(gameKey);

      if (memGame) {
        return getGameState(gameKey);
      }

      // Fallback to DB
      const db = getDb();
      const existing = await db
        .select()
        .from(gameStates)
        .where(eq(gameStates.id, input.gameId))
        .limit(1);

      if (existing.length === 0) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Game not found",
        });
      }

      const game = existing[0];
      const reviews = (game.reviews as Array<{ text: string; rating: number }>) || [];
      const history = (game.guessHistory as Array<{ guess: string; correct: boolean }>) || [];

      return {
        status: game.status,
        targetMovie:
          game.status !== "playing"
            ? { title: game.targetMovieTitle, year: game.targetMovieYear || undefined }
            : undefined,
        reviewsRevealed: reviews,
        currentReviewIndex: game.currentReviewIndex,
        guessesUsed: game.guessesUsed,
        guessHistory: history,
        score: game.score || undefined,
      };
    }),

  films: publicQuery.query(() => {
    const films = getEligibleFilms();
    return films.map((f) => ({
      title: f.title,
      year: f.year,
      normalizedTitle: f.normalizedTitle,
    }));
  }),
});
