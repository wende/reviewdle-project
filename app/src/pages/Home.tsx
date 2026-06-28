import { useState } from "react";
import { useNavigate } from "react-router";
import { trpc } from "@/providers/trpc";
import { useAuth } from "@/hooks/useAuth";
import { sanitizeErrorMessage } from "@/lib/error-utils";
import { Film, Trophy, Settings, HelpCircle, Play, User, Loader2, AlertTriangle, Sparkles, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type PlayMode = "watchlist" | "anyfilm";

export default function Home() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<PlayMode>("watchlist");
  const [showHelp, setShowHelp] = useState(false);

  const fetchWatchedList = trpc.watchedList.fetch.useMutation();

  const handlePlay = async () => {
    setError("");

    // Any-film mode: skip scraping, go straight to game
    if (mode === "anyfilm") {
      navigate("/game", {
        state: {
          username: username.trim() || "guest",
          fallbackMode: true,
        },
      });
      return;
    }

    // Watchlist mode: need username
    if (!username.trim()) {
      setError("Enter your Letterboxd username to use your watchlist.");
      return;
    }

    setLoading(true);

    try {
      const result = await fetchWatchedList.mutateAsync({ username: username.trim() });

      if (result.count < 5) {
        setError(
          `Only ${result.count} films found in your watchlist.`
        );
        setLoading(false);
        return;
      }

      navigate("/game", {
        state: {
          username: username.trim(),
          filmCount: result.count,
          fallbackMode: false,
        },
      });
    } catch (err: unknown) {
      setError(sanitizeErrorMessage(err));
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handlePlay();
  };

  return (
    <div className="min-h-screen bg-[#14181C] text-white flex flex-col">
      {/* Top bar */}
      <header className="w-full px-4 py-4 flex items-center justify-between border-b border-[#2C333A]">
        <div className="flex items-center gap-2">
          <Film className="w-6 h-6 text-[#E67E22]" />
          <span className="text-lg font-bold tracking-wide">CineGuess</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowHelp(!showHelp)}
            className="p-2 rounded-lg hover:bg-[#2C333A] transition-colors"
            title="How to Play"
          >
            <HelpCircle className="w-5 h-5 text-[#8E9EAB]" />
          </button>
          <button
            onClick={() => navigate("/leaderboard")}
            className="p-2 rounded-lg hover:bg-[#2C333A] transition-colors"
            title="Leaderboard"
          >
            <Trophy className="w-5 h-5 text-[#8E9EAB]" />
          </button>
          <button
            onClick={() => navigate("/settings")}
            className="p-2 rounded-lg hover:bg-[#2C333A] transition-colors"
            title="Settings"
          >
            <Settings className="w-5 h-5 text-[#8E9EAB]" />
          </button>
        </div>
      </header>

      {/* How to Play overlay */}
      {showHelp && (
        <div className="w-full max-w-md mx-auto mt-4 px-4 animate-fade-in">
          <div className="game-card p-5 relative">
            <button
              onClick={() => setShowHelp(false)}
              className="absolute top-3 right-3 p-1 rounded hover:bg-[#2C333A] transition-colors"
            >
              <X className="w-4 h-4 text-[#8E9EAB]" />
            </button>
            <h2 className="text-sm font-semibold uppercase tracking-wider mb-3 text-[#E67E22]">
              How to Play
            </h2>
            <ol className="text-sm text-[#8E9EAB] space-y-2.5 list-decimal list-inside leading-relaxed">
              <li>Pick a mode: play from <span className="text-white">your watchlist</span> or <span className="text-white">any film</span> in our dataset</li>
              <li>Read the first community review and guess the movie</li>
              <li>Wrong guess? Another review appears (up to 5 total)</li>
              <li>Guess correctly to win. Fewer reviews = higher score!</li>
            </ol>
          </div>
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 flex flex-col items-center justify-start pt-8 px-4 pb-8">
        {/* Logo */}
        <div className="mb-8 animate-slide-up text-center">
          <div className="flex items-center justify-center gap-3 mb-2">
            <Film className="w-12 h-12 text-[#E67E22]" />
            <h1 className="text-4xl font-bold tracking-tight">CineGuess</h1>
          </div>
          <p className="text-[#8E9EAB] text-sm">
            Guess the movie from Letterboxd community reviews
          </p>
        </div>

        {/* Mode Selection — THE PRIMARY CHOICE */}
        <div className="w-full max-w-md mb-5 animate-fade-in" style={{ animationDelay: "0.1s" }}>
          <div className="grid grid-cols-2 gap-3">
            {/* Watchlist mode */}
            <button
              onClick={() => setMode("watchlist")}
              className={`relative p-4 rounded-xl border-2 text-left transition-all ${
                mode === "watchlist"
                  ? "border-[#E67E22] bg-[#E67E22]/10"
                  : "border-[#2C333A] bg-[#1C2228] hover:border-[#3C434A]"
              }`}
            >
              <div className="flex items-center gap-2 mb-1.5">
                <User className={`w-4 h-4 ${mode === "watchlist" ? "text-[#E67E22]" : "text-[#8E9EAB]"}`} />
                <span className={`text-sm font-semibold ${mode === "watchlist" ? "text-white" : "text-[#8E9EAB]"}`}>
                  My Watchlist
                </span>
              </div>
              <p className="text-[11px] text-[#5C636A] leading-tight">
                Films from your Letterboxd profile
              </p>
              {mode === "watchlist" && (
                <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#E67E22]" />
              )}
            </button>

            {/* Any film mode */}
            <button
              onClick={() => setMode("anyfilm")}
              className={`relative p-4 rounded-xl border-2 text-left transition-all ${
                mode === "anyfilm"
                  ? "border-[#27AE60] bg-[#27AE60]/10"
                  : "border-[#2C333A] bg-[#1C2228] hover:border-[#3C434A]"
              }`}
            >
              <div className="flex items-center gap-2 mb-1.5">
                <Sparkles className={`w-4 h-4 ${mode === "anyfilm" ? "text-[#27AE60]" : "text-[#8E9EAB]"}`} />
                <span className={`text-sm font-semibold ${mode === "anyfilm" ? "text-white" : "text-[#8E9EAB]"}`}>
                  Any Film
                </span>
              </div>
              <p className="text-[11px] text-[#5C636A] leading-tight">
                Films from the dataset (no login needed)
              </p>
              {mode === "anyfilm" && (
                <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#27AE60]" />
              )}
            </button>
          </div>
        </div>

        {/* Username input — only for watchlist mode */}
        <div className="w-full max-w-md animate-fade-in" style={{ animationDelay: "0.2s" }}>
          <div className="game-card p-5">
            {mode === "watchlist" ? (
              <>
                <label className="block text-sm font-medium mb-2 text-[#8E9EAB]">
                  <span className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" />
                    Letterboxd Username
                  </span>
                </label>
                <Input
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setError("");
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder="e.g. christophernolan"
                  className="w-full bg-[#2C333A] border-[#3C434A] text-white placeholder:text-[#5C636A] focus:border-[#E67E22] focus:ring-[#E67E22]"
                  disabled={loading}
                />
                <p className="text-[11px] text-[#5C636A] mt-1.5">
                  Your profile must be public. We only read your watched films list.
                </p>
              </>
            ) : (
              <div className="text-center py-2">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <Sparkles className="w-5 h-5 text-[#27AE60]" />
                  <span className="text-sm font-medium text-white">Play without a watchlist</span>
                </div>
                <p className="text-xs text-[#8E9EAB]">
                  We will pick a random film from our dataset of top-rated movies. No Letterboxd account needed.
                </p>
              </div>
            )}

            {/* Error message */}
            {error && (
              <div className="mt-3 flex items-start gap-2 text-[#E74C3C] text-sm animate-fade-in bg-[#E74C3C]/10 p-3 rounded-lg">
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Error recovery hint */}
            {error && mode === "watchlist" && (
              <button
                onClick={() => {
                  setMode("anyfilm");
                  setError("");
                }}
                className="mt-2 flex items-center gap-1.5 text-xs text-[#27AE60] hover:text-[#2ECC71] transition-colors"
              >
                <Sparkles className="w-3 h-3" />
                Switch to "Any Film" mode instead
                <ChevronRight className="w-3 h-3" />
              </button>
            )}

            {/* Play button */}
            <Button
              onClick={handlePlay}
              disabled={loading || (mode === "watchlist" && !username.trim())}
              className={`w-full mt-4 font-semibold py-5 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                mode === "anyfilm"
                  ? "bg-[#27AE60] hover:bg-[#219A52] text-white"
                  : "bg-[#E67E22] hover:bg-[#D35400] text-white"
              }`}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Fetching watchlist...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Play className="w-4 h-4" />
                  {mode === "anyfilm" ? "Play" : "Play from Watchlist"}
                </span>
              )}
            </Button>
          </div>
        </div>

        {/* User info */}
        {user && (
          <div className="mt-6 flex items-center gap-3 animate-fade-in">
            <div className="w-8 h-8 rounded-full bg-[#E67E22]/20 flex items-center justify-center">
              <User className="w-4 h-4 text-[#E67E22]" />
            </div>
            <span className="text-sm text-[#8E9EAB]">
              Signed in as <span className="text-white font-medium">{user.name}</span>
            </span>
            <button
              onClick={logout}
              className="text-xs text-[#5C636A] hover:text-[#E74C3C] transition-colors"
            >
              Sign out
            </button>
          </div>
        )}

        {/* Footer */}
        <div className="mt-auto pt-8 text-center text-xs text-[#5C636A]">
          <p>Not affiliated with Letterboxd. Reviews are community-submitted.</p>
        </div>
      </main>
    </div>
  );
}
