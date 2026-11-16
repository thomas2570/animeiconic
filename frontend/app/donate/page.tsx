"use client";
import Link from "next/link";
import Image from "next/image";
import { Heart, Star, Copy, Check } from "lucide-react";
import { useState } from "react";

const DONATION_OPTIONS = [
  { amount: "₹50", label: "Supporter", desc: "Buy me a chai ☕", icon: "☕" },
  { amount: "₹100", label: "Fan", desc: "Buy me lunch 🍱", icon: "🍱" },
  { amount: "₹500", label: "Super Fan", desc: "Help pay server costs 🚀", icon: "🚀" },
  { amount: "₹1000", label: "Legend", desc: "Keep this site running 🌟", icon: "🌟" },
];

export default function DonatePage() {
  const [copied, setCopied] = useState(false);
  const UPI_ID = "Scan the QR above with GPay / PhonePe / Paytm";

  const copyUPI = () => {
    navigator.clipboard.writeText(UPI_ID);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen pt-24 sm:pt-28 pb-20 px-3 sm:px-6 md:px-8 max-w-3xl mx-auto flex flex-col gap-6 sm:gap-10">
      {/* Hero */}
      <div className="text-center flex flex-col items-center gap-3 sm:gap-4">
        <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-red-600 to-rose-500 rounded-full flex items-center justify-center shadow-2xl shadow-red-600/40 animate-pulse">
          <Heart className="fill-white text-white" size={30} />
        </div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-white">Support <span className="text-red-500">Anime Iconic</span></h1>
        <p className="text-gray-400 max-w-lg text-center leading-relaxed text-xs sm:text-sm">
          This platform is completely <span className="text-white font-bold">free</span> for everyone. If you enjoy watching Donghua here, consider supporting us to keep the servers running and add new content!
        </p>
      </div>

      {/* Donation Tiers */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
        {DONATION_OPTIONS.map((opt) => (
          <div key={opt.amount} className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-3.5 sm:p-6 flex flex-col gap-2 sm:gap-3 hover:border-red-600/50 hover:shadow-xl hover:shadow-red-600/10 transition-all cursor-pointer group">
            <span className="text-2xl sm:text-3xl">{opt.icon}</span>
            <div>
              <p className="text-lg sm:text-2xl font-black text-white">{opt.amount}</p>
              <p className="text-red-500 text-[10px] sm:text-xs font-bold uppercase tracking-widest">{opt.label}</p>
            </div>
            <p className="text-xs sm:text-sm text-gray-400">{opt.desc}</p>
          </div>
        ))}
      </div>

      {/* UPI Payment */}
      <div className="bg-gradient-to-br from-[#0f0f0f] to-[#1a0a0a] border border-red-600/30 rounded-2xl p-5 sm:p-8 flex flex-col items-center gap-4 sm:gap-6 shadow-2xl shadow-red-600/10">
        <h2 className="text-lg sm:text-xl font-black text-white">Scan to Pay</h2>
        <div className="relative w-48 h-48 sm:w-56 sm:h-56 rounded-2xl overflow-hidden shadow-2xl shadow-red-600/20 border-2 border-white/10 bg-white">
          <Image
            src="/qr-payment.jpeg"
            alt="Payment QR Code"
            fill
            className="object-contain p-2"
          />
        </div>
        <p className="text-xs text-gray-500">Works with GPay, PhonePe, Paytm, and all UPI apps</p>
      </div>

      {/* Thank you note */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-6 flex items-start gap-4">
        <Star className="text-yellow-500 fill-yellow-500 flex-shrink-0 mt-1" size={20} />
        <div>
          <p className="font-bold text-white mb-1">Every contribution matters!</p>
          <p className="text-sm text-gray-400 leading-relaxed">Your support helps us pay for hosting, add new Donghua series, improve streaming quality, and keep the platform free for everyone. Thank you! 🙏</p>
        </div>
      </div>

      <Link href="/" className="text-center text-gray-500 hover:text-gray-300 text-sm transition-colors">
        ← Back to watching
      </Link>
    </div>
  );
}
