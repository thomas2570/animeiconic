"use client";

import { useState } from "react";
import { X, Copy, Check, Share2, Mail } from "lucide-react";

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  text?: string;
  url: string;
}

export async function triggerSmartShare(
  opts: { title: string; text?: string; url: string },
  openModal: () => void
) {
  const isMobile =
    typeof navigator !== "undefined" &&
    /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent);

  if (isMobile && typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({
        title: opts.title,
        text: opts.text || opts.title,
        url: opts.url,
      });
      return;
    } catch (err: any) {
      if (err?.name === "AbortError") return;
    }
  }

  openModal();
}

export default function ShareModal({
  isOpen,
  onClose,
  title,
  text,
  url,
}: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const shareText = text || `Watch ${title} online free on Anime Iconic!`;
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(shareText);
  const encodedBoth = encodeURIComponent(`${shareText} ${url}`);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text: shareText, url });
      } catch {
        // ignore cancel
      }
    }
  };

  const platforms = [
    {
      name: "WhatsApp",
      href: `https://wa.me/?text=${encodedBoth}`,
      bg: "bg-[#25D366]/15 hover:bg-[#25D366]/25 border-[#25D366]/30 text-[#25D366]",
      short: "WA",
    },
    {
      name: "Telegram",
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
      bg: "bg-[#229ED9]/15 hover:bg-[#229ED9]/25 border-[#229ED9]/30 text-[#229ED9]",
      short: "TG",
    },
    {
      name: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      bg: "bg-[#1877F2]/15 hover:bg-[#1877F2]/25 border-[#1877F2]/30 text-[#1877F2]",
      short: "FB",
    },
    {
      name: "X / Twitter",
      href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
      bg: "bg-white/10 hover:bg-white/20 border-white/20 text-white",
      short: "X",
    },
    {
      name: "Reddit",
      href: `https://www.reddit.com/submit?url=${encodedUrl}&title=${encodedText}`,
      bg: "bg-[#FF4500]/15 hover:bg-[#FF4500]/25 border-[#FF4500]/30 text-[#FF4500]",
      short: "RD",
    },
    {
      name: "Email",
      href: `mailto:?subject=${encodedText}&body=${encodedBoth}`,
      bg: "bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/30 text-amber-400",
      icon: <Mail size={16} />,
    },
  ];

  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#16181f] border border-white/10 rounded-2xl p-5 shadow-2xl flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Share2 size={18} className="text-[#00cc4c]" />
            <h3 className="text-sm sm:text-base font-black text-white uppercase tracking-wide">
              Share
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Title */}
        <p className="text-xs text-gray-300 font-semibold line-clamp-1">
          {title}
        </p>

        {/* Social Share Grid */}
        <div className="grid grid-cols-3 gap-2.5">
          {platforms.map((p) => (
            <a
              key={p.name}
              href={p.href}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border transition-all active:scale-95 ${p.bg}`}
            >
              <span className="text-xs font-black tracking-tight">
                {p.icon || p.short}
              </span>
              <span className="text-[11px] font-bold text-gray-200">
                {p.name}
              </span>
            </a>
          ))}
        </div>

        {/* Copy Link Box */}
        <div className="flex items-center gap-2 bg-black/50 border border-white/10 rounded-xl p-1.5 pl-3">
          <input
            type="text"
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
            className="flex-1 bg-transparent text-xs text-gray-300 focus:outline-none truncate"
          />
          <button
            onClick={handleCopy}
            className="px-3 py-1.5 rounded-lg bg-[#00cc4c] hover:bg-[#00b040] text-black font-black text-xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer flex-shrink-0"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? "Copied!" : "Copy"}</span>
          </button>
        </div>

        {/* System Share fallback button on Desktop browsers */}
        {canNativeShare && (
          <button
            onClick={handleNativeShare}
            className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-300 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Share2 size={14} />
            <span>More Share Options</span>
          </button>
        )}
      </div>
    </div>
  );
}
