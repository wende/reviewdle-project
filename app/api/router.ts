import { authRouter } from "./auth-router";
import { localAuthRouter } from "./local-auth-router";
import { gameRouter } from "./game-router";
import { watchedListRouter } from "./watchedlist-router";
import { leaderboardRouter } from "./leaderboard-router";
import { contactRouter } from "./contact-router";
import { createRouter, publicQuery } from "./middleware";
import { loadCSV } from "./lib/csv-loader";

// Ensure CSV is loaded at server startup
loadCSV();

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  auth: authRouter,
  localAuth: localAuthRouter,
  watchedList: watchedListRouter,
  game: gameRouter,
  leaderboard: leaderboardRouter,
  contact: contactRouter,
});

export type AppRouter = typeof appRouter;
