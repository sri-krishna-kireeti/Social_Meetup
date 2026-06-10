"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiRequest, removeToken } from "../api";
import {
  Plus, Search, MapPin, Calendar, Users, SlidersHorizontal,
  ChevronRight, RefreshCw, Compass, ShieldAlert, CheckCircle2,
  Map, Sparkles, LogOut, UserCheck
} from "lucide-react";

export default function EventsDashboard() {
  const router = useRouter();

  // Hyderabad Prioritization Defaults (Gachibowli, Hyderabad)
  const [latitude, setLatitude] = useState(17.4401);
  const [longitude, setLongitude] = useState(78.3489);
  const [locationName, setLocationName] = useState("Gachibowli, Hyderabad");
  const [locationQuery, setLocationQuery] = useState("Gachibowli, Hyderabad");
  const [radius, setRadius] = useState(10.0);

  // Filters
  const [activityType, setActivityType] = useState("");
  const [customActivitySearch, setCustomActivitySearch] = useState("");
  const [skillLevel, setSkillLevel] = useState("");
  const [hasSlots, setHasSlots] = useState(false);
  const [timeStart, setTimeStart] = useState("");

  // UI States
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Search Filters hidden by default based on feedback
  const [showFilters, setShowFilters] = useState(false);

  // Profile Drawer State
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [showProfileDrawer, setShowProfileDrawer] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileBio, setProfileBio] = useState("");
  const [profileInterests, setProfileInterests] = useState("");
  const [profileInstagram, setProfileInstagram] = useState("");
  const [profileTwitter, setProfileTwitter] = useState("");
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    fetchCurrentUser();
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [latitude, longitude, radius, activityType, skillLevel, hasSlots, timeStart]);

  const fetchCurrentUser = async () => {
    try {
      const user = await apiRequest("/users/me");
      setCurrentUser(user);
      if (user.profile) {
        setProfileName(user.profile.full_name || "");
        setProfileBio(user.profile.bio || "");
        setProfileInterests(user.profile.interests?.join(", ") || "");
        setProfileInstagram(user.profile.instagram_handle || "");
        setProfileTwitter(user.profile.twitter_handle || "");
      }
    } catch (err) {
      router.push("/");
    }
  };

  const fetchEvents = async () => {
    setLoading(true);
    setError(null);
    try {
      let query = `/events?latitude=${latitude}&longitude=${longitude}&radius_km=${radius}`;

      if (activityType === "Other" && customActivitySearch) {
        query += `&activity_type=${encodeURIComponent(customActivitySearch)}`;
      } else if (activityType && activityType !== "Other") {
        query += `&activity_type=${encodeURIComponent(activityType)}`;
      }

      if (skillLevel) query += `&skill_level=${encodeURIComponent(skillLevel)}`;
      if (hasSlots) query += `&has_available_slots=true`;
      if (timeStart) query += `&time_start=${new Date(timeStart).toISOString()}`;

      const res = await apiRequest(query);

      let filtered = res;
      if (activityType === "Other" && !customActivitySearch) {
        const mainPresets = ["tennis", "hiking", "boardgames", "coffee", "reading", "running"];
        filtered = res.filter((e: any) => !mainPresets.includes(e.activity_type.toLowerCase()));
      }

      setEvents(filtered);
    } catch (err: any) {
      setError(err.message || "Failed to fetch events");
    } finally {
      setLoading(false);
    }
  };

  // Location Geocoder (Nominatim)
  const handleLocationSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locationQuery.trim()) return;

    setGeocoding(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(locationQuery)}`,
        { headers: { "User-Agent": "GatherUp-Meetup-App" } }
      );

      if (!res.ok) throw new Error("Location lookup error.");

      const data = await res.json();
      if (data && data.length > 0) {
        const bestMatch = data[0];
        setLatitude(parseFloat(bestMatch.lat));
        setLongitude(parseFloat(bestMatch.lon));
        setLocationName(bestMatch.display_name);
        setSuccess(`Located: ${bestMatch.display_name.split(",")[0]}`);

        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError("Location not found. Try searching for a specific area, city, or pincode in India.");
      }
    } catch (err: any) {
      setError(err.message || "Failed to search location.");
    } finally {
      setGeocoding(false);
    }
  };

  const handleGetCurrentLocation = () => {
    if (navigator.geolocation) {
      setGeocoding(true);
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;
          setLatitude(lat);
          setLongitude(lon);

          try {
            const res = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`,
              { headers: { "User-Agent": "GatherUp-Meetup-App" } }
            );
            const data = await res.json();
            if (data && data.display_name) {
              setLocationName(data.display_name);
              setLocationQuery(data.display_name);
            } else {
              setLocationName("My GPS Location");
            }
          } catch {
            setLocationName("My GPS Location");
          }
          setGeocoding(false);
        },
        () => {
          setError("GPS access denied. Type your location (e.g. Hyderabad) in the search box.");
          setGeocoding(false);
        }
      );
    } else {
      setError("Browser location search is not supported.");
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileLoading(true);
    setProfileError(null);
    setProfileSuccess(false);
    try {
      const interestList = profileInterests
        .split(",")
        .map((i) => i.trim())
        .filter((i) => i.length > 0);

      await apiRequest("/users/me/profile", {
        method: "PUT",
        body: JSON.stringify({
          full_name: profileName,
          bio: profileBio,
          interests: interestList,
          instagram_handle: profileInstagram,
          twitter_handle: profileTwitter,
        }),
      });
      setProfileSuccess(true);
      await fetchCurrentUser();
      setTimeout(() => {
        setProfileSuccess(false);
        setShowProfileDrawer(false);
      }, 1500);
    } catch (err: any) {
      setProfileError(err.message || "Failed to update profile details");
    } finally {
      setProfileLoading(false);
    }
  };

  const handleLogout = () => {
    removeToken();
    router.push("/");
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-950 text-slate-100 min-h-screen">

      {/* Header */}
      <header className="border-b border-slate-900 bg-slate-900/40 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-2xl font-black bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
              GatherUp
            </Link>
            <span className="hidden sm:inline-flex text-[10px] px-2 py-0.5 rounded-full bg-slate-800 border border-slate-800 text-indigo-400 font-semibold items-center gap-1">
              <Compass className="w-3 h-3" /> Discover Meetups
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Profile Avatar Button (Top Right Header) */}
            <button
              onClick={() => setShowProfileDrawer(true)}
              className="w-9 h-9 rounded-full bg-slate-900 border border-slate-800 hover:border-indigo-500 text-indigo-400 font-black text-sm flex items-center justify-center transition-all cursor-pointer"
              title="Profile Settings"
            >
              {profileName ? profileName.charAt(0).toUpperCase() : (currentUser?.email?.charAt(0).toUpperCase() || "U")}
            </button>

            <Link
              href="/events/create"
              className="flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl shadow-lg shadow-indigo-500/20 transition-all hover:scale-[1.02]"
            >
              <Plus className="w-4 h-4" /> Host Event
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-6">

        {/* Alerts */}
        {error && (
          <div className="p-4 rounded-xl border border-red-500/20 bg-red-500/10 text-red-400 text-sm flex items-start gap-2">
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

        {/* Location Search Bar Section (Google Maps Style Address Search) */}
        <div className="backdrop-blur-xl bg-slate-900/40 border border-slate-900 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
          <form onSubmit={handleLocationSearch} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
                placeholder="Search location (e.g. Gachibowli, Hyderabad or Indiranagar, Bengaluru...)"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-indigo-500 transition-colors"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={geocoding}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-6 py-3 bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-xs sm:text-sm rounded-xl transition-all"
              >
                {geocoding ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Search
              </button>
              <button
                type="button"
                onClick={handleGetCurrentLocation}
                title="Use GPS"
                className="px-3.5 py-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition-colors"
              >
                <Compass className="w-4.5 h-4.5" />
              </button>
            </div>
          </form>

          {/* Active location tag */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xxs sm:text-xs text-slate-400 bg-slate-950/40 p-3 rounded-xl border border-slate-900/60">
            <div className="flex items-center gap-2">
              <Map className="w-4 h-4 text-indigo-400" />
              <span>Events around: <strong className="text-slate-200">{locationName.split(",")[0]}</strong></span>
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-1 font-bold text-indigo-400 hover:text-indigo-300 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /> {showFilters ? "Collapse Filters" : "Show Filters"}
            </button>
          </div>
        </div>

        {/* Collapsible search filters panel (Starts closed) */}
        {showFilters && (
          <div className="backdrop-blur-xl bg-slate-900/40 border border-slate-900 rounded-2xl p-6 shadow-xl grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs animate-fadeIn">

            {/* Radius */}
            <div>
              <label className="block text-slate-400 font-bold mb-1.5">Radius ({radius} km)</label>
              <input
                type="range"
                min="1"
                max="50"
                value={radius}
                onChange={(e) => setRadius(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />
            </div>

            {/* Activity Selection */}
            <div>
              <label className="block text-slate-400 font-bold mb-1.5">Activity Type</label>
              <select
                value={activityType}
                onChange={(e) => {
                  setActivityType(e.target.value);
                  if (e.target.value !== "Other") setCustomActivitySearch("");
                }}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 text-slate-300"
              >
                <option value="">All Activities</option>
                <option value="Tennis">Tennis</option>
                <option value="Hiking">Hiking</option>
                <option value="Boardgames">Boardgames</option>
                <option value="Coffee">Coffee</option>
                <option value="Reading">Reading</option>
                <option value="Running">Running</option>
                <option value="Other">Other (Specify below)</option>
              </select>
            </div>

            {/* Skill level */}
            <div>
              <label className="block text-slate-400 font-bold mb-1.5">Skill level</label>
              <select
                value={skillLevel}
                onChange={(e) => setSkillLevel(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 text-slate-300"
              >
                <option value="">Any Level</option>
                <option value="All">All Levels</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

            {/* Date time start */}
            <div>
              <label className="block text-slate-400 font-bold mb-1.5">Starts After</label>
              <input
                type="datetime-local"
                value={timeStart}
                onChange={(e) => setTimeStart(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 text-slate-300"
              />
            </div>

            {/* Checkbox slots */}
            <div className="flex items-center gap-2 sm:col-span-2 pt-2 sm:pt-6">
              <input
                type="checkbox"
                id="slots-check"
                checked={hasSlots}
                onChange={(e) => setHasSlots(e.target.checked)}
                className="w-4 h-4 rounded border-slate-800 bg-slate-950 text-indigo-500 focus:ring-0"
              />
              <label htmlFor="slots-check" className="text-slate-300 font-semibold cursor-pointer select-none">
                Show only events with available slots
              </label>
            </div>

            {/* Custom activity text input (if activity type is "Other") */}
            {activityType === "Other" && (
              <div className="sm:col-span-3 pt-2">
                <label className="block text-indigo-400 font-bold mb-1">Specify Custom Activity Search</label>
                <input
                  type="text"
                  value={customActivitySearch}
                  onChange={(e) => setCustomActivitySearch(e.target.value)}
                  placeholder="e.g. Football, Cricket, Poker..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-xs focus:outline-none focus:border-indigo-500"
                />
              </div>
            )}
          </div>
        )}

        {/* Indian presets (Hyderabad Prioritized) */}
        <div className="flex flex-wrap gap-1.5 justify-start text-[10px] font-bold">
          <span className="text-slate-500 self-center mr-1">Hub Presets:</span>
          <button
            onClick={() => { setLatitude(17.4401); setLongitude(78.3489); setLocationName("Gachibowli, Hyderabad"); setLocationQuery("Gachibowli, Hyderabad"); }}
            className={`px-3 py-1.5 rounded-full border transition-all ${locationName.includes("Gachibowli") ? "bg-indigo-500/20 border-indigo-500/40 text-indigo-300" : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-750"}`}
          >
            Hyderabad (Gachibowli)
          </button>
          <button
            onClick={() => { setLatitude(17.4325); setLongitude(78.4071); setLocationName("Jubilee Hills, Hyderabad"); setLocationQuery("Jubilee Hills, Hyderabad"); }}
            className={`px-3 py-1.5 rounded-full border transition-all ${locationName.includes("Jubilee") ? "bg-indigo-500/20 border-indigo-500/40 text-indigo-300" : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-750"}`}
          >
            Hyderabad (Jubilee Hills)
          </button>
          <button
            onClick={() => { setLatitude(12.9719); setLongitude(77.6412); setLocationName("Indiranagar, Bengaluru"); setLocationQuery("Indiranagar, Bengaluru"); }}
            className={`px-3 py-1.5 rounded-full border transition-all ${locationName.includes("Indiranagar") ? "bg-indigo-500/20 border-indigo-500/40 text-indigo-300" : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-750"}`}
          >
            Bengaluru
          </button>
          <button
            onClick={() => { setLatitude(28.6304); setLongitude(77.2177); setLocationName("Connaught Place, New Delhi"); setLocationQuery("Connaught Place, New Delhi"); }}
            className={`px-3 py-1.5 rounded-full border transition-all ${locationName.includes("Connaught") ? "bg-indigo-500/20 border-indigo-500/40 text-indigo-300" : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-750"}`}
          >
            New Delhi
          </button>
          <button
            onClick={() => { setLatitude(18.9414); setLongitude(72.8229); setLocationName("Marine Drive, Mumbai"); setLocationQuery("Marine Drive, Mumbai"); }}
            className={`px-3 py-1.5 rounded-full border transition-all ${locationName.includes("Marine") ? "bg-indigo-500/20 border-indigo-500/40 text-indigo-300" : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-750"}`}
          >
            Mumbai
          </button>
        </div>

        {/* Meetups Feed */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-900 pb-3">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-400" /> Meetups Around Me ({events.length})
            </h3>
            {loading && <RefreshCw className="w-4 h-4 animate-spin text-indigo-400" />}
          </div>

          {events.length === 0 && !loading && (
            <div className="text-center py-16 px-4 border border-dashed border-slate-800 rounded-2xl">
              <Compass className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p className="text-sm text-slate-400 font-bold">No meetups found within {radius} km</p>
              <p className="text-xs text-slate-500 mt-1">Try expanding your search radius, selecting a different location, or adjusting filters.</p>
            </div>
          )}

          {/* Responsive Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {events.map((evt) => (
              <div
                key={evt.id}
                onClick={() => router.push(`/events/${evt.id}`)}
                className="group relative backdrop-blur-md bg-slate-900/30 border border-slate-900 hover:border-slate-850 rounded-2xl p-5 shadow-lg cursor-pointer transition-all hover:scale-[1.01] hover:shadow-indigo-500/5 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-bold uppercase tracking-wider">
                      {evt.activity_type}
                    </span>
                    {evt.distance !== null && (
                      <span className="text-[10px] font-bold text-indigo-400 bg-indigo-500/5 px-2 py-0.5 rounded border border-indigo-500/10">
                        {evt.distance.toFixed(1)} km away
                      </span>
                    )}
                  </div>

                  <div>
                    <h4 className="font-bold text-sm sm:text-base text-slate-100 group-hover:text-indigo-400 transition-colors">
                      {evt.title}
                    </h4>
                    <p className="text-xs text-slate-450 mt-1.5 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-500" /> {evt.location_name}
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-900/60 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    {new Date(evt.date_time).toLocaleDateString([], { month: "short", day: "numeric" })} at{" "}
                    {new Date(evt.date_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>

                  <span className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-slate-500" />
                    {evt.approved_participants_count} / {evt.capacity}
                  </span>
                </div>

                <div className="absolute right-4 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block">
                  <ChevronRight className="w-5 h-5 text-indigo-400" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* 5. SLIDING PROFILE DRAWER */}
      {showProfileDrawer && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex justify-end">
          <div className="w-full max-w-md bg-slate-900 border-l border-slate-800 h-full p-6 overflow-y-auto space-y-6 flex flex-col justify-between">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-slate-850 pb-4">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-1.5">
                    <UserCheck className="w-5 h-5 text-indigo-400" /> My Profile settings
                  </h3>
                  <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Configure your profile details</p>
                </div>
                <button
                  onClick={() => setShowProfileDrawer(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-950 hover:bg-slate-900 text-slate-400 hover:text-white text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>

              {profileError && (
                <div className="p-3.5 rounded-xl border border-red-500/20 bg-red-500/10 text-red-400 text-xs">
                  {profileError}
                </div>
              )}

              {profileSuccess && (
                <div className="p-3.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400 text-xs flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 animate-bounce" /> Profile saved successfully!
                </div>
              )}

              <form onSubmit={handleUpdateProfile} className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-400 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-slate-200 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-400 mb-1">Bio</label>
                  <textarea
                    value={profileBio}
                    onChange={(e) => setProfileBio(e.target.value)}
                    placeholder="Short bio..."
                    className="w-full h-20 bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-slate-200 focus:outline-none resize-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-400 mb-1">Interests (Comma separated)</label>
                  <input
                    type="text"
                    value={profileInterests}
                    onChange={(e) => setProfileInterests(e.target.value)}
                    placeholder="Hiking, Board Games, Cricket"
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-slate-200 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-400 mb-1">Instagram</label>
                    <input
                      type="text"
                      value={profileInstagram}
                      onChange={(e) => setProfileInstagram(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-855 rounded-xl px-4 py-2.5 text-slate-200 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-400 mb-1">Twitter</label>
                    <input
                      type="text"
                      value={profileTwitter}
                      onChange={(e) => setProfileTwitter(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-855 rounded-xl px-4 py-2.5 text-slate-200 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={profileLoading}
                  className="w-full py-3 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold transition-all shadow-lg shadow-indigo-500/10 cursor-pointer"
                >
                  {profileLoading ? "Saving..." : "Save Settings"}
                </button>
              </form>
            </div>

            {/* Logout control bottom of drawer */}
            <div className="border-t border-slate-850 pt-4 flex flex-col gap-2">
              <div className="bg-slate-950/40 p-3 rounded-xl border border-slate-850/60 flex items-center justify-between text-xxs">
                <span className="text-slate-400 truncate max-w-[150px]">{currentUser?.email}</span>
                <span className="text-[9px] font-bold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded uppercase">Verified</span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full py-2.5 rounded-xl border border-red-500/20 bg-red-500/5 hover:bg-red-500/10 text-red-400 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out from Account
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
