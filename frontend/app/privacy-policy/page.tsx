export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen pt-24 sm:pt-28 pb-20 px-3 sm:px-6 md:px-8 max-w-4xl mx-auto flex flex-col gap-6 sm:gap-8">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:gap-3">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-white uppercase border-l-4 border-red-600 pl-3 sm:pl-4">
          Privacy Policy
        </h1>
        <p className="text-gray-400 pl-4 sm:pl-5 text-xs sm:text-sm">
          Last updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Content */}
      <div className="bg-[#0f0f0f] border border-white/10 rounded-2xl p-4 sm:p-7 md:p-10 flex flex-col gap-6 sm:gap-8 text-gray-300 leading-relaxed text-sm sm:text-[15px] break-words">

        <p>
          At <strong className="text-white">Anime Iconic</strong>, accessible from our website, one of our main priorities is the privacy of our visitors. This Privacy Policy document contains types of information that is collected and recorded by <strong className="text-white">Anime Iconic</strong> and how we use it.
        </p>
        <p>
          If you have additional questions or require more information about our Privacy Policy, do not hesitate to contact us.
        </p>
        <p>
          This Privacy Policy applies only to our online activities and is valid for visitors to our website with regards to the information that they shared and/or collect in <strong className="text-white">Anime Iconic</strong>. This policy is not applicable to any information collected offline or via channels other than this website.
        </p>

        <Section title="Consent">
          <p>By using our website, you hereby consent to our Privacy Policy and agree to its terms.</p>
        </Section>

        <Section title="Information We Collect">
          <p>The personal information that you are asked to provide, and the reasons why you are asked to provide it, will be made clear to you at the point we ask you to provide your personal information.</p>
          <p>If you contact us directly, we may receive additional information about you such as your name, email address, phone number, the contents of the message and/or attachments you may send us, and any other information you may choose to provide.</p>
          <p>When you register for an Account, we may ask for your contact information, including items such as name, company name, address, email address, and telephone number.</p>
        </Section>

        <Section title="How We Use Your Information">
          <p>We use the information we collect in various ways, including to:</p>
          <ul className="list-disc pl-4 sm:pl-6 space-y-1.5 sm:space-y-2 mt-2">
            <li>Provide, operate, and maintain our website</li>
            <li>Improve, personalize, and expand our website</li>
            <li>Understand and analyze how you use our website</li>
            <li>Develop new products, services, features, and functionality</li>
            <li>Communicate with you, either directly or through one of our partners, including for customer service, to provide you with updates and other information relating to the website, and for marketing and promotional purposes</li>
            <li>Send you emails</li>
            <li>Find and prevent fraud</li>
          </ul>
        </Section>

        <Section title="Log Files">
          <p><strong className="text-white">Anime Iconic</strong> follows a standard procedure of using log files. These files log visitors when they visit websites. All hosting companies do this and a part of hosting services' analytics. The information collected by log files include internet protocol (IP) addresses, browser type, Internet Service Provider (ISP), date and time stamp, referring/exit pages, and possibly the number of clicks. These are not linked to any information that is personally identifiable. The purpose of the information is for analyzing trends, administering the site, tracking users' movement on the website, and gathering demographic information.</p>
        </Section>

        <Section title="Cookies and Web Beacons">
          <p>Like any other website, <strong className="text-white">Anime Iconic</strong> uses 'cookies'. These cookies are used to store information including visitors' preferences, and the pages on the website that the visitor accessed or visited. The information is used to optimize the users' experience by customizing our web page content based on visitors' browser type and/or other information.</p>
        </Section>

        <Section title="Google DoubleClick DART Cookie">
          <p>Google is one of a third-party vendor on our site. It also uses cookies, known as DART cookies, to serve ads to our site visitors based upon their visit to our website and other sites on the internet. However, visitors may choose to decline the use of DART cookies by visiting the Google ad and content network Privacy Policy at the following URL –{" "}
            <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener noreferrer" className="text-red-400 hover:underline break-all inline-block sm:inline">
              https://policies.google.com/technologies/ads
            </a>
          </p>
        </Section>

        <Section title="Our Advertising Partners">
          <p>Some of advertisers on our site may use cookies and web beacons. Our advertising partners are listed below. Each of our advertising partners has their own Privacy Policy for their policies on user data.</p>
          <ul className="list-disc pl-4 sm:pl-6 mt-2 space-y-1">
            <li>
              Google –{" "}
              <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener noreferrer" className="text-red-400 hover:underline break-all inline-block sm:inline">
                https://policies.google.com/technologies/ads
              </a>
            </li>
          </ul>
        </Section>

        <Section title="Advertising Partners Privacy Policies">
          <p>You may consult this list to find the Privacy Policy for each of the advertising partners of <strong className="text-white">Anime Iconic</strong>.</p>
          <p>Third-party ad servers or ad networks uses technologies like cookies, JavaScript, or Web Beacons that are used in their respective advertisements and links that appear on <strong className="text-white">Anime Iconic</strong>, which are sent directly to users' browser. They automatically receive your IP address when this occurs. These technologies are used to measure the effectiveness of their advertising campaigns and/or to personalize the advertising content that you see on websites that you visit.</p>
          <p>Note that <strong className="text-white">Anime Iconic</strong> has no access to or control over these cookies that are used by third-party advertisers.</p>
        </Section>

        <Section title="Third Party Privacy Policies">
          <p><strong className="text-white">Anime Iconic</strong>'s Privacy Policy does not apply to other advertisers or websites. Thus, we are advising you to consult the respective Privacy Policies of these third-party ad servers for more detailed information. It may include their practices and instructions about how to opt-out of certain options.</p>
          <p>You can choose to disable cookies through your individual browser options. To know more detailed information about cookie management with specific web browsers, it can be found at the browsers' respective websites.</p>
        </Section>

        <Section title="CCPA Privacy Rights (Do Not Sell My Personal Information)">
          <p>Under the CCPA, among other rights, California consumers have the right to:</p>
          <ul className="list-disc pl-4 sm:pl-6 mt-2 space-y-2">
            <li>Request that a business that collects a consumer's personal data disclose the categories and specific pieces of personal data that a business has collected about consumers.</li>
            <li>Request that a business delete any personal data about the consumer that a business has collected.</li>
            <li>Request that a business delete any personal data about the consumer that a business has collected.</li>
            <li>Request that a business that sells a consumer's personal data, not sell the consumer's personal data.</li>
          </ul>
          <p className="mt-2">If you make a request, we have one month to respond to you. If you would like to exercise any of these rights, please contact us.</p>
        </Section>

        <Section title="GDPR Data Protection Rights">
          <p>We would like to make sure you are fully aware of all of your data protection rights. Every user is entitled to the following:</p>
          <ul className="list-disc pl-4 sm:pl-6 mt-2 space-y-2">
            <li><strong className="text-white">The right to access</strong> – You have the right to request copies of your personal data. We may charge you a small fee for this service.</li>
            <li><strong className="text-white">The right to rectification</strong> – You have the right to request that we correct any information you believe is inaccurate. You also have the right to request that we complete the information you believe is incomplete.</li>
            <li><strong className="text-white">The right to erasure</strong> – You have the right to request that we erase your personal data, under certain conditions.</li>
            <li><strong className="text-white">The right to restrict processing</strong> – You have the right to request that we restrict the processing of your personal data, under certain conditions.</li>
            <li><strong className="text-white">The right to object to processing</strong> – You have the right to object to our processing of your personal data, under certain conditions.</li>
            <li><strong className="text-white">The right to data portability</strong> – You have the right to request that we transfer the data that we have collected to another organization, or directly to you, under certain conditions.</li>
          </ul>
          <p className="mt-2">If you make a request, we have one month to respond to you. If you would like to exercise any of these rights, please contact us.</p>
        </Section>

        <Section title="Children's Information">
          <p>Another part of our priority is adding protection for children while using the internet. We encourage parents and guardians to observe, participate in, and/or monitor and guide their online activity.</p>
          <p><strong className="text-white">Anime Iconic</strong> does not knowingly collect any Personal Identifiable Information from children under the age of 13. If you think that your child provided this kind of information on our website, we strongly encourage you to contact us immediately and we will do our best efforts to promptly remove such information from our records.</p>
        </Section>

      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 sm:gap-3">
      <h2 className="text-white text-base sm:text-lg font-bold border-l-4 border-red-600 pl-2.5 sm:pl-3 leading-snug">{title}</h2>
      <div className="flex flex-col gap-2.5 sm:gap-3 pl-0.5 sm:pl-1">{children}</div>
    </div>
  );
}
