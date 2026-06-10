"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiRequest, setToken, getToken, removeToken } from "./api";
import { User, LogIn, ArrowRight, CheckCircle2, UserCheck, ShieldAlert, Sparkles, Phone, Mail } from "lucide-react";

export default function Home() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Auth Tab: 'login' | 'signup'
  const [tab, setTab] = useState<"login" | "signup">("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form States
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");

  // Profile State
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [interests, setInterests] = useState("");
  const [instagram, setInstagram] = useState("");
  const [twitter, setTwitter] = useState("");

  // Verification states
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpCode, setOtpCode] = useState("123456");
  const [verifyType, setVerifyType] = useState<"email" | "mobile">("email");

  useEffect(() => {
    if (searchParams.get("expired")) {
      setError("Session expired. Please log in again.");
    }
    fetchUser();
  }, [searchParams]);

  const fetchUser = async () => {
    const token = getToken();
    if (!token) return;
    try {
      const user = await apiRequest("/users/me");
      setCurrentUser(user);

      // Auto-redirect if verified
      if (user.is_email_verified && user.is_mobile_verified) {
        router.push("/events");
        return;
      }

      if (user.profile) {
        setFullName(user.profile.full_name || "");
        setBio(user.profile.bio || "");
        setInterests(user.profile.interests?.join(", ") || "");
        setInstagram(user.profile.instagram_handle || "");
        setTwitter(user.profile.twitter_handle || "");
      }
    } catch (err: any) {
      removeToken();
      setCurrentUser(null);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      if (tab === "signup") {
        await apiRequest("/auth/signup", {
          method: "POST",
          body: JSON.stringify({ email, mobile, password }),
        });
        setSuccess("Account created successfully! Please log in.");
        setTab("login");
        setPassword("");
      } else {
        const res = await apiRequest("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        setToken(res.access_token);
        setSuccess("Logged in successfully!");
        await fetchUser();
      }
    } catch (err: any) {
      setError(err.message || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const interestList = interests
        .split(",")
        .map((i) => i.trim())
        .filter((i) => i.length > 0);

      const res = await apiRequest("/users/me/profile", {
        method: "PUT",
        body: JSON.stringify({
          full_name: fullName,
          bio: bio,
          interests: interestList,
          instagram_handle: instagram,
          twitter_handle: twitter,
        }),
      });
      setSuccess("Profile updated successfully!");
      await fetchUser();
    } catch (err: any) {
      setError(err.message || "Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  const triggerVerification = (type: "email" | "mobile") => {
    setVerifyType(type);
    setOtpCode("123456");
    setShowOtpModal(true);
  };

  const handleVerify = async () => {
    setLoading(true);
    setError(null);
    try {
      if (verifyType === "email") {
        await apiRequest(`/auth/verify-email?code=${otpCode}`, { method: "POST" });
        setSuccess("Email verified successfully!");
      } else {
        await apiRequest(`/auth/verify-otp?otp=${otpCode}`, { method: "POST" });
        setSuccess("Mobile number verified successfully!");
      }
      setShowOtpModal(false);
      await fetchUser();
    } catch (err: any) {
      setError(err.message || "Verification failed");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    removeToken();
    setCurrentUser(null);
    setSuccess("Logged out successfully");
  };

  const allVerified = currentUser?.is_email_verified && currentUser?.is_mobile_verified;

  return (
    <div className="flex-1 bg-gradient-to-br from-slate-950 via-slate-900 to-zinc-950 text-white min-h-screen font-sans flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8">
      {/* Background Micro-Animations */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0 opacity-20">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-violet-600 rounded-full blur-3xl animate-pulse delay-700"></div>
      </div>

      <div className="w-full max-w-md space-y-8 z-10">
        {/* Title / Logo */}
        <div className="text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-indigo-500/30 bg-indigo-500/10 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5" /> Trust-Based Real-World Meetups
          </div>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            GatherUp
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Form high-trust offline connections starting with small-scale events.
          </p>
        </div>

        {/* Status Messages */}
        {error && (
          <div className="p-4 rounded-xl border border-red-500/20 bg-red-500/10 text-red-400 text-sm flex items-start gap-2 animate-bounce">
            <ShieldAlert className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400 text-sm flex items-start gap-2">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <span>{success}</span>
          </div>
        )}

        {/* 1. AUTHENTICATED STATE */}
        {currentUser ? (
          <div className="backdrop-blur-xl bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs text-indigo-400 font-semibold uppercase tracking-wider">Account Context</p>
                <h2 className="text-lg font-bold text-slate-100 truncate max-w-[200px]">
                  {currentUser.profile?.full_name || currentUser.email}
                </h2>
              </div>
              <button
                onClick={handleLogout}
                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800/50 hover:bg-slate-800 text-slate-300 text-xs font-medium transition-all"
              >
                Log Out
              </button>
            </div>

            {/* Verification Checklist */}
            <div className="space-y-3 p-4 rounded-xl bg-slate-950/40 border border-slate-800/60">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-indigo-400" /> Onboarding Checklist
              </h3>

              <div className="flex items-center justify-between py-1">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-slate-400" />
                  <span className="text-sm font-medium">Email Verification</span>
                </div>
                {currentUser.is_email_verified ? (
                  <span className="text-xs font-semibold px-2 py-1 rounded bg-emerald-500/10 text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                  </span>
                ) : (
                  <button
                    onClick={() => triggerVerification("email")}
                    className="text-xs font-bold text-indigo-400 hover:text-indigo-300 underline"
                  >
                    Verify Email (Mock)
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between py-1">
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-slate-400" />
                  <span className="text-sm font-medium">Mobile OTP Verification</span>
                </div>
                {currentUser.is_mobile_verified ? (
                  <span className="text-xs font-semibold px-2 py-1 rounded bg-emerald-500/10 text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                  </span>
                ) : (
                  <button
                    onClick={() => triggerVerification("mobile")}
                    className="text-xs font-bold text-indigo-400 hover:text-indigo-300 underline"
                  >
                    Verify Mobile (Mock)
                  </button>
                )}
              </div>

              {!allVerified && (
                <p className="text-xs text-yellow-400/80 mt-2 bg-yellow-500/5 p-2 rounded border border-yellow-500/10">
                  ⚠️ Complete both verification checks to be eligible to discover, request, and host meetups.
                </p>
              )}
            </div>

            {/* Dashboard Navigation */}
            {allVerified && (
              <button
                onClick={() => router.push("/events")}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-bold text-sm shadow-lg shadow-indigo-500/20 transition-all hover:scale-[1.02]"
              >
                Go to Events Dashboard <ArrowRight className="w-4 h-4" />
              </button>
            )}

            {/* Profile Completion Form */}
            <form onSubmit={handleUpdateProfile} className="space-y-4 pt-4 border-t border-slate-800">
              <h3 className="text-sm font-bold text-slate-300">Complete/Edit Your Profile</h3>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Doe"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Bio</label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell us about yourself (e.g. passionate hiker, board game collector...)"
                  className="w-full h-20 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-indigo-500 transition-colors resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Interests (Comma separated)</label>
                <input
                  type="text"
                  value={interests}
                  onChange={(e) => setInterests(e.target.value)}
                  placeholder="Hiking, Board Games, Tennis, Coffee"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Instagram Handle</label>
                  <input
                    type="text"
                    value={instagram}
                    onChange={(e) => setInstagram(e.target.value)}
                    placeholder="instagram_user"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Twitter Handle</label>
                  <input
                    type="text"
                    value={twitter}
                    onChange={(e) => setTwitter(e.target.value)}
                    placeholder="twitter_user"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm transition-colors"
              >
                {loading ? "Saving..." : "Save Profile Details"}
              </button>
            </form>
          </div>
        ) : (
          /* 2. AUTHENTICATION FORMS */
          <div className="backdrop-blur-xl bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-6">
            {/* Tabs */}
            <div className="flex border-b border-slate-800 pb-1">
              <button
                onClick={() => setTab("login")}
                className={`flex-1 pb-3 text-sm font-bold border-b-2 transition-all ${
                  tab === "login"
                    ? "border-indigo-500 text-white"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                Sign In
              </button>
              <button
                onClick={() => setTab("signup")}
                className={`flex-1 pb-3 text-sm font-bold border-b-2 transition-all ${
                  tab === "signup"
                    ? "border-indigo-500 text-white"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={handleAuth} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              {tab === "signup" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Mobile Number (with country code)</label>
                  <input
                    type="text"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="+15551234567"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-sm shadow-lg shadow-indigo-500/20 transition-all"
              >
                {loading ? "Processing..." : tab === "login" ? "Sign In" : "Register Account"}{" "}
                <LogIn className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* 3. VERIFICATION MODAL */}
      {showOtpModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="text-center">
              <h3 className="text-lg font-bold text-white uppercase tracking-wider">
                Mock {verifyType === "email" ? "Email" : "OTP"} Verification
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Enter code to verify your credentials. In development, any 6-digit code is accepted.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Verification Code</label>
              <input
                type="text"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="123456"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-center text-xl font-bold tracking-widest focus:outline-none focus:border-indigo-500 transition-colors text-indigo-400"
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowOtpModal(false)}
                className="flex-1 py-2 text-xs font-semibold border border-slate-700 bg-slate-800 text-slate-300 rounded-xl hover:bg-slate-750 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleVerify}
                disabled={loading}
                className="flex-1 py-2 text-xs font-semibold bg-indigo-500 text-white rounded-xl hover:bg-indigo-600 transition-colors"
              >
                {loading ? "Verifying..." : "Submit Verification"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
