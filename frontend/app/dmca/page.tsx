import Link from "next/link";
import { ShieldAlert, FileText, Clock, Server } from "lucide-react";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 sm:gap-3">
      <h2 className="text-white text-base sm:text-lg font-bold border-l-4 border-red-600 pl-2.5 sm:pl-3 leading-snug">{title}</h2>
      <div className="flex flex-col gap-2.5 sm:gap-3 pl-0.5 sm:pl-1">{children}</div>
    </div>
  );
}

const HIGHLIGHTS = [
  { icon: Clock, text: "DMCA takedown requests typically take 3–5 business days to process." },
  { icon: Server, text: "Anime Iconic does not host any files on its servers. All content is provided by non-affiliated third parties." },
  { icon: ShieldAlert, text: "We respond to all valid DMCA notices promptly and take appropriate action." },
  { icon: FileText, text: "Submit your written notice via our Contact Us page with all required information." },
];

export default function DMCAPage() {
  return (
    <div className="min-h-screen pt-24 sm:pt-28 pb-20 px-3 sm:px-6 md:px-8 max-w-4xl mx-auto flex flex-col gap-6 sm:gap-8">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:gap-3">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-white uppercase border-l-4 border-red-600 pl-3 sm:pl-4">
          DMCA Policy
        </h1>
        <p className="text-gray-400 pl-4 sm:pl-5 text-xs sm:text-sm">
          Last updated:{" "}
          {new Date().toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </p>
      </div>

      {/* Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        {HIGHLIGHTS.map((h, i) => (
          <div key={i} className="bg-[#0f0f0f] border border-white/10 rounded-xl p-3.5 sm:p-4 flex items-start gap-3">
            <div className="w-8 h-8 sm:w-9 sm:h-9 bg-red-600/15 border border-red-600/30 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
              <h.icon size={15} className="text-red-500" />
            </div>
            <p className="text-gray-400 text-xs sm:text-sm leading-relaxed">{h.text}</p>
          </div>
        ))}
      </div>

      {/* Content */}
      <div className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-4 sm:p-7 md:p-10 flex flex-col gap-6 sm:gap-8 text-gray-300 leading-relaxed text-sm sm:text-[15px] break-words">

        <p>
          <strong className="text-white">Anime Iconic</strong> places a strong emphasis on respecting
          copyright laws and expects its users to do the same, in strict accordance with the{" "}
          <strong className="text-white">Digital Millennium Copyright Act ("DMCA")</strong> and other
          relevant intellectual property legislation. Our policy is to promptly respond to any notices
          of infringement and take appropriate actions as required by the DMCA and other applicable
          property laws.
        </p>

        <Section title="How to Submit a DMCA Notice">
          <p>
            If you believe that your copyrighted material has been posted on{" "}
            <strong className="text-white">Anime Iconic</strong> or if a search engine has indexed
            links to your copyrighted material and you seek the removal of such material, we kindly
            request that you provide a formal written notification that includes the following
            information, as outlined in <strong className="text-white">Section 512(c)(3) of the DMCA</strong>:
          </p>
          <ul className="list-disc pl-6 space-y-3 mt-2">
            <li>
              A physical or electronic signature of an individual authorized to act on behalf of the
              copyright owner whose rights are allegedly infringed.
            </li>
            <li>
              Sufficient contact information to allow our service provider to get in touch with the
              complaining party, including an address, phone number, and, if available, an email
              address where the complaining party can be reached.
            </li>
            <li>
              A statement that the complaining party has a good faith belief that the use of the
              material in the manner complained of is not authorized by the copyright owner, its
              agent, or the law.
            </li>
            <li>
              A statement that the information in the notification is accurate, and, under penalty
              of perjury, that the complaining party is authorized to act on behalf of the owner of
              the copyright allegedly being infringed.
            </li>
            <li>
              The notification must be signed by the authorized person acting on behalf of the owner
              of the copyright being infringed.
            </li>
          </ul>
        </Section>

        <Section title="How to Submit">
          <p>
            To submit the written infringement notice, please use our{" "}
            <Link href="/contact" className="text-red-400 hover:underline font-semibold">
              Contact Us
            </Link>{" "}
            page.
          </p>
          <p>
            Please be aware that DMCA takedown requests typically take{" "}
            <strong className="text-white">3–5 business days</strong> to process.
          </p>
        </Section>

        <Section title="Content Hosting Disclaimer">
          <p>
            It is important to note that <strong className="text-white">Anime Iconic</strong> does
            not host any files on its servers. All content is provided by non-affiliated third
            parties, and we do not assume responsibility for content hosted on third-party websites,
            nor do we have any involvement in such content.
          </p>
        </Section>

        <Section title="Contact for DMCA Notices">
          <p>
            For further inquiries or to submit a DMCA notice, you may contact us via our{" "}
            <Link href="/contact" className="text-red-400 hover:underline font-semibold">
              Contact Us
            </Link>{" "}
            page and we will respond promptly.
          </p>
        </Section>

      </div>
    </div>
  );
}
