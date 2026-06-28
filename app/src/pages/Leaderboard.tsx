import { useState } from "react";
import { useNavigate } from "react-router";
import { trpc } from "@/providers/trpc";
import { ArrowLeft, Trophy, Medal, Crown, Star, Film, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type Period = "all" | "week";

export default function Leaderboard() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<Period>("all");

  const { data: topScores, isLoading: topLoading } = trpc.leaderboard.top.useQuery(
    { limit: 20, period },
    { staleTime: 30000 }
  );

  const { data: stats } = trpc.leaderboard.stats.useQuery(undefined, {
    staleTime: 60000,
  });

  const scores = topScores || [];

  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Crown className="w-5 h-5 text-[#FFD700]" />;
    if (rank === 2) return <Medal className="w-5 h-5 text-[#C0C0C0]" />;
    if (rank === 3) return <Medal className="w-5 h-5 text-[#CD7F32]" />;
    return <span className="text-sm text-[#5C636A] font-mono w-5 text-center">{rank}</span>;
  };

  const getRankBg = (rank: number) => {
    if (rank === 1) return "bg-[#FFD700]/10 border-[#FFD700]/30";
    if (rank === 2) return "bg-[#C0C0C0]/10 border-[#C0C0C0]/30";
    if (rank === 3) return "bg-[#CD7F32]/10 border-[#CD7F32]/30";
    return "bg-[#1C2228] border-[#2C333A]";
  };

  return (
    <div className="min-h-screen bg-[#14181C] text-white">
      {/* Header */}
      <header className="w-full px-4 py-4 flex items-center gap-3 border-b border-[#2C333A]">
        <button
          onClick={() => navigate("/")}
          className="p-2 rounded-lg hover:bg-[#2C333A] transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-[#8E9EAB]" />
        </button>
        <Trophy className="w-5 h-5 text-[#E67E22]" />
        <h1 className="text-lg font-bold tracking-wide">Leaderboard</h1>
      </header>

      <main className="max-w-lg mx-auto px-4 py-6">
        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="game-card p-3 text-center">
              <div className="text-xl font-bold text-[#E67E22]">{stats.totalGames}</div>
              <div className="text-[10px] text-[#8E9EAB] uppercase tracking-wider mt-1">Games</div>
            </div>
            <div className="game-card p-3 text-center">
              <div className="text-xl font-bold text-[#27AE60]">{stats.winRate}%</div>
              <div className="text-[10px] text-[#8E9EAB] uppercase tracking-wider mt-1">Win Rate</div>
            </div>
            <div className="game-card p-3 text-center">
              <div className="text-xl font-bold text-[#3498DB]">{stats.bestScore}</div>
              <div className="text-[10px] text-[#8E9EAB] uppercase tracking-wider mt-1">Best</div>
            </div>
          </div>
        )}

        {/* Period tabs */}
        <div className="flex gap-1 mb-4 bg-[#1C2228] rounded-lg p-1">
          <button
            onClick={() => setPeriod("all")}
            className={`flex-1 text-xs font-medium py-2 rounded-md transition-colors ${
              period === "all" ? "bg-[#2C333A] text-white" : "text-[#8E9EAB] hover:text-white"
            }`}
          >
            All Time
          </button>
          <button
            onClick={() => setPeriod("week")}
            className={`flex-1 text-xs font-medium py-2 rounded-md transition-colors ${
              period === "week" ? "bg-[#2C333A] text-white" : "text-[#8E9EAB] hover:text-white"
            }`}
          >
            This Week
          </button>
        </div>

        {/* Scores list */}
        {topLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 text-[#E67E22] animate-spin" />
          </div>
        ) : scores.length === 0 ? (
          <div className="text-center py-12">
            <Star className="w-10 h-10 text-[#2C333A] mx-auto mb-3" />
            <p className="text-[#8E9EAB]">No scores yet. Be the first!</p>
            <Button
              onClick={() => navigate("/")}
              className="mt-4 bg-[#E67E22] hover:bg-[#D35400]"
            >
              Play Now
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {scores.map((score) => (
              <div
                key={`${score.rank}-${score.displayName}`}
                className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${getRankBg(score.rank)}`}
              >
                <div className="w-8 flex items-center justify-center">
                  {getRankIcon(score.rank)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">
                    {score.displayName}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[#8E9EAB]">
                    <Film className="w-3 h-3" />
                    <span className="truncate">{score.movieTitle}</span>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="text-sm font-bold text-[#E67E22]">{score.score}</div>
                  <div className="text-[10px] text-[#5C636A]">
                    {score.reviewsRevealed} review{score.reviewsRevealed > 1 ? "s" : ""}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
