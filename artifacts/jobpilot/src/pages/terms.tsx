import { Link } from "wouter";
import { FileText } from "lucide-react";

const LAST_UPDATED = "10 April 2026";

export default function Terms() {
  return (
    <div className="max-w-3xl mx-auto space-y-8 py-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center">
          <FileText className="h-5 w-5 text-green-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Terms & Conditions</h1>
          <p className="text-muted-foreground text-sm">Last updated: {LAST_UPDATED}</p>
        </div>
      </div>

      <p className="text-muted-foreground leading-relaxed">
        These Terms and Conditions ("Terms") govern your use of <strong>jobstuffs.site</strong> and all services provided by <strong>JobStuffs AI</strong>. By accessing or using our platform, you agree to be bound by these Terms.
      </p>

      {[
        {
          title: "1. Acceptance of Terms",
          content: `By creating an account or using any feature of JobStuffs AI, you confirm that you are at least 16 years old, you have read and understood these Terms, and you agree to comply with them. If you do not agree, please do not use our service.`
        },
        {
          title: "2. Description of Service",
          content: `JobStuffs AI provides AI-powered career tools including but not limited to:
• Resume building and tailoring
• Job search assistance
• Skill gap analysis
• Interview preparation
• Candidate sourcing tools
• Networking management

These services are provided "as is" and may be updated or modified at any time.`
        },
        {
          title: "3. User Accounts",
          content: `You are responsible for:
• Maintaining the confidentiality of your account credentials.
• All activities that occur under your account.
• Providing accurate and up-to-date registration information.

We reserve the right to suspend or terminate accounts that violate these Terms.`
        },
        {
          title: "4. Acceptable Use",
          content: `You agree NOT to:
• Use the service for any unlawful purpose.
• Upload content that is harmful, offensive, or infringes on third-party rights.
• Attempt to reverse-engineer, scrape, or extract data from our platform.
• Use our AI tools to generate misleading or fraudulent application materials.
• Impersonate another person or entity.
• Transmit malware or any harmful code.`
        },
        {
          title: "5. Intellectual Property",
          content: `All content, features, and functionality of JobStuffs AI — including AI models, design, code, and branding — are the exclusive property of JobStuffs AI and protected by applicable intellectual property laws.

Content you upload (resumes, job descriptions, etc.) remains your property. By uploading content, you grant us a limited licence to process it solely to provide the service to you.`
        },
        {
          title: "6. AI-Generated Content",
          content: `Our AI tools generate content based on inputs you provide. You acknowledge that:
• AI-generated content may not always be accurate or suitable for your specific situation.
• You are solely responsible for reviewing, editing, and using any AI-generated content.
• We do not guarantee employment outcomes or interview success.`
        },
        {
          title: "7. Privacy",
          content: `Your use of JobStuffs AI is also governed by our Privacy Policy, which is incorporated into these Terms by reference.`
        },
        {
          title: "8. Disclaimers",
          content: `JobStuffs AI is provided on an "as is" and "as available" basis. We make no warranties, express or implied, regarding:
• The accuracy or completeness of AI-generated content.
• Uninterrupted or error-free service.
• Fitness for a particular purpose.`
        },
        {
          title: "9. Limitation of Liability",
          content: `To the maximum extent permitted by law, JobStuffs AI shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising from your use of the service — even if we have been advised of the possibility of such damages.`
        },
        {
          title: "10. Modifications to Terms",
          content: `We reserve the right to modify these Terms at any time. We will provide notice of significant changes by updating the date at the top of this page. Continued use of the service after changes take effect constitutes your acceptance of the new Terms.`
        },
        {
          title: "11. Governing Law",
          content: `These Terms shall be governed by and construed in accordance with applicable laws. Any disputes arising from these Terms shall be resolved through good-faith negotiation first, followed by appropriate legal proceedings if necessary.`
        },
        {
          title: "12. Contact",
          content: `Questions about these Terms? Contact us at legal@jobstuffs.site or via our contact page.`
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
        <Link href="/privacy"><span className="hover:text-primary cursor-pointer underline">Privacy Policy</span></Link>
        <Link href="/service-terms"><span className="hover:text-primary cursor-pointer underline">Service Terms</span></Link>
        <Link href="/contact"><span className="hover:text-primary cursor-pointer underline">Contact Us</span></Link>
      </div>
    </div>
  );
}
