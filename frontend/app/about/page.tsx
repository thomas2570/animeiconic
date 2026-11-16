import { Play, Heart, Zap, Globe, Shield, Users } from "lucide-react";

const FEATURES = [
  { icon: Play, title: "Free Streaming", desc: "Watch all your favourite Donghua anime without any subscription or login required." },
  { icon: Zap, title: "Auto Sync", desc: "Our platform automatically syncs the latest episodes from Dailymotion so you never miss an update." },
  { icon: Globe, title: "All Platforms", desc: "Content sourced from top Chinese streaming platforms like Tencent Video, YouKu, and more." },
  { icon: Shield, title: "Safe & Clean", desc: "Ad-free friendly experience with no redirects, no tricks – just pure anime enjoyment." },
  { icon: Heart, title: "Fan Made", desc: "Built by a fan, for fans. Powered by passion for the world of 3D Chinese Donghua." },
  { icon: Users, title: "Community First", desc: "We listen to our viewers and keep improving the platform based on your feedback." },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen pt-24 sm:pt-28 pb-20 px-3 sm:px-6 md:px-8 max-w-4xl mx-auto flex flex-col gap-8 sm:gap-12">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:gap-3">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-white uppercase border-l-4 border-red-600 pl-3 sm:pl-4">
          About Us
        </h1>
        <p className="text-gray-400 pl-4 sm:pl-5 text-xs sm:text-sm">Who we are and what we stand for</p>
      </div>

      {/* Main Letter */}
      <div className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-4 sm:p-7 md:p-10 flex flex-col gap-5 sm:gap-6 text-gray-300 leading-relaxed text-sm sm:text-[15px] shadow-xl break-words">
        
        <div className="flex items-center gap-3 mb-2">
          <div className="bg-red-600 p-2 rounded-lg shadow-md shadow-red-600/30">
            <Play className="fill-white text-white" size={20} />
          </div>
          <span className="text-2xl font-black tracking-tighter text-white">
            ANIME <span className="text-red-500">ICONIC</span>
          </span>
        </div>

        <p className="text-white text-xl font-bold">Welcome to Anime Iconic!</p>

        <p>
          We are thrilled to have you here. Anime Iconic is your one-stop destination for streaming the best of 
          <span className="text-white font-semibold"> Chinese 3D Donghua</span> — completely <span className="text-red-400 font-semibold">free</span>, 
          with no login required and no hidden fees.
        </p>

        <p>
          Our journey began with a simple passion: sharing the incredible world of Chinese animated series — 
          also known as <span className="text-white font-semibold">Donghua</span> — with fans all around the globe. 
          From epic cultivator tales like <span className="text-white font-semibold">Soul Land</span> and 
          <span className="text-white font-semibold"> Battle Through the Heavens</span>, to action-packed adventures 
          from platforms like <span className="text-white font-semibold">Tencent Video</span> and 
          <span className="text-white font-semibold"> YouKu</span> — we bring it all to one place, just for you.
        </p>

        <p>
          We believe great anime should be accessible to everyone. That is why Anime Iconic is built on the 
          foundation of <span className="text-white font-semibold">free, open access</span>. No subscriptions, 
          no paywalls — just click and watch. Our platform automatically syncs the latest episodes so you always 
          stay up to date with your favourite series.
        </p>

        <p>
          We are a fan-driven project, built with love and dedication. Every feature on this site — from the 
          bookmark system to the watch history — is designed to make your viewing experience as smooth and 
          enjoyable as possible.
        </p>

        <p>
          We are constantly growing, adding new series, improving performance, and listening to our community. 
          If you have suggestions, questions, or feedback, we would love to hear from you through our 
          <span className="text-red-400 font-semibold"> Contact Us</span> page.
        </p>

        <p>
          Thank you for being part of the <span className="text-white font-semibold">Anime Iconic</span> family. 
          Your support keeps us going and inspires us to do better every single day. 
          Together, let's celebrate the beauty of 3D Chinese Donghua! 🎬
        </p>

        <div className="border-t border-white/10 pt-6 mt-2 flex flex-col gap-1">
          <p className="text-gray-400">Sincerely,</p>
          <div className="flex items-center gap-2 mt-1">
            <div className="bg-red-600 p-1 rounded-md">
              <Play className="fill-white text-white" size={14} />
            </div>
            <span className="text-white font-black tracking-tighter text-lg">
              ANIME <span className="text-red-500">ICONIC</span>
            </span>
          </div>
        </div>
      </div>

      {/* Features Grid */}
      <div>
        <h2 className="text-xl font-bold text-white mb-6 border-l-4 border-red-600 pl-4">What Makes Us Different</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="bg-[#0f0f0f] border border-white/10 rounded-xl p-5 flex flex-col gap-3 hover:border-red-600/40 transition-all">
              <div className="w-10 h-10 bg-red-600/15 border border-red-600/30 rounded-lg flex items-center justify-center">
                <f.icon size={18} className="text-red-500" />
              </div>
              <div>
                <p className="font-bold text-white text-sm">{f.title}</p>
                <p className="text-gray-400 text-xs mt-1 leading-relaxed">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
