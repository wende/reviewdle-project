import { useNavigate } from "react-router";
import { Film, Home } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#14181C] text-white flex items-center justify-center px-4">
      <div className="text-center">
        <Film className="w-12 h-12 text-[#2C333A] mx-auto mb-4" />
        <h1 className="text-4xl font-bold mb-2">404</h1>
        <p className="text-[#8E9EAB] mb-6">This scene doesn&apos;t exist.</p>
        <Button
          onClick={() => navigate("/")}
          className="bg-[#E67E22] hover:bg-[#D35400]"
        >
          <Home className="w-4 h-4 mr-2" />
          Back to Home
        </Button>
      </div>
    </div>
  );
}
