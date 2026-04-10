import { useState, type FormEvent } from "react";
import { Mail, MessageSquare, Briefcase, HelpCircle, Send, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const TOPICS = [
  { value: "general", label: "General Enquiry", icon: MessageSquare },
  { value: "support", label: "Technical Support", icon: HelpCircle },
  { value: "billing", label: "Billing & Account", icon: Briefcase },
  { value: "partnership", label: "Partnership / Business", icon: Mail },
];

export default function Contact() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("general");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
    }, 1200);
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Contact Us</h1>
        <p className="text-muted-foreground">We'd love to hear from you. Our team typically responds within 24 hours.</p>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="space-y-6">
          <div>
            <h2 className="font-semibold mb-4">Get in touch</h2>
            <div className="space-y-3">
              {[
                { icon: Mail, label: "General", value: "hello@jobstuffs.site" },
                { icon: HelpCircle, label: "Support", value: "support@jobstuffs.site" },
                { icon: Briefcase, label: "Business", value: "partnerships@jobstuffs.site" },
                { icon: Mail, label: "Privacy", value: "privacy@jobstuffs.site" },
              ].map(item => (
                <div key={item.label} className="flex items-center gap-3 text-sm">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <item.icon className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">{item.label}</div>
                    <div className="font-medium">{item.value}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border rounded-xl p-4 space-y-2">
            <h3 className="font-semibold text-sm">Response times</h3>
            <div className="space-y-1.5 text-xs text-muted-foreground">
              <div className="flex justify-between"><span>General enquiries</span><span className="font-medium text-foreground">24 hrs</span></div>
              <div className="flex justify-between"><span>Technical support</span><span className="font-medium text-foreground">12 hrs</span></div>
              <div className="flex justify-between"><span>Business enquiries</span><span className="font-medium text-foreground">48 hrs</span></div>
            </div>
          </div>

          <div className="border rounded-xl p-4 space-y-2 bg-primary/5">
            <h3 className="font-semibold text-sm">Before you contact us</h3>
            <p className="text-xs text-muted-foreground">
              Check our <a href="/blog" className="text-primary hover:underline">blog</a> and <a href="/service-terms" className="text-primary hover:underline">service terms</a> — many common questions are answered there.
            </p>
          </div>
        </div>

        <div className="lg:col-span-2">
          {submitted ? (
            <div className="h-full flex items-center justify-center">
              <div className="text-center space-y-4 py-12">
                <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle className="h-8 w-8 text-green-500" />
                </div>
                <h2 className="text-xl font-bold">Message sent!</h2>
                <p className="text-muted-foreground text-sm max-w-xs">
                  Thanks for reaching out, {name.split(" ")[0]}. We'll get back to you at {email} within 24 hours.
                </p>
                <Button variant="outline" onClick={() => { setSubmitted(false); setName(""); setEmail(""); setMessage(""); }}>
                  Send another message
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="bg-card border rounded-2xl p-6 space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="name">Full name</Label>
                  <Input id="name" placeholder="Jane Smith" value={name} onChange={e => setName(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email address</Label>
                  <Input id="email" type="email" placeholder="jane@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Topic</Label>
                <div className="grid grid-cols-2 gap-2">
                  {TOPICS.map(t => {
                    const Icon = t.icon;
                    return (
                      <button key={t.value} type="button" onClick={() => setTopic(t.value)}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-all text-left ${
                          topic === t.value
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border hover:border-primary/50 text-muted-foreground hover:text-foreground"
                        }`}>
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="message">Message</Label>
                <Textarea id="message" placeholder="Tell us how we can help..." rows={5}
                  value={message} onChange={e => setMessage(e.target.value)} required className="resize-none" />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                <Send className="h-4 w-4 mr-2" />
                {loading ? "Sending…" : "Send message"}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
