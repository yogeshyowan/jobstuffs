import { Link } from "wouter";
import { ScrollText } from "lucide-react";

const LAST_UPDATED = "10 April 2026";

export default function ServiceTerms() {
  return (
    <div className="max-w-3xl mx-auto space-y-8 py-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
          <ScrollText className="h-5 w-5 text-purple-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Service Terms</h1>
          <p className="text-muted-foreground text-sm">Last updated: {LAST_UPDATED}</p>
        </div>
      </div>

      <p className="text-muted-foreground leading-relaxed">
        These Service Terms supplement our <Link href="/terms"><span className="text-primary underline cursor-pointer">Terms & Conditions</span></Link> and govern the specific AI-powered services offered by <strong>JobStuffs AI</strong>. By using any of our services, you agree to these Service Terms.
      </p>

      {[
        {
          title: "1. Service Availability",
          content: `We aim to provide 99% uptime but do not guarantee uninterrupted access. Scheduled maintenance will be communicated in advance where possible. We reserve the right to suspend or modify any service at any time with reasonable notice.`
        },
        {
          title: "2. AI Service Descriptions",
          content: `**FindJobsAI**: Searches job boards and matches them against your resume. Results are AI-curated and may not include all available positions.

**FindCandidatesAI**: Generates Boolean search strings and candidate profiles based on job descriptions. Results are suggestions only — verification is the user's responsibility.

**FindSkillGapsAI**: Compares resume skills to job requirements and provides gap analysis. This is advisory only and does not guarantee role suitability.

**ResumeAdjustAI**: Tailors resume content for specific roles using AI. Users must review all outputs before submitting to employers.

**ResumeBuilderAI**: Generates professional resumes from user inputs. Accuracy of information entered is the user's sole responsibility.

**InterviewFAQAI**: Generates probable interview questions and model answers. These are AI predictions and not guarantees of actual interview content.

**AI Network Search**: Assists in organising professional contacts and outreach. Users are responsible for the legality and accuracy of all outreach activities.`
        },
        {
          title: "3. Data Usage for AI Services",
          content: `When you use our AI services:
• Your inputs (resumes, job descriptions, etc.) are processed by third-party AI models (primarily OpenAI GPT-4).
• Data is transmitted securely and is not stored by AI providers beyond their stated retention windows.
• We do not use your data to fine-tune or train AI models.
• You retain full ownership of content you create using our tools.`
        },
        {
          title: "4. Rate Limits & Fair Use",
          content: `To ensure fair access for all users, we may apply rate limits to AI-powered features. Excessive or automated use that degrades service for other users may result in temporary or permanent account suspension.`
        },
        {
          title: "5. No Professional Advice",
          content: `JobStuffs AI provides career assistance tools, not professional career counselling, legal advice, or employment guarantees. AI-generated content should be used as a starting point and reviewed critically before use. We are not responsible for hiring decisions made by employers.`
        },
        {
          title: "6. Third-Party Job Data",
          content: `Job listings surfaced through FindJobsAI are sourced from third-party APIs (JSearch / RapidAPI). We do not verify the accuracy, legitimacy, or currency of any job posting. Always verify opportunities directly with the employer.`
        },
        {
          title: "7. User Responsibilities",
          content: `You agree to:
• Only upload content you own or have permission to use.
• Not misrepresent qualifications in AI-generated content.
• Review all AI outputs before submitting to employers or third parties.
• Comply with the terms of job boards and professional networks when using our tools.`
        },
        {
          title: "8. Refunds & Billing",
          content: `JobStuffs AI is currently offered free of charge. If paid tiers are introduced in the future, separate billing terms will be provided at that time.`
        },
        {
          title: "9. Termination of Service",
          content: `We may terminate or suspend your access to the service immediately, without prior notice, if you breach these Service Terms or our Terms & Conditions. Upon termination, your right to use the service will cease immediately.`
        },
        {
          title: "10. Contact",
          content: `For service-related enquiries, contact us at support@jobstuffs.site.`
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
        <Link href="/terms"><span className="hover:text-primary cursor-pointer underline">Terms & Conditions</span></Link>
        <Link href="/contact"><span className="hover:text-primary cursor-pointer underline">Contact Us</span></Link>
      </div>
    </div>
  );
}
