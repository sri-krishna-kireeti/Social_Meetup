"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiRequest } from "../../api";
import {
  ArrowLeft, Calendar, MapPin, Users, Shield, MessageSquare,
  CheckCircle, Clock, AlertTriangle, Compass, Check, X, ShieldCheck
} from "lucide-react";

export default function EventDetail() {
  const params = useParams();
  const router = useRouter();
  const eventId = params.id as string;

  // State
  const [event, setEvent] = useState<any>(null);
  const [participationStatus, setParticipationStatus] = useState<string | null>(null);
  const [participants, setParticipants] = useState<any[]>([]);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Join Form State
  const [whyJoin, setWhyJoin] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchData();
  }, [eventId]);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest(`/events/${eventId}`);
      setEvent(res.event);
      setParticipationStatus(res.user_participation_status);

      const parts = await apiRequest(`/events/${eventId}/participants`);
      setParticipants(parts);

      if (res.user_participation_status === "host") {
        const reqs = await apiRequest(`/events/${eventId}/requests`);
        setPendingRequests(reqs);
      }
    } catch (err: any) {
      setError(err.message || "Failed to load meetup details");
    } finally {
      setLoading(false);
    }
  };

  const handleJoinAnswerChange = (question: string, value: string) => {
    setAnswers({
      ...answers,
      [question]: value
    });
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const joinPayload = {
        join_answers: {
          why_join: whyJoin,
          ...answers
        }
      };

      await apiRequest(`/events/${eventId}/join`, {
        method: "POST",
        body: JSON.stringify(joinPayload)
      });

      setSuccess("Join request submitted successfully!");
      await fetchData();
    } catch (err: any) {
      setError(err.message || "Failed to submit request");
    } finally {
      setLoading(false);
    }
  };

  const handleProcessRequest = async (requestId: string, status: "APPROVED" | "REJECTED") => {
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      await apiRequest(`/events/${eventId}/requests/${requestId}`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      setSuccess(`Request has been ${status.toLowerCase()}!`);
      await fetchData();
    } catch (err: any) {
      setError(err.message || "Failed to process request");
    } finally {
      setLoading(false);
    }
  };

  if (loading && !event) {
    return (
      <div className="flex-1 bg-slate-950 flex items-center justify-center min-h-screen text-slate-400">
        Loading meetup details...
      </div>
    );
  }

  if (error && !event) {
    return (
      <div className="flex-1 bg-slate-950 flex flex-col items-center justify-center min-h-screen text-slate-400 p-6 space-y-4">
        <AlertTriangle className="w-12 h-12 text-red-500" />
        <p className="text-lg font-bold text-red-400">{error}</p>
        <Link href="/events" className="text-indigo-400 hover:underline">Return to Dashboard</Link>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-slate-950 text-slate-100 min-h-screen">

      {/* Header */}
      <header className="border-b border-slate-900 bg-slate-900/40 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/events"
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <span className="text-xs px-2.5 py-1 rounded-full bg-slate-800 border border-slate-800 text-indigo-400 font-semibold flex items-center gap-1">
              <Compass className="w-3.5 h-3.5" /> Meetup Hub
            </span>
          </div>
        </div>
      </header>

      {/* Centered Content Layout */}
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-6">

        {/* Success messages */}
        {success && (
          <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400 text-sm flex items-center gap-2">
            <CheckCircle className="w-5 h-5 flex-shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Meetup Card */}
        <div className="backdrop-blur-xl bg-slate-900/40 border border-slate-900 rounded-2xl p-6 space-y-4 shadow-xl">
          <div className="flex flex-wrap gap-2">
            <span className="text-[10px] px-2.5 py-1 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-bold uppercase tracking-wider">
              {event.activity_type}
            </span>
            <span className="text-[10px] px-2.5 py-1 rounded bg-slate-800 border border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
              Level: {event.skill_level || "All"}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-slate-100 tracking-tight">{event.title}</h1>

          <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line bg-slate-950/20 p-4 rounded-xl border border-slate-900/60">
            {event.description}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-slate-950/40 border border-slate-900 rounded-xl p-3 flex items-center gap-3">
              <Calendar className="w-5 h-5 text-indigo-400" />
              <div>
                <p className="font-bold text-slate-200">Date & Time</p>
                <p className="text-slate-400">
                  {new Date(event.date_time).toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" })} at{" "}
                  {new Date(event.date_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            </div>

            <div className="bg-slate-950/40 border border-slate-900 rounded-xl p-3 flex items-center gap-3">
              <Users className="w-5 h-5 text-indigo-400" />
              <div>
                <p className="font-bold text-slate-200">Capacity</p>
                <p className="text-slate-400">
                  {event.approved_participants_count} / {event.capacity} Slots Filled
                </p>
              </div>
            </div>

            <div className="bg-slate-950/40 border border-slate-900 rounded-xl p-3 flex items-center gap-3 md:col-span-2">
              <MapPin className="w-5 h-5 text-indigo-400" />
              <div>
                <p className="font-bold text-slate-200">Location Address</p>
                <p className="text-slate-400">{event.location_name}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Participation Status Alert / Form */}
        <div className="backdrop-blur-xl bg-slate-900/40 border border-slate-900 rounded-2xl p-6 shadow-xl">

          {/* HOST STATE */}
          {participationStatus === "host" && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-400 text-sm flex items-center gap-3">
                <ShieldCheck className="w-6 h-6 flex-shrink-0 text-indigo-400" />
                <div>
                  <p className="font-bold">You are the host of this meetup</p>
                  <p className="text-xxs text-indigo-300">Review applicants below and use the event chat room to coordinate details.</p>
                </div>
              </div>

              <Link
                href={`/events/${eventId}/chat`}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-bold text-sm shadow-lg shadow-indigo-500/20 transition-all hover:scale-[1.02]"
              >
                <MessageSquare className="w-4 h-4" /> Go to Event Chat Room
              </Link>
            </div>
          )}

          {/* APPROVED STATE */}
          {participationStatus === "approved" && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400 text-sm flex items-center gap-3">
                <CheckCircle className="w-6 h-6 flex-shrink-0 text-emerald-400" />
                <div>
                  <p className="font-bold">Your join request is approved!</p>
                  <p className="text-xxs text-emerald-300">You are in. Click the button below to join the chat and meet other attendees.</p>
                </div>
              </div>

              <Link
                href={`/events/${eventId}/chat`}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-bold text-sm shadow-lg shadow-indigo-500/20 transition-all hover:scale-[1.02]"
              >
                <MessageSquare className="w-4 h-4" /> Go to Event Chat Room
              </Link>
            </div>
          )}

          {/* PENDING STATE */}
          {participationStatus === "pending" && (
            <div className="p-4 rounded-xl border border-yellow-500/20 bg-yellow-500/10 text-yellow-400 text-sm flex items-start gap-3">
              <Clock className="w-5 h-5 flex-shrink-0 mt-0.5 animate-pulse" />
              <div>
                <p className="font-bold">Registration Pending Approval</p>
                <p className="text-xxs text-yellow-300 mt-0.5">The host is currently reviewing your application profile. We will verify your status once a decision is made.</p>
              </div>
            </div>
          )}

          {/* REJECTED STATE */}
          {participationStatus === "rejected" && (
            <div className="p-4 rounded-xl border border-red-500/20 bg-red-500/10 text-red-400 text-sm flex items-start gap-3">
              <X className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Application Declined</p>
                <p className="text-xxs text-red-300 mt-0.5">The host has declined your request to join this group. Check the dashboard for other events.</p>
              </div>
            </div>
          )}

          {/* JOIN REQUEST FORM (NONE STATE) */}
          {participationStatus === null && (
            <form onSubmit={handleJoinSubmit} className="space-y-4">
              <h3 className="text-sm font-bold text-slate-200">Request to Join Meetup</h3>

              {event.join_questions && event.join_questions.map((q: string, idx: number) => (
                <div key={idx}>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">{q}</label>
                  <input
                    type="text"
                    required
                    value={answers[q] || ""}
                    onChange={(e) => handleJoinAnswerChange(q, e.target.value)}
                    placeholder="Provide your answer..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:border-indigo-500"
                  />
                </div>
              ))}

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Why do you want to join? <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  value={whyJoin}
                  onChange={(e) => setWhyJoin(e.target.value)}
                  placeholder="Tell the host why you are interested in this activity..."
                  className="w-full h-20 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              {event.min_trust_requirement > 0 && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-indigo-500/5 border border-indigo-500/10 text-xxs text-indigo-300">
                  <Shield className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                  <span>Onboarding threshold: This event requires a minimum internal trust score of <strong>{event.min_trust_requirement.toFixed(1)}</strong>.</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-sm transition-colors shadow-lg shadow-indigo-500/10"
              >
                Submit Registration Request
              </button>
            </form>
          )}
        </div>

        {/* HOST REVIEW PANEL */}
        {participationStatus === "host" && (
          <div className="backdrop-blur-xl bg-slate-900/40 border border-slate-900 rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5 border-b border-slate-900 pb-3">
              <Shield className="w-4 h-4 text-indigo-400" /> Pending Join Requests ({pendingRequests.length})
            </h3>

            {pendingRequests.length === 0 && (
              <div className="text-center py-4 text-xs text-slate-500">
                No pending requests to review.
              </div>
            )}

            <div className="space-y-4 divide-y divide-slate-900/60">
              {pendingRequests.map((req) => (
                <div key={req.id} className="pt-4 first:pt-0 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center font-bold text-slate-300 text-xs border border-slate-700">
                        {req.user?.full_name?.charAt(0) || "U"}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-200">{req.user?.full_name}</p>
                        <span className="text-[10px] text-slate-500">Reliability rating: {req.user?.reliability_score.toFixed(2)}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleProcessRequest(req.id, "APPROVED")}
                        className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleProcessRequest(req.id, "REJECTED")}
                        className="p-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="bg-slate-950/60 p-3 border border-slate-900 rounded-xl text-xs space-y-2">
                    <div>
                      <p className="font-bold text-slate-400 text-[10px]">Why join?</p>
                      <p className="text-slate-300 mt-0.5">{req.join_answers?.why_join}</p>
                    </div>
                    {event.join_questions && event.join_questions.map((q: string, qIdx: number) => (
                      <div key={qIdx} className="pt-2 border-t border-slate-900/40">
                        <p className="font-bold text-slate-400 text-[10px]">{q}</p>
                        <p className="text-slate-300 mt-0.5">{req.join_answers?.[q] || "No answer"}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Approved Members List */}
        <div className="backdrop-blur-xl bg-slate-900/40 border border-slate-900 rounded-2xl p-6 space-y-4 shadow-xl">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5 border-b border-slate-900 pb-3">
            <Users className="w-4 h-4 text-indigo-400" /> Approved Participants ({participants.length})
          </h3>

          <div className="divide-y divide-slate-900/60 space-y-3">
            {participants.map((part) => (
              <div key={part.id} className="flex items-center justify-between pt-3 first:pt-0">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center font-bold text-slate-300 text-sm border border-slate-700">
                    {part.user?.full_name?.charAt(0) || "U"}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-200">
                      {part.user?.full_name || "Anonymous User"}
                      {part.user_id === event.host_id && (
                        <span className="text-[9px] ml-2 px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-bold uppercase">Host</span>
                      )}
                    </p>
                    <span className="text-[10px] text-slate-500">Registered member</span>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold text-indigo-400 bg-indigo-500/5 px-2.5 py-0.5 rounded border border-indigo-500/10">
                    Rel: {part.user?.reliability_score.toFixed(2)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

      </main>
    </div>
  );
}
