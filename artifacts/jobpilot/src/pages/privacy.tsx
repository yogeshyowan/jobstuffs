import { Link } from "wouter";
import { Shield } from "lucide-react";

const LAST_UPDATED = "10 April 2026";

export default function Privacy() {
  return (
    <div className="max-w-3xl mx-auto space-y-8 py-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
          <Shield className="h-5 w-5 text-blue-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Privacy Policy</h1>
          <p className="text-muted-foreground text-sm">Last updated: {LAST_UPDATED}</p>
        </div>
      </div>

      <p className="text-muted-foreground leading-relaxed">
        At <strong>JobStuffs AI</strong> ("we", "us", "our"), we are committed to protecting your personal information and your right to privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit <strong>jobstuffs.site</strong>.
      </p>

      {[
        {
          title: "1. Information We Collect",
          content: `We may collect the following types of information:

• **Account Information**: Name, email address, and password when you register.
• **Resume & Career Data**: Resumes, job descriptions, skill information, and other career-related content you upload or create on our platform.
• **Usage Data**: Pages visited, features used, time spent, and actions taken within the application.
• **Device Information**: Browser type, IP address, operating system, and referral URLs.
• **Communications**: Any messages you send to us via our contact form.`
        },
        {
          title: "2. How We Use Your Information",
          content: `We use your information to:

• Provide, operate, and improve our AI-powered career tools.
• Personalise your experience and remember your preferences.
• Send you account-related communications (e.g. password resets).
• Respond to your enquiries and support requests.
• Analyse usage patterns to improve product features.
• Comply with legal obligations.

We do not sell your personal data to third parties.`
        },
        {
          title: "3. AI Processing",
          content: `Our platform uses third-party AI services (including OpenAI) to process resumes, job descriptions, and other content you submit. Data submitted to these services is handled in accordance with their respective privacy policies. We do not use your data to train third-party AI models without your explicit consent.`
        },
        {
          title: "4. Data Retention",
          content: `We retain your personal data for as long as your account is active or as needed to provide you with services. You may request deletion of your account and associated data at any time by contacting us at privacy@jobstuffs.site.`
        },
        {
          title: "5. Data Security",
          content: `We implement industry-standard security measures including encrypted data transmission (TLS/HTTPS), hashed passwords, and restricted access controls. However, no method of transmission over the Internet is 100% secure.`
        },
        {
          title: "6. Cookies",
          content: `We use essential cookies to maintain your login session and remember your preferences. We do not use third-party tracking or advertising cookies. You can disable cookies in your browser settings, but this may affect site functionality.`
        },
        {
          title: "7. Third-Party Services",
          content: `We use the following third-party services:
• **OpenAI** – AI text generation and analysis
• **RapidAPI / JSearch** – Job listings data
• **Replit** – Cloud hosting infrastructure

Each of these services has its own privacy policy governing the use of your data.`
        },
        {
          title: "8. Your Rights",
          content: `Depending on your location, you may have rights to:
• Access the personal data we hold about you.
• Request correction of inaccurate data.
• Request deletion of your data ("right to be forgotten").
• Object to or restrict processing of your data.
• Data portability.

To exercise any of these rights, please contact us at privacy@jobstuffs.site.`
        },
        {
          title: "9. Children's Privacy",
          content: `Our service is not directed to individuals under the age of 16. We do not knowingly collect personal information from children. If we become aware that a child has provided us with personal data, we will delete it promptly.`
        },
        {
          title: "10. Changes to This Policy",
          content: `We may update this Privacy Policy from time to time. We will notify you of significant changes by posting the new policy on this page with an updated date. Continued use of our service after changes constitutes acceptance of the updated policy.`
        },
        {
          title: "11. Contact Us",
          content: `If you have any questions about this Privacy Policy, please contact us:
• Email: privacy@jobstuffs.site
• Website: jobstuffs.site/contact`
        },
      ].map(section => (
        <div key={section.title} className="space-y-2">
          <h2 className="text-lg font-semibold">{section.title}</h2>
          <div className="text-muted-foreground leading-relaxed text-sm whitespace-pre-line">
            {section.content.split("**").map((part, i) =>
              i % 2 === 1 ? <strong key={i} className="text-foreground">{part}</strong> : part
            )}
          </div>
        </div>
      ))}

      <div className="border-t pt-6 text-sm text-muted-foreground flex flex-wrap gap-4">
        <Link href="/terms"><span className="hover:text-primary cursor-pointer underline">Terms & Conditions</span></Link>
        <Link href="/service-terms"><span className="hover:text-primary cursor-pointer underline">Service Terms</span></Link>
        <Link href="/contact"><span className="hover:text-primary cursor-pointer underline">Contact Us</span></Link>
      </div>
    </div>
  );
}
