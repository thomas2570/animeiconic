"use client";
import Link from "next/link";
import { ArrowLeft, Zap } from "lucide-react";

export default function TrendingSkel() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="bg-[#0f0f0f] border border-white/10 rounded-3xl p-12 flex flex-col items-center text-center gap-6 max-w-lg shadow-2xl">
        <div className="bg-red-600/20 p-4 rounded-full">
          <Zap size={48} className="text-red-600 animate-pulse" />
        </div>
        <h1 className="text-3xl font-black uppercase tracking-tighter">Trending List Coming Soon</h1>
        <p className="text-gray-400">We are currently calculating the most popular 3D Donghua based on real-time watch data. Check back shortly!</p>
        <Link href="/" className="flex items-center gap-2 text-red-500 font-bold hover:underline mt-4">
          <ArrowLeft size={20} /> Back Home
        </Link>
      </div>
    </div>
  );
}
