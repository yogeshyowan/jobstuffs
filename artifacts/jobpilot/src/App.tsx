import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { Layout } from "@/components/layout";

import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Jobs from "@/pages/jobs";
import Resumes from "@/pages/resumes";
import Applications from "@/pages/applications";
import Contacts from "@/pages/contacts";
import Interviews from "@/pages/interviews";
import Skills from "@/pages/skills";
import AISearch from "@/pages/ai-search";
import ResumeAdjust from "@/pages/resume-adjust";
import InterviewFaqAI from "@/pages/interview-faq-ai";
import ResumeBuilder from "@/pages/resume-builder";

const queryClient = new QueryClient();

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/ai-search" component={AISearch} />
        <Route path="/jobs" component={Jobs} />
        <Route path="/resumes" component={Resumes} />
        <Route path="/applications" component={Applications} />
        <Route path="/contacts" component={Contacts} />
        <Route path="/interviews" component={Interviews} />
        <Route path="/skills" component={Skills} />
        <Route path="/resume-adjust" component={ResumeAdjust} />
        <Route path="/interview-faq-ai" component={InterviewFaqAI} />
        <Route path="/resume-builder" component={ResumeBuilder} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
          <SonnerToaster richColors />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
