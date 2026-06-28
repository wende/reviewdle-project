import { useEffect } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "@/hooks/useAuth";
import { Loader2 } from "lucide-react";

export default function Login() {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      navigate("/");
    }
  }, [isAuthenticated, isLoading, navigate]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      // Redirect to settings page which has login forms
      navigate("/settings");
    }
  }, [isLoading, isAuthenticated, navigate]);

  return (
    <div className="min-h-screen bg-[#14181C] text-white flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="w-8 h-8 text-[#E67E22] animate-spin mx-auto mb-3" />
        <p className="text-[#8E9EAB]">Redirecting...</p>
      </div>
    </div>
  );
}
