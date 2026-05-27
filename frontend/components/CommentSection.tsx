"use client";

import { useState, useEffect } from "react";
import { MessageSquare, Send, User, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { formatDistanceToNow } from "date-fns";

interface Comment {
  _id: string;
  userName: string;
  content: string;
  createdAt: string;
}

interface CommentSectionProps {
  animeId?: string;
  episodeId?: string;
}

export default function CommentSection({ animeId, episodeId }: CommentSectionProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [name, setName] = useState("");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  const fetchComments = async () => {
    try {
      const endpoint = animeId 
        ? `/comments/anime/${animeId}` 
        : `/comments/episode/${episodeId}`;
      const { data } = await api.get(endpoint);
      setComments(data);
    } catch (err) {
      console.error("Error fetching comments:", err);
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    fetchComments();
  }, [animeId, episodeId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !content.trim()) return;

    setLoading(true);
    try {
      const { data } = await api.post("/comments", {
        userName: name,
        content,
        animeId,
        episodeId,
      });
      setComments([data, ...comments]);
      setContent("");
      // Keep name in localStorage for convenience
      localStorage.setItem("commenter_name", name);
    } catch (err) {
      console.error("Error posting comment:", err);
    } finally {
      setLoading(true);
      // Wait a bit for effect
      setTimeout(() => setLoading(false), 500);
    }
  };

  useEffect(() => {
    const savedName = localStorage.getItem("commenter_name");
    if (savedName) setName(savedName);
  }, []);

  const getInitials = (name: string) => {
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <div className="mt-12 bg-[#0f0f0f] rounded-xl border border-white/5 p-6 md:p-8">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 rounded-full bg-red-600/20 flex items-center justify-center text-red-500">
          <MessageSquare size={20} />
        </div>
        <div>
          <h3 className="text-xl font-bold">Comments</h3>
          <p className="text-xs text-gray-500">Share your thoughts with the community</p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="mb-10 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
            <input
              type="text"
              placeholder="Your Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:border-red-500/50 transition-colors"
              required
            />
          </div>
        </div>
        <div className="relative">
          <textarea
            placeholder="Write your opinion about the donghua..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-lg p-4 text-sm min-h-[120px] focus:outline-none focus:border-red-500/50 transition-colors resize-none"
            required
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || !name.trim() || !content.trim()}
            className="bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-2.5 rounded-lg font-bold text-sm flex items-center gap-2 transition-all active:scale-95"
          >
            {loading ? "Posting..." : (
              <>
                <Send size={16} />
                Post Comment
              </>
            )}
          </button>
        </div>
      </form>

      {/* List */}
      <div className="space-y-6">
        {fetching ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="flex gap-4 animate-pulse">
                <div className="w-10 h-10 rounded-full bg-white/5" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-24 bg-white/5 rounded" />
                  <div className="h-4 w-full bg-white/5 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : comments.length === 0 ? (
          <div className="text-center py-10 bg-white/[0.02] rounded-lg border border-dashed border-white/10">
            <p className="text-gray-500 text-sm">No comments yet. Be the first to share your opinion!</p>
          </div>
        ) : (
          comments.map((comment) => (
            <div key={comment._id} className="flex gap-4 group">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br from-red-600 to-red-800 flex items-center justify-center text-xs font-bold shadow-lg">
                {getInitials(comment.userName)}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-1">
                  <span className="font-bold text-sm">{comment.userName}</span>
                  <span className="text-[10px] text-gray-500 uppercase tracking-wider">
                    {formatDistanceToNow(new Date(comment.createdAt))} ago
                  </span>
                </div>
                <p className="text-sm text-gray-300 leading-relaxed bg-white/5 p-3 rounded-lg border border-white/5">
                  {comment.content}
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
