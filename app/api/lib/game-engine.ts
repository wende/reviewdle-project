/**
 * Game Engine
 * In-memory game store + core guess/skip/state logic.
 * Game creation (film selection, watchlist scraping) lives in the router.
 */

import {
  checkGuess,
  calculateScore,
  generateShareGrid,
  type FilmData,
  type Review,
} from "./csv-loader";

// ── In-memory game storage ──
const activeGames = new Map<string, GameData>();

export interface GameData {
  targetFilm: FilmData;
  reviews: Review[];
  currentReviewIndex: number;
  guessesUsed: number;
  guessHistory: { guess: string; correct: boolean; skipped: boolean }[];
  status: "playing" | "won" | "lost";
}

export function storeGame(gameId: string, data: GameData): void {
  activeGames.set(gameId, data);
}

export function getGame(gameId: string): GameData | undefined {
  return activeGames.get(gameId);
}

export function removeGame(gameId: string): void {
  activeGames.delete(gameId);
}

// ── Result types ──
export interface GuessResult {
  correct: boolean;
  gameState: {
    status: "playing" | "won" | "lost";
    currentReviewIndex: number;
    guessesUsed: number;
    score?: number;
    targetMovie?: { title: string; year?: number };
    nextReview?: { text: string; rating: number };
    shareGrid?: string;
  };
}

export interface SkipResult {
  nextReview: { text: string; rating: number };
  currentReviewIndex: number;
  guessesUsed: number;
  status: "playing" | "won" | "lost";
  targetMovie?: { title: string; year?: number };
  shareGrid?: string;
}

export interface GameStateResult {
  status: "playing" | "won" | "lost";
  targetMovie?: { title: string; year?: number };
  reviewsRevealed: { text: string; rating: number }[];
  currentReviewIndex: number;
  guessesUsed: number;
  guessHistory: { guess: string; correct: boolean; skipped?: boolean }[];
  score?: number;
  shareGrid?: string;
}

// ── Submit a guess ──
export function submitGuess(gameId: string, guess: string): GuessResult {
  const game = activeGames.get(gameId);
  if (!game) throw new Error("Game not found");
  if (game.status !== "playing") throw new Error("Game is already over");

  const correct = checkGuess(guess, game.targetFilm.normalizedTitle);
  game.guessesUsed++;
  game.guessHistory.push({ guess, correct, skipped: false });

  if (correct) {
    game.status = "won";
    return {
      correct: true,
      gameState: {
        status: "won",
        currentReviewIndex: game.currentReviewIndex,
        guessesUsed: game.guessesUsed,
        score: calculateScore(game.currentReviewIndex + 1, true),
        targetMovie: { title: game.targetFilm.title, year: game.targetFilm.year },
        shareGrid: generateShareGrid(game.guessHistory, true),
      },
    };
  }

  // Wrong guess — reveal next review if available
  if (game.guessesUsed < 5 && game.currentReviewIndex < 4) {
    game.currentReviewIndex++;
    const next = game.reviews[game.currentReviewIndex];
    return {
      correct: false,
      gameState: {
        status: "playing",
        currentReviewIndex: game.currentReviewIndex,
        guessesUsed: game.guessesUsed,
        nextReview: { text: next.reviewText, rating: next.rating },
      },
    };
  }

  // Out of guesses
  game.status = "lost";
  return {
    correct: false,
    gameState: {
      status: "lost",
      currentReviewIndex: game.currentReviewIndex,
      guessesUsed: game.guessesUsed,
      score: 0,
      targetMovie: { title: game.targetFilm.title, year: game.targetFilm.year },
      shareGrid: generateShareGrid(game.guessHistory, false),
    },
  };
}

// ── Skip to next review ──
export function skipReview(gameId: string): SkipResult {
  const game = activeGames.get(gameId);
  if (!game) throw new Error("Game not found");
  if (game.status !== "playing") throw new Error("Game is already over");

  game.guessesUsed++;
  game.guessHistory.push({ guess: "(skipped)", correct: false, skipped: true });

  if (game.currentReviewIndex >= 4 || game.guessesUsed >= 5) {
    game.status = "lost";
    return {
      nextReview: { text: "", rating: 0 },
      currentReviewIndex: game.currentReviewIndex,
      guessesUsed: game.guessesUsed,
      status: "lost",
      targetMovie: { title: game.targetFilm.title, year: game.targetFilm.year },
      shareGrid: generateShareGrid(game.guessHistory, false),
    };
  }

  game.currentReviewIndex++;
  const next = game.reviews[game.currentReviewIndex];

  return {
    nextReview: { text: next.reviewText, rating: next.rating },
    currentReviewIndex: game.currentReviewIndex,
    guessesUsed: game.guessesUsed,
    status: "playing",
  };
}

// ── Get current game state ──
export function getGameState(gameId: string): GameStateResult {
  const game = activeGames.get(gameId);
  if (!game) throw new Error("Game not found");

  const reviewsRevealed = game.reviews
    .slice(0, game.currentReviewIndex + 1)
    .map((r) => ({ text: r.reviewText, rating: r.rating }));

  return {
    status: game.status,
    targetMovie:
      game.status !== "playing"
        ? { title: game.targetFilm.title, year: game.targetFilm.year }
        : undefined,
    reviewsRevealed,
    currentReviewIndex: game.currentReviewIndex,
    guessesUsed: game.guessesUsed,
    guessHistory: game.guessHistory,
    score:
      game.status === "won"
        ? calculateScore(game.currentReviewIndex + 1, true)
        : game.status === "lost"
          ? 0
          : undefined,
    shareGrid:
      game.status !== "playing"
        ? generateShareGrid(game.guessHistory, game.status === "won")
        : undefined,
  };
}
