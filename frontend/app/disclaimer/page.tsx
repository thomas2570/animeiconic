import Link from "next/link";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 sm:gap-3">
      <h2 className="text-white text-base sm:text-lg font-bold border-l-4 border-red-600 pl-2.5 sm:pl-3 leading-snug">{title}</h2>
      <div className="flex flex-col gap-2.5 sm:gap-3 pl-0.5 sm:pl-1">{children}</div>
    </div>
  );
}

export default function DisclaimerPage() {
  return (
    <div className="min-h-screen pt-24 sm:pt-28 pb-20 px-3 sm:px-6 md:px-8 max-w-4xl mx-auto flex flex-col gap-6 sm:gap-8">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:gap-3">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-white uppercase border-l-4 border-red-600 pl-3 sm:pl-4">
          Disclaimer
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

      {/* Content */}
      <div className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-4 sm:p-7 md:p-10 flex flex-col gap-6 sm:gap-8 text-gray-300 leading-relaxed text-sm sm:text-[15px] break-words">

        <p>
          If you require any more information or have any questions about our site&apos;s disclaimer,
          please feel free to contact us via our{" "}
          <Link href="/contact" className="text-red-400 hover:underline">
            Contact Us
          </Link>{" "}
          page.
        </p>

        <Section title="Disclaimers for Anime Iconic">
          <p>
            All the information on this website is published in good faith and for general
            information purpose only.{" "}
            <strong className="text-white">Anime Iconic</strong> does not make any warranties
            about the completeness, reliability and accuracy of this information. Any action you
            take upon the information you find on this website (
            <strong className="text-white">Anime Iconic</strong>), is strictly at your own risk.{" "}
            <strong className="text-white">Anime Iconic</strong> will not be liable for any
            losses and/or damages in connection with the use of our website.
          </p>
          <p>
            From our website, you can visit other websites by following hyperlinks to such
            external sites. While we strive to provide only quality links to useful and ethical
            websites, we have no control over the content and nature of these sites. These links
            to other websites do not imply a recommendation for all the content found on these
            sites. Site owners and content may change without notice and may occur before we have
            the opportunity to remove a link which may have gone &apos;bad&apos;.
          </p>
          <p>
            Please be also aware that when you leave our website, other sites may have different
            privacy policies and terms which are beyond our control. Please be sure to check the
            Privacy Policies of these sites as well as their &quot;Terms of Service&quot; before
            engaging in any business or uploading any information.
          </p>
        </Section>

        <Section title="Consent">
          <p>
            By using our website, you hereby consent to our disclaimer and agree to its terms.
          </p>
        </Section>

        <Section title="Update">
          <p>
            Should we update, amend or make any changes to this document, those changes will be
            prominently posted here.
          </p>
        </Section>

      </div>
    </div>
  );
}
