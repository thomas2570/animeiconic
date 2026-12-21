"use client";
import { useState } from "react";
import { Send, CheckCircle, Mail, User, MessageSquare } from "lucide-react";
import api from "@/lib/api";

export default function ContactPage() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ name?: string; email?: string; message?: string }>({});

  const validate = () => {
    const e: typeof errors = {};
    if (!form.name.trim()) e.name = "Name is required.";
    if (!form.email.trim()) e.email = "Email is required.";
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = "Enter a valid email address.";
    if (!form.message.trim()) e.message = "Message is required.";
    else if (form.message.trim().length < 10) e.message = "Message must be at least 10 characters.";
    return e;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    setErrors({});
    setSubmitError(null);
    setLoading(true);
    try {
      await api.post("/contact", form);

      // Web3Forms free tier only accepts browser/client-side submissions (blocks server IPs)
      const web3Key = process.env.NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY;
      if (web3Key) {
        await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            access_key: web3Key,
            subject: `[Anime Iconic Contact] Message from ${form.name}`,
            from_name: "Anime Iconic Contact Form",
            name: form.name,
            email: form.email,
            message: form.message,
          }),
        }).catch(() => {});
      }

      setSubmitted(true);
    } catch (err: any) {
      setSubmitError(err?.response?.data?.message || "Failed to send message. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setErrors(prev => ({ ...prev, [e.target.name]: undefined }));
  };

  return (
    <div className="min-h-screen pt-24 sm:pt-28 pb-20 px-3 sm:px-6 md:px-8 max-w-4xl mx-auto flex flex-col gap-6 sm:gap-10">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:gap-3">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-white uppercase border-l-4 border-red-600 pl-3 sm:pl-4">
          Contact Us
        </h1>
        <p className="text-gray-400 pl-4 sm:pl-5 text-xs sm:text-sm">Have a question, request, or DMCA notice? We&apos;d love to hear from you.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Info Cards */}
        <div className="flex flex-col gap-4">
          <div className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-5 flex flex-col gap-2 hover:border-red-600/30 transition-all">
            <div className="w-10 h-10 bg-red-600/15 border border-red-600/30 rounded-lg flex items-center justify-center">
              <Mail size={18} className="text-red-500" />
            </div>
            <p className="text-white font-bold text-sm mt-1">Email Us</p>
            <p className="text-gray-400 text-xs leading-relaxed">Use the form to send us your message and we&apos;ll get back to you as soon as possible.</p>
          </div>
          <div className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-5 flex flex-col gap-2 hover:border-red-600/30 transition-all">
            <div className="w-10 h-10 bg-red-600/15 border border-red-600/30 rounded-lg flex items-center justify-center">
              <MessageSquare size={18} className="text-red-500" />
            </div>
            <p className="text-white font-bold text-sm mt-1">Response Time</p>
            <p className="text-gray-400 text-xs leading-relaxed">We typically respond within <span className="text-white font-semibold">1–3 business days</span>. DMCA notices are handled in 3–5 business days.</p>
          </div>
          <div className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-5 flex flex-col gap-2 hover:border-red-600/30 transition-all">
            <div className="w-10 h-10 bg-red-600/15 border border-red-600/30 rounded-lg flex items-center justify-center">
              <User size={18} className="text-red-500" />
            </div>
            <p className="text-white font-bold text-sm mt-1">Topics We Help With</p>
            <ul className="text-gray-400 text-xs space-y-1 mt-1">
              <li>• DMCA & Copyright notices</li>
              <li>• Video or episode issues</li>
              <li>• Content suggestions</li>
              <li>• General feedback</li>
              <li>• Collaboration enquiries</li>
            </ul>
          </div>
        </div>

        {/* Form */}
        <div className="md:col-span-2">
          {submitted ? (
            <div className="bg-[#0f0f0f] border border-green-600/30 rounded-2xl p-10 flex flex-col items-center justify-center gap-5 h-full min-h-[400px] text-center">
              <div className="w-20 h-20 bg-green-600/15 border border-green-600/30 rounded-full flex items-center justify-center">
                <CheckCircle size={40} className="text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-black text-white">Message Sent!</p>
                <p className="text-gray-400 text-sm mt-2">
                  Thank you, <span className="text-white font-semibold">{form.name}</span>! We&apos;ve received your message and will get back to you shortly.
                </p>
              </div>
              <button onClick={() => { setForm({ name: "", email: "", message: "" }); setSubmitted(false); }}
                className="text-sm text-gray-500 hover:text-white transition-colors underline underline-offset-4">
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-4 sm:p-6 md:p-8 flex flex-col gap-5">
              {/* Name */}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-gray-300 flex items-center gap-2">
                  <User size={14} className="text-red-500" /> Your Name
                </label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Thomas"
                  className={`bg-white/5 border rounded-xl px-4 py-3 text-sm text-white placeholder:text-gray-600 focus:outline-none focus:ring-2 transition-all ${
                    errors.name ? "border-red-500 focus:ring-red-500/30" : "border-white/10 focus:ring-red-600/30 focus:border-red-600/50"
                  }`}
                />
                {errors.name && <p className="text-red-400 text-xs">{errors.name}</p>}
              </div>

              {/* Email */}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-gray-300 flex items-center gap-2">
                  <Mail size={14} className="text-red-500" /> Email Address
                </label>
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="e.g. you@example.com"
                  className={`bg-white/5 border rounded-xl px-4 py-3 text-sm text-white placeholder:text-gray-600 focus:outline-none focus:ring-2 transition-all ${
                    errors.email ? "border-red-500 focus:ring-red-500/30" : "border-white/10 focus:ring-red-600/30 focus:border-red-600/50"
                  }`}
                />
                {errors.email && <p className="text-red-400 text-xs">{errors.email}</p>}
              </div>

              {/* Message */}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-gray-300 flex items-center gap-2">
                  <MessageSquare size={14} className="text-red-500" /> Your Message
                </label>
                <textarea
                  name="message"
                  value={form.message}
                  onChange={handleChange}
                  rows={6}
                  placeholder="Write your message, question, or DMCA notice here..."
                  className={`bg-white/5 border rounded-xl px-4 py-3 text-sm text-white placeholder:text-gray-600 focus:outline-none focus:ring-2 transition-all resize-none ${
                    errors.message ? "border-red-500 focus:ring-red-500/30" : "border-white/10 focus:ring-red-600/30 focus:border-red-600/50"
                  }`}
                />
                <div className="flex items-center justify-between">
                  {errors.message ? <p className="text-red-400 text-xs">{errors.message}</p> : <span />}
                  <p className="text-gray-600 text-xs">{form.message.length} chars</p>
                </div>
              </div>

              {/* Submit */}
              {submitError && (
                <p className="text-red-400 text-xs font-semibold">{submitError}</p>
              )}
              <button
                type="submit"
                disabled={loading}
                className="bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold py-3.5 px-8 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-red-600/20 hover:scale-[1.02] active:scale-[0.98]"
              >
                {loading ? (
                  <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Sending...</>
                ) : (
                  <><Send size={16} /> Send Message</>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
