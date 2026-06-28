import { useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "@/hooks/useAuth";
import { trpc } from "@/providers/trpc";
import {
  ArrowLeft,
  User,
  LogOut,
  LogIn,
  UserPlus,
  Mail,
  MessageSquare,
  Shield,
  Send,
  Check,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function Settings() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [activeTab, setActiveTab] = useState("account");

  // Local auth state
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regDisplayName, setRegDisplayName] = useState("");
  const [authError, setAuthError] = useState("");
  const [authSuccess, setAuthSuccess] = useState("");

  // Contact form state
  const [contactName, setContactName] = useState(user?.name || "");
  const [contactEmail, setContactEmail] = useState(user?.email || "");
  const [contactContent, setContactContent] = useState("");
  const [contactSent, setContactSent] = useState(false);

  // tRPC mutations
  const loginMutation = trpc.localAuth.login.useMutation({
    onSuccess: (data) => {
      localStorage.setItem("local_auth_token", data.token);
      setAuthSuccess("Logged in successfully!");
      setAuthError("");
      setTimeout(() => window.location.reload(), 500);
    },
    onError: (err) => {
      setAuthError(err.message);
      setAuthSuccess("");
    },
  });

  const registerMutation = trpc.localAuth.register.useMutation({
    onSuccess: (data) => {
      localStorage.setItem("local_auth_token", data.token);
      setAuthSuccess("Account created!");
      setAuthError("");
      setTimeout(() => window.location.reload(), 500);
    },
    onError: (err) => {
      setAuthError(err.message);
      setAuthSuccess("");
    },
  });

  const contactMutation = trpc.contact.submit.useMutation({
    onSuccess: () => {
      setContactSent(true);
      setContactContent("");
    },
  });

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    loginMutation.mutate({ username: loginUsername, password: loginPassword });
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    registerMutation.mutate({
      username: regUsername,
      email: regEmail,
      password: regPassword,
      displayName: regDisplayName || undefined,
    });
  };

  const handleContact = (e: React.FormEvent) => {
    e.preventDefault();
    contactMutation.mutate({
      name: contactName,
      email: contactEmail,
      content: contactContent,
    });
  };

  const getOAuthUrl = () => {
    const appID = import.meta.env.VITE_APP_ID;
    const authUrl = import.meta.env.VITE_KIMI_AUTH_URL;
    const redirectUri = `${window.location.origin}/api/oauth/callback`;
    const state = btoa(redirectUri);

    const url = new URL(`${authUrl}/api/oauth/authorize`);
    url.searchParams.set("client_id", appID);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "profile");
    url.searchParams.set("state", state);

    return url.toString();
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
        <h1 className="text-lg font-bold tracking-wide">Settings</h1>
      </header>

      <main className="max-w-lg mx-auto px-4 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="w-full bg-[#1C2228] mb-6">
            <TabsTrigger value="account" className="flex-1 data-[state=active]:bg-[#2C333A]">
              <User className="w-3.5 h-3.5 mr-1.5" />
              Account
            </TabsTrigger>
            <TabsTrigger value="contact" className="flex-1 data-[state=active]:bg-[#2C333A]">
              <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
              Contact
            </TabsTrigger>
          </TabsList>

          {/* Account Tab */}
          <TabsContent value="account">
            {isAuthenticated && user ? (
              <div className="game-card p-5">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-full bg-[#E67E22]/20 flex items-center justify-center">
                    <User className="w-6 h-6 text-[#E67E22]" />
                  </div>
                  <div>
                    <div className="font-semibold">{user.name}</div>
                    <div className="text-xs text-[#8E9EAB]">
                      {user.authType === "oauth" ? "OAuth" : "Local"} Account
                      {isAdmin && (
                        <span className="ml-2 text-[#E67E22] flex items-center gap-1 inline-flex">
                          <Shield className="w-3 h-3" />
                          Admin
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <Button
                  onClick={logout}
                  variant="outline"
                  className="w-full border-[#E74C3C]/30 text-[#E74C3C] hover:bg-[#E74C3C]/10"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign Out
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {authError && (
                  <div className="flex items-start gap-2 text-[#E74C3C] text-sm bg-[#E74C3C]/10 p-3 rounded-lg">
                    <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}
                {authSuccess && (
                  <div className="flex items-center gap-2 text-[#27AE60] text-sm bg-[#27AE60]/10 p-3 rounded-lg">
                    <Check className="w-4 h-4" />
                    <span>{authSuccess}</span>
                  </div>
                )}

                {/* OAuth Login */}
                <a
                  href={getOAuthUrl()}
                  className="flex items-center justify-center gap-2 w-full py-3 bg-[#E67E22] hover:bg-[#D35400] text-white font-semibold rounded-lg transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  Sign in with OAuth
                </a>

                <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-[#2C333A]" />
                  </div>
                  <div className="relative flex justify-center">
                    <span className="bg-[#14181C] px-3 text-xs text-[#5C636A]">or</span>
                  </div>
                </div>

                {/* Local Auth Tabs */}
                <Tabs defaultValue="login">
                  <TabsList className="w-full bg-[#1C2228]">
                    <TabsTrigger value="login" className="flex-1 data-[state=active]:bg-[#2C333A]">
                      <LogIn className="w-3.5 h-3.5 mr-1.5" />
                      Sign In
                    </TabsTrigger>
                    <TabsTrigger value="register" className="flex-1 data-[state=active]:bg-[#2C333A]">
                      <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                      Register
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="login">
                    <form onSubmit={handleLogin} className="space-y-3 mt-3">
                      <Input
                        value={loginUsername}
                        onChange={(e) => setLoginUsername(e.target.value)}
                        placeholder="Username"
                        className="bg-[#2C333A] border-[#3C434A] text-white placeholder:text-[#5C636A]"
                        required
                      />
                      <Input
                        type="password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Password"
                        className="bg-[#2C333A] border-[#3C434A] text-white placeholder:text-[#5C636A]"
                        required
                      />
                      <Button
                        type="submit"
                        disabled={loginMutation.isPending}
                        className="w-full bg-[#E67E22] hover:bg-[#D35400]"
                      >
                        {loginMutation.isPending ? "Signing in..." : "Sign In"}
                      </Button>
                    </form>
                  </TabsContent>

                  <TabsContent value="register">
                    <form onSubmit={handleRegister} className="space-y-3 mt-3">
                      <Input
                        value={regUsername}
                        onChange={(e) => setRegUsername(e.target.value)}
                        placeholder="Username"
                        className="bg-[#2C333A] border-[#3C434A] text-white placeholder:text-[#5C636A]"
                        required
                        minLength={3}
                      />
                      <Input
                        value={regDisplayName}
                        onChange={(e) => setRegDisplayName(e.target.value)}
                        placeholder="Display Name (optional)"
                        className="bg-[#2C333A] border-[#3C434A] text-white placeholder:text-[#5C636A]"
                      />
                      <Input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="Email"
                        className="bg-[#2C333A] border-[#3C434A] text-white placeholder:text-[#5C636A]"
                        required
                      />
                      <Input
                        type="password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Password (min 6 chars)"
                        className="bg-[#2C333A] border-[#3C434A] text-white placeholder:text-[#5C636A]"
                        required
                        minLength={6}
                      />
                      <Button
                        type="submit"
                        disabled={registerMutation.isPending}
                        className="w-full bg-[#E67E22] hover:bg-[#D35400]"
                      >
                        {registerMutation.isPending ? "Creating..." : "Create Account"}
                      </Button>
                    </form>
                  </TabsContent>
                </Tabs>
              </div>
            )}
          </TabsContent>

          {/* Contact Tab */}
          <TabsContent value="contact">
            {contactSent ? (
              <div className="game-card p-6 text-center">
                <Check className="w-10 h-10 text-[#27AE60] mx-auto mb-3" />
                <h3 className="text-lg font-semibold mb-1">Message Sent!</h3>
                <p className="text-sm text-[#8E9EAB] mb-4">
                  Thanks for reaching out. We will get back to you soon.
                </p>
                <Button
                  onClick={() => setContactSent(false)}
                  variant="outline"
                  className="border-[#3C434A] text-[#8E9EAB] hover:bg-[#2C333A] hover:text-white"
                >
                  Send Another
                </Button>
              </div>
            ) : (
              <form onSubmit={handleContact} className="space-y-4">
                <div className="game-card p-5">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-[#8E9EAB] mb-4 flex items-center gap-2">
                    <Mail className="w-4 h-4" />
                    Send us a Message
                  </h3>
                  <div className="space-y-3">
                    <Input
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Your name"
                      className="bg-[#2C333A] border-[#3C434A] text-white placeholder:text-[#5C636A]"
                      required
                    />
                    <Input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="Your email"
                      className="bg-[#2C333A] border-[#3C434A] text-white placeholder:text-[#5C636A]"
                      required
                    />
                    <textarea
                      value={contactContent}
                      onChange={(e) => setContactContent(e.target.value)}
                      placeholder="What's on your mind?"
                      rows={4}
                      className="w-full bg-[#2C333A] border border-[#3C434A] rounded-lg px-3 py-2 text-white placeholder:text-[#5C636A] focus:border-[#E67E22] focus:ring-1 focus:ring-[#E67E22] resize-none"
                      required
                    />
                    <Button
                      type="submit"
                      disabled={contactMutation.isPending}
                      className="w-full bg-[#E67E22] hover:bg-[#D35400]"
                    >
                      <Send className="w-4 h-4 mr-2" />
                      {contactMutation.isPending ? "Sending..." : "Send Message"}
                    </Button>
                  </div>
                </div>
              </form>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
