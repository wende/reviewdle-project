import { useState, useRef, useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import { trpc } from "@/providers/trpc";
import { sanitizeErrorMessage } from "@/lib/error-utils";
import {
  ArrowLeft, SkipForward, Send, Trophy, Home, RotateCcw,
  Share2, Check, Star, Loader2, X, AlertTriangle, Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type GameStatus = "loading" | "playing" | "won" | "lost" | "error";

interface Review {
  text: string;
  rating: number;
}

interface GuessEvent {
  guess: string;
  correct: boolean;
  skipped?: boolean;
}

interface GameState {
  gameId: number;
  status: GameStatus;
  targetMovie?: { title: string; year?: number };
  reviews: Review[];
  currentReviewIndex: number;
  guessesUsed: number;
  guessHistory: GuessEvent[];
  score?: number;
  shareGrid?: string;
}

export default function Game() {
  const navigate = useNavigate();
  const location = useLocation();
  const { username, fallbackMode } = (location.state as {
    username?: string;
    fallbackMode?: boolean;
  }) || {};

  const [gameState, setGameState] = useState<GameState>({
    gameId: 0,
    status: "loading",
    reviews: [],
    currentReviewIndex: 0,
    guessesUsed: 0,
    guessHistory: [],
  });
  const hasStarted = useRef(false);
  const [guess, setGuess] = useState("");
  const [error, setError] = useState("");
  const [shakeInput, setShakeInput] = useState(false);
  const [copied, setCopied] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const reviewEndRef = useRef<HTMLDivElement>(null);

  // Autocomplete film list
  const [filmList, setFilmList] = useState<string[]>([]);

  // tRPC
  const startGameMut = trpc.game.start.useMutation();
  const submitGuessMut = trpc.game.guess.useMutation();
  const skipReviewMut = trpc.game.skip.useMutation();
  const fetchWatchedMut = trpc.watchedList.fetch.useMutation();
  const { data: allFilms } = trpc.game.films.useQuery(undefined, {
    staleTime: Infinity,
    enabled: fallbackMode === true,
  });

  // Build autocomplete list
  useEffect(() => {
    if (fallbackMode && allFilms) {
      setFilmList(allFilms.map((f) => f.title));
    }
  }, [fallbackMode, allFilms]);

  useEffect(() => {
    if (!username) {
      navigate("/");
      return;
    }

    // Guard: only start once
    if (hasStarted.current) return;
    hasStarted.current = true;

    // In watchlist mode, fetch the watched list for autocomplete
    if (!fallbackMode) {
      fetchWatchedMut.mutate(
        { username },
        {
          onSuccess: (data) => {
            setFilmList(data.films.map((f) => f.title));
          },
          // If fetch fails, game can still start — just no autocomplete
        }
      );
    }

    // Start the game
    startGameMut.mutate(
      {
        letterboxdUsername: username,
        fallbackMode: fallbackMode || false,
      },
      {
        onSuccess: (result) => {
          setGameState({
            gameId: result.gameId,
            status: "playing",
            reviews: [result.firstReview],
            currentReviewIndex: 0,
            guessesUsed: 0,
            guessHistory: [],
          });
        },
        onError: (err) => {
          setGameState((prev) => ({ ...prev, status: "error" }));
          setError(sanitizeErrorMessage(err));
        },
      }
    );
  }, [username]);

  // Scroll to latest review
  useEffect(() => {
    reviewEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [gameState.reviews.length]);

  // Autocomplete
  const updateSuggestions = (value: string) => {
    if (!value.trim() || filmList.length === 0) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    const filtered = filmList
      .filter((f) => f.toLowerCase().includes(value.toLowerCase()))
      .slice(0, 8);
    setSuggestions(filtered);
    setShowSuggestions(!!filtered.length);
  };

  const handleGuessInput = (value: string) => {
    setGuess(value);
    updateSuggestions(value);
    setError("");
  };

  const selectSuggestion = (title: string) => {
    setGuess(title);
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  const handleGuess = async () => {
    if (gameState.status !== "playing" || !guess.trim()) return;
    setShowSuggestions(false);

    submitGuessMut.mutate(
      { gameId: gameState.gameId, guess: guess.trim() },
      {
        onSuccess: (result) => {
          if (result.correct) {
            setGameState((prev) => ({
              ...prev,
              status: "won",
              targetMovie: result.gameState.targetMovie,
              score: result.gameState.score,
              guessesUsed: result.gameState.guessesUsed,
              guessHistory: [
                ...prev.guessHistory,
                { guess: guess.trim(), correct: true },
              ],
              shareGrid: result.gameState.shareGrid,
            }));
          } else if (result.gameState.status === "lost") {
            setGameState((prev) => ({
              ...prev,
              status: "lost",
              targetMovie: result.gameState.targetMovie,
              score: 0,
              guessesUsed: result.gameState.guessesUsed,
              guessHistory: [
                ...prev.guessHistory,
                { guess: guess.trim(), correct: false },
              ],
              shareGrid: result.gameState.shareGrid,
            }));
          } else {
            setGameState((prev) => ({
              ...prev,
              currentReviewIndex: result.gameState.currentReviewIndex,
              guessesUsed: result.gameState.guessesUsed,
              guessHistory: [
                ...prev.guessHistory,
                { guess: guess.trim(), correct: false },
              ],
              reviews: result.gameState.nextReview
                ? [...prev.reviews, result.gameState.nextReview]
                : prev.reviews,
            }));
            setShakeInput(true);
            setTimeout(() => setShakeInput(false), 300);
          }
          setGuess("");
        },
        onError: (err) => {
          setError(sanitizeErrorMessage(err));
        },
      }
    );
  };

  const handleSkip = () => {
    if (gameState.status !== "playing") return;
    setShowSuggestions(false);

    skipReviewMut.mutate(
      { gameId: gameState.gameId },
      {
        onSuccess: (result) => {
          if (result.status === "lost") {
            setGameState((prev) => ({
              ...prev,
              status: "lost",
              score: 0,
              guessesUsed: result.guessesUsed,
              guessHistory: [
                ...prev.guessHistory,
                { guess: "(skipped)", correct: false, skipped: true },
              ],
              targetMovie: result.targetMovie,
              shareGrid: result.shareGrid,
            }));
          } else {
            setGameState((prev) => ({
              ...prev,
              currentReviewIndex: result.currentReviewIndex,
              guessesUsed: result.guessesUsed,
              guessHistory: [
                ...prev.guessHistory,
                { guess: "(skipped)", correct: false, skipped: true },
              ],
              reviews: [...prev.reviews, result.nextReview],
            }));
          }
        },
        onError: (err) => {
          setError(sanitizeErrorMessage(err));
        },
      }
    );
  };

  const handleShare = async () => {
    if (!gameState.shareGrid) return;
    const lines = [
      "CineGuess",
      gameState.shareGrid,
      gameState.status === "won"
        ? `Guessed from ${gameState.reviews.length} review${gameState.reviews.length > 1 ? "s" : ""}! Score: ${gameState.score}`
        : "Could not guess it!",
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard denied — show the text so user can copy manually
      setError("Could not auto-copy. Your result: " + lines.join(" | "));
    }
  };

  const handlePlayAgain = () => {
    // Reset and start a fresh game with the same settings
    hasStarted.current = false;
    setGameState({
      gameId: 0,
      status: "loading",
      reviews: [],
      currentReviewIndex: 0,
      guessesUsed: 0,
      guessHistory: [],
    });
    setGuess("");
    setError("");
    setCopied(false);
    setSuggestions([]);
    setShowSuggestions(false);

    // Trigger the start effect by toggling a key
    startGameMut.mutate(
      {
        letterboxdUsername: username || "guest",
        fallbackMode: fallbackMode || false,
      },
      {
        onSuccess: (result) => {
          setGameState({
            gameId: result.gameId,
            status: "playing",
            reviews: [result.firstReview],
            currentReviewIndex: 0,
            guessesUsed: 0,
            guessHistory: [],
          });
        },
        onError: (err) => {
          setGameState((prev) => ({ ...prev, status: "error" }));
          setError(sanitizeErrorMessage(err));
        },
      }
    );
  };

  const renderStars = (rating: number) =>
    Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={`w-3.5 h-3.5 ${
          i < rating ? "fill-[#E67E22] text-[#E67E22]" : "text-[#2C333A]"
        }`}
      />
    ));

  const renderGuessDots = () =>
    Array.from({ length: 5 }, (_, i) => {
      let className = "guess-dot guess-dot-default";
      if (i < gameState.guessHistory.length) {
        const h = gameState.guessHistory[i];
        if (h.correct) className = "guess-dot guess-dot-correct";
        else if (h.skipped) className = "guess-dot guess-dot-used";
        else className = "guess-dot guess-dot-wrong";
      }
      return <div key={i} className={className} />;
    });

  // ── Loading state ──
  if (gameState.status === "loading") {
    return (
      <div className="min-h-screen bg-[#14181C] text-white flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-[#E67E22] animate-spin mx-auto mb-3" />
          <p className="text-[#8E9EAB]">
            {fallbackMode ? "Picking a film..." : "Fetching your watchlist..."}
          </p>
        </div>
      </div>
    );
  }

  // ── Error state ──
  if (gameState.status === "error") {
    return (
      <div className="min-h-screen bg-[#14181C] text-white flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <AlertTriangle className="w-10 h-10 text-[#E74C3C] mx-auto mb-4" />
          <p className="text-[#8E9EAB] mb-4">{error}</p>
          <div className="flex gap-2 justify-center">
            <Button
              onClick={() => navigate("/")}
              variant="outline"
              className="border-[#3C434A] text-[#8E9EAB] hover:bg-[#2C333A]"
            >
              <Home className="w-4 h-4 mr-2" />
              Home
            </Button>
            {!fallbackMode && (
              <Button
                onClick={() =>
                  navigate("/game", {
                    state: { username: username || "guest", fallbackMode: true },
                  })
                }
                className="bg-[#27AE60] hover:bg-[#219A52]"
              >
                <Sparkles className="w-4 h-4 mr-2" />
                Play Any Film
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#14181C] text-white flex flex-col">
      {/* Header */}
      <header className="w-full px-4 py-3 flex items-center justify-between border-b border-[#2C333A] bg-[#14181C]/80 backdrop-blur-sm sticky top-0 z-20">
        <button
          onClick={() => navigate("/")}
          className="p-2 rounded-lg hover:bg-[#2C333A] transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-[#8E9EAB]" />
        </button>
        <span className="text-sm font-semibold tracking-wide">
          {fallbackMode ? (
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#27AE60]" />
              Any Film
            </span>
          ) : (
            "CineGuess"
          )}
        </span>
        <div className="flex items-center gap-1">{renderGuessDots()}</div>
      </header>

      {/* Review stack */}
      <main className="flex-1 overflow-y-auto px-4 py-4">
        <div className="max-w-lg mx-auto space-y-3">
          {gameState.reviews.map((review, idx) => (
            <div
              key={idx}
              className="game-card p-5 animate-card-slide"
              style={{ animationDelay: `${idx * 0.05}s` }}
            >
              <div className="review-text text-white/90 text-[15px] mb-4">
                &ldquo;{review.text}&rdquo;
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">{renderStars(review.rating)}</div>
                <span className="text-xs text-[#5C636A] uppercase tracking-wider">
                  Review {idx + 1} of 5
                </span>
              </div>
            </div>
          ))}
          <div ref={reviewEndRef} />
        </div>
      </main>

      {/* Bottom input panel */}
      {gameState.status === "playing" && (
        <div className="sticky bottom-0 bg-[#14181C] border-t border-[#2C333A] px-4 py-4 z-20">
          <div className="max-w-lg mx-auto">
            {error && (
              <div className="mb-2 flex items-center gap-2 text-[#E74C3C] text-sm">
                <X className="w-3.5 h-3.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Autocomplete */}
            <div className="relative mb-3">
              <Input
                ref={inputRef}
                value={guess}
                onChange={(e) => handleGuessInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleGuess();
                  if (e.key === "Escape") setShowSuggestions(false);
                }}
                placeholder="Type a movie title..."
                className={`w-full bg-[#2C333A] border-[#3C434A] text-white placeholder:text-[#5C636A] pr-10 py-5 focus:border-[#E67E22] focus:ring-[#E67E22] ${
                  shakeInput ? "animate-shake border-[#E74C3C]" : ""
                }`}
                disabled={submitGuessMut.isPending}
              />
              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute bottom-full left-0 right-0 mb-1 bg-[#1C2228] border border-[#2C333A] rounded-lg shadow-xl max-h-48 overflow-y-auto z-30">
                  {suggestions.map((s, i) => (
                    <button
                      key={i}
                      onClick={() => selectSuggestion(s)}
                      className="w-full text-left px-3 py-2.5 text-sm text-white/90 hover:bg-[#2C333A] transition-colors first:rounded-t-lg last:rounded-b-lg"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Buttons */}
            <div className="flex gap-2">
              <Button
                onClick={handleSkip}
                disabled={skipReviewMut.isPending || gameState.guessesUsed >= 4}
                variant="outline"
                className="flex-1 border-[#3C434A] text-[#8E9EAB] hover:bg-[#2C333A] hover:text-white py-5 disabled:opacity-40"
              >
                <SkipForward className="w-4 h-4 mr-2" />
                Skip
              </Button>
              <Button
                onClick={handleGuess}
                disabled={submitGuessMut.isPending || !guess.trim()}
                className="flex-1 bg-[#E67E22] hover:bg-[#D35400] text-white font-semibold py-5 disabled:opacity-50"
              >
                <Send className="w-4 h-4 mr-2" />
                Guess
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Win overlay */}
      {gameState.status === "won" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 flex items-center justify-center px-4 animate-fade-in">
          <div className="bg-[#1C2228] border border-[#2C333A] rounded-2xl p-6 max-w-sm w-full animate-scale-in">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-[#27AE60]/20 flex items-center justify-center mx-auto mb-4">
                <Check className="w-8 h-8 text-[#27AE60]" />
              </div>
              <h2 className="text-2xl font-bold mb-1">Correct!</h2>
              <p className="text-[#8E9EAB] text-sm mb-4">
                {gameState.targetMovie?.title}
                {gameState.targetMovie?.year && ` (${gameState.targetMovie.year})`}
              </p>

              <div className="bg-[#14181C] rounded-xl p-4 mb-4">
                <div className="text-3xl font-bold text-[#E67E22] mb-1">{gameState.score}</div>
                <div className="text-xs text-[#8E9EAB] uppercase tracking-wider">points</div>
                <div className="text-sm text-[#8E9EAB] mt-2">
                  Guessed from {gameState.reviews.length} review{gameState.reviews.length > 1 ? "s" : ""}
                </div>
              </div>

              {gameState.shareGrid && (
                <div className="bg-[#14181C] rounded-xl p-3 mb-4">
                  <div className="text-lg tracking-widest mb-2">{gameState.shareGrid}</div>
                  <button
                    onClick={handleShare}
                    className="text-xs text-[#8E9EAB] hover:text-white transition-colors flex items-center gap-1 mx-auto"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3 h-3 text-[#27AE60]" /> Copied!
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3 h-3" /> Copy result
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="flex gap-2">
                <Button onClick={handlePlayAgain} className="flex-1 bg-[#E67E22] hover:bg-[#D35400] text-white font-semibold">
                  <RotateCcw className="w-4 h-4 mr-2" /> Play Again
                </Button>
                <Button
                  onClick={() => navigate("/leaderboard")}
                  variant="outline"
                  className="border-[#3C434A] text-[#8E9EAB] hover:bg-[#2C333A] hover:text-white"
                >
                  <Trophy className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lose overlay */}
      {gameState.status === "lost" && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 flex items-center justify-center px-4 animate-fade-in">
          <div className="bg-[#1C2228] border border-[#2C333A] rounded-2xl p-6 max-w-sm w-full animate-scale-in">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-[#E74C3C]/20 flex items-center justify-center mx-auto mb-4">
                <X className="w-8 h-8 text-[#E74C3C]" />
              </div>
              <h2 className="text-2xl font-bold mb-1">Game Over</h2>
              <p className="text-[#8E9EAB] text-sm mb-2">The movie was:</p>
              <p className="text-xl font-bold text-white mb-4">
                {gameState.targetMovie?.title}
                {gameState.targetMovie?.year && ` (${gameState.targetMovie.year})`}
              </p>

              {gameState.shareGrid && (
                <div className="bg-[#14181C] rounded-xl p-3 mb-4">
                  <div className="text-lg tracking-widest mb-2">{gameState.shareGrid}</div>
                  <button
                    onClick={handleShare}
                    className="text-xs text-[#8E9EAB] hover:text-white transition-colors flex items-center gap-1 mx-auto"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3 h-3 text-[#27AE60]" /> Copied!
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3 h-3" /> Copy result
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="flex gap-2">
                <Button onClick={handlePlayAgain} className="flex-1 bg-[#E67E22] hover:bg-[#D35400] text-white font-semibold">
                  <RotateCcw className="w-4 h-4 mr-2" /> Try Again
                </Button>
                <Button
                  onClick={() => navigate("/")}
                  variant="outline"
                  className="border-[#3C434A] text-[#8E9EAB] hover:bg-[#2C333A] hover:text-white"
                >
                  <Home className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
