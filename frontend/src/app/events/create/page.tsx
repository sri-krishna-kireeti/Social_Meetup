"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiRequest } from "../../api";
import {
  ArrowLeft, Sparkles, MapPin, Calendar, Users,
  HelpCircle, Shield, Plus, Trash2, CheckCircle, Search, RefreshCw
} from "lucide-react";

export default function CreateEvent() {
  const router = useRouter();

  // Form Core State
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [activityType, setActivityType] = useState("Boardgames");
  const [customActivity, setCustomActivity] = useState("");
  const [locationName, setLocationName] = useState("");
  const [dateTime, setDateTime] = useState("");
  const [capacity, setCapacity] = useState(4);
  const [isApprovalRequired, setIsApprovalRequired] = useState(true);
  const [skillLevel, setSkillLevel] = useState("All");
  const [minTrust, setMinTrust] = useState(0.0);

  // Background coordinates (Default Gachibowli, Hyderabad)
  const [latitude, setLatitude] = useState<number | null>(17.4401);
  const [longitude, setLongitude] = useState<number | null>(78.3489);
  const [locationVerified, setLocationVerified] = useState(false);
  const [verifiedAddress, setVerifiedAddress] = useState("");

  // Custom Join Questions
  const [questions, setQuestions] = useState<string[]>([]);
  const [newQuestion, setNewQuestion] = useState("");

  // UI States
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Human-friendly date time preview state
  const [formattedDatePreview, setFormattedDatePreview] = useState("");

  // Parse and preview date-time selection dynamically
  useEffect(() => {
    if (dateTime) {
      try {
        const parsed = new Date(dateTime);
        if (!isNaN(parsed.getTime())) {
          const formatted = parsed.toLocaleDateString([], {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit"
          });
          setFormattedDatePreview(formatted);
        } else {
          setFormattedDatePreview("");
        }
      } catch {
        setFormattedDatePreview("");
      }
    } else {
      setFormattedDatePreview("");
    }
  }, [dateTime]);

  // Geocode address via OpenStreetMap Nominatim
  const handleVerifyLocation = async () => {
    if (!locationName.trim()) {
      setError("Please type a location name or address first.");
      return;
    }

    setVerifying(true);
    setError(null);
    setLocationVerified(false);
    setVerifiedAddress("");

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(locationName)}`,
        {
          headers: {
            "User-Agent": "GatherUp-Meetup-App"
          }
        }
      );

      if (!res.ok) throw new Error("Location verification service encountered an error.");

      const data = await res.json();
      if (data && data.length > 0) {
        const bestMatch = data[0];
        setLatitude(parseFloat(bestMatch.lat));
        setLongitude(parseFloat(bestMatch.lon));
        setLocationVerified(true);
        setVerifiedAddress(bestMatch.display_name);
        setSuccess(`Location successfully verified!`);
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError("Could not resolve this location. Try including a city, state, or distinct street address.");
      }
    } catch (err: any) {
      setError(err.message || "Failed to verify address.");
    } finally {
      setVerifying(false);
    }
  };

  const handleAddQuestion = () => {
    if (newQuestion.trim()) {
      setQuestions([...questions, newQuestion.trim()]);
      setNewQuestion("");
    }
  };

  const handleRemoveQuestion = (index: number) => {
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    // Enforce Location Verification Check
    if (!locationVerified || latitude === null || longitude === null) {
      setError("Please verify the meetup location before publishing (click the 'Verify Location' button).");
      setLoading(false);
      return;
    }

    try {
      const isoDateTime = new Date(dateTime).toISOString();

      const payload = {
        title,
        description,
        activity_type: activityType === "Other" ? customActivity : activityType,
        location_name: locationName,
        latitude,
        longitude,
        date_time: isoDateTime,
        capacity,
        is_approval_required: isApprovalRequired,
        skill_level: skillLevel,
        join_questions: questions.length > 0 ? questions : null,
        min_trust_requirement: minTrust
      };

      // Validation check for Other custom activity field
      if (activityType === "Other" && !customActivity.trim()) {
        throw new Error("Please specify the custom activity name.");
      }

      await apiRequest("/events", {
        method: "POST",
        body: JSON.stringify(payload)
      });

      setSuccess("Meetup published successfully! Redirecting...");
      setTimeout(() => {
        router.push("/events");
      }, 1500);
    } catch (err: any) {
      setError(err.message || "Failed to create event");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 bg-slate-950 text-slate-100 min-h-screen font-sans flex flex-col justify-start items-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-xl space-y-6">
        {/* Navigation / Title */}
        <div className="flex items-center gap-4">
          <Link
            href="/events"
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-black text-slate-100 tracking-tight">Host a New Meetup</h1>
            <p className="text-xs text-slate-400">Design a small activity-focused gathering.</p>
          </div>
        </div>

        {/* Status Messages */}
        {error && (
          <div className="p-4 rounded-xl border border-red-500/20 bg-red-500/10 text-red-400 text-sm">
            {error}
          </div>
        )}
        {success && (
          <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400 text-sm flex items-center gap-2">
            <CheckCircle className="w-5 h-5 flex-shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Form Container */}
        <form onSubmit={handleSubmit} className="backdrop-blur-xl bg-slate-900/40 border border-slate-900 rounded-2xl p-6 shadow-xl space-y-6">

          {/* Step 1: Base Info */}
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-900 pb-2">
              <Sparkles className="w-4 h-4" /> 1. Meetup Core Details
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Meetup Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Friendly Board Games & Coffee"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Description / Instructions</label>
              <textarea
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Meetup instructions (e.g., We'll meet at table 3. Coffee is self-pay.)"
                className="w-full h-24 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Activity Type</label>
                <select
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-indigo-500 text-slate-300"
                >
                  <option value="Tennis">Tennis</option>
                  <option value="Hiking">Hiking</option>
                  <option value="Boardgames">Boardgames</option>
                  <option value="Coffee">Coffee</option>
                  <option value="Reading">Reading</option>
                  <option value="Running">Running</option>
                  <option value="Other">Other (Specify below)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Required Skill Level</label>
                <select
                  value={skillLevel}
                  onChange={(e) => setSkillLevel(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-indigo-500 text-slate-300"
                >
                  <option value="All">All / Open</option>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
            </div>

            {/* Specify custom other activity input */}
            {activityType === "Other" && (
              <div className="animate-fadeIn">
                <label className="block text-xs font-semibold text-indigo-400 mb-1">Specify Custom Activity Name</label>
                <input
                  type="text"
                  required
                  value={customActivity}
                  onChange={(e) => setCustomActivity(e.target.value)}
                  placeholder="e.g. Kite Flying, Poker, Football..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            )}
          </div>

          {/* Step 2: Location & Time */}
          <div className="space-y-4 pt-4 border-t border-slate-900">
            <h2 className="text-sm font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-900 pb-2">
              <MapPin className="w-4 h-4" /> 2. Location & Schedule
            </h2>

            {/* Address Search / Geocode verification */}
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Location Address / Landmark</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    required
                    value={locationName}
                    onChange={(e) => {
                      setLocationName(e.target.value);
                      setLocationVerified(false); // require re-verification on edits
                    }}
                    placeholder="e.g. Gachibowli, Hyderabad or Indiranagar, Bengaluru"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                  {locationVerified && (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xxs font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                      Verified
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleVerifyLocation}
                  disabled={verifying}
                  className="px-4 py-2.5 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border border-indigo-500/20 hover:border-indigo-500/40 rounded-xl text-xs font-bold transition-all flex items-center gap-1"
                >
                  {verifying ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />} Verify Location
                </button>
              </div>

              {/* Verified Address Snippet */}
              {locationVerified && verifiedAddress && (
                <p className="text-[10px] text-slate-400 bg-slate-950/60 p-2 border border-slate-900/60 rounded-lg mt-2 leading-relaxed">
                  🗺️ Resolved address: <span className="text-slate-300 font-semibold">{verifiedAddress}</span>
                </p>
              )}

              {/* Indian Presets (Hyderabad prioritized) */}
              <div className="flex flex-wrap gap-1.5 pt-2 text-[10px] font-bold">
                <span className="text-slate-500 self-center">Presets:</span>
                <button
                  type="button"
                  onClick={() => { setLocationName("Gachibowli, Hyderabad"); setLatitude(17.4401); setLongitude(78.3489); setLocationVerified(true); setVerifiedAddress("Gachibowli, Hyderabad, Telangana, India"); }}
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-450 hover:text-slate-200 hover:border-slate-700 transition-all cursor-pointer"
                >
                  Hyderabad (Gachibowli)
                </button>
                <button
                  type="button"
                  onClick={() => { setLocationName("Jubilee Hills, Hyderabad"); setLatitude(17.4325); setLongitude(78.4071); setLocationVerified(true); setVerifiedAddress("Jubilee Hills, Hyderabad, Telangana, India"); }}
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-450 hover:text-slate-200 hover:border-slate-700 transition-all cursor-pointer"
                >
                  Hyderabad (Jubilee Hills)
                </button>
                <button
                  type="button"
                  onClick={() => { setLocationName("Indiranagar, Bengaluru"); setLatitude(12.9719); setLongitude(77.6412); setLocationVerified(true); setVerifiedAddress("Indiranagar, Bengaluru, Karnataka, India"); }}
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-450 hover:text-slate-200 hover:border-slate-700 transition-all cursor-pointer"
                >
                  Bengaluru
                </button>
              </div>
            </div>

            {/* Date time & Capacity */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Meetup Date & Time</label>
                <input
                  type="datetime-local"
                  required
                  value={dateTime}
                  onChange={(e) => setDateTime(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 text-slate-300"
                />
                {/* Readable Parsed Date Preview */}
                {formattedDatePreview && (
                  <p className="text-[10px] text-indigo-400 font-semibold mt-1.5 animate-fadeIn">
                    🗓️ {formattedDatePreview}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Maximum Capacity</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="2"
                    max="10"
                    required
                    value={capacity}
                    onChange={(e) => setCapacity(parseInt(e.target.value))}
                    className="w-20 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-center text-sm focus:outline-none focus:border-indigo-500 text-slate-300"
                  />
                  <span className="text-xxs text-slate-500 uppercase font-semibold">Attendees max</span>
                </div>
              </div>
            </div>
          </div>

          {/* Step 3: Rules & Trust parameters */}
          <div className="space-y-4 pt-4 border-t border-slate-900">
            <h2 className="text-sm font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-900 pb-2">
              <Shield className="w-4 h-4" /> 3. Attendance Controls
            </h2>

            <div className="space-y-3">
              <div className="flex items-center justify-between bg-slate-950/40 p-3 rounded-xl border border-slate-800/80">
                <div>
                  <label className="block text-xs font-bold text-slate-300">Require Host Approval</label>
                  <span className="text-xxs text-slate-500">Enable to review profiles before users join.</span>
                </div>
                <input
                  type="checkbox"
                  checked={isApprovalRequired}
                  onChange={(e) => setIsApprovalRequired(e.target.checked)}
                  className="w-5 h-5 rounded border-slate-800 bg-slate-950 text-indigo-500 focus:ring-0"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Minimum Trust Score (0.0 to 5.0)</label>
                <div className="flex items-center gap-4">
                  <input
                    type="range"
                    min="0"
                    max="5"
                    step="0.5"
                    value={minTrust}
                    onChange={(e) => setMinTrust(parseFloat(e.target.value))}
                    className="flex-1 h-1.5 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                  <span className="text-xs font-mono font-bold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded">
                    {minTrust.toFixed(1)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Step 4: Onboarding Questions */}
          <div className="space-y-4 pt-4 border-t border-slate-900">
            <h2 className="text-sm font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-900 pb-2">
              <HelpCircle className="w-4 h-4" /> 4. Onboarding Registration Questions
            </h2>
            <p className="text-xxs text-slate-500">
              Users are always asked &quot;Why do you want to join?&quot;. You can add additional questions to check ratings, rackets, or game collections.
            </p>

            <div className="space-y-2">
              {questions.map((q, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 bg-slate-950 rounded-xl border border-slate-800">
                  <span className="text-xs font-semibold text-slate-300">{q}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveQuestion(idx)}
                    className="p-1 text-slate-500 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="Add question (e.g. Do you have a car?)"
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-xs focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddQuestion}
                className="px-3 py-2 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 hover:bg-indigo-500/20 rounded-xl text-xs font-bold transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-bold text-sm shadow-lg shadow-indigo-500/20 transition-all hover:scale-[1.02] mt-4"
          >
            {loading ? "Publishing Meetup..." : "Publish Meetup to Discovery Feed"}
          </button>
        </form>
      </div>
    </div>
  );
}
