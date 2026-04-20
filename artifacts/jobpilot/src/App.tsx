import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { Layout } from "@/components/layout";
import { AuthProvider } from "@/hooks/use-auth";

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
import Login from "@/pages/login";
import Signup from "@/pages/signup";
import Privacy from "@/pages/privacy";
import Terms from "@/pages/terms";
import ServiceTerms from "@/pages/service-terms";
import Blog from "@/pages/blog";
import Contact from "@/pages/contact";
import Testimonials from "@/pages/testimonials";
import AutoApply from "@/pages/auto-apply";
import LoopApply from "@/pages/loop-apply";
import AutofillProfile from "@/pages/autofill-profile";
import ZapierSetup from "@/pages/zapier-setup";
import ATSCheck from "@/pages/ats-check";
import RecruiterVideoInterview from "@/pages/recruiter-video-interview";
import RecruiterAssess from "@/pages/recruiter-assess";
import RecruiterSource from "@/pages/recruiter-source";
import RecruiterBooleanSearch from "@/pages/recruiter-boolean-search";
import RecruiterChat from "@/pages/recruiter-chat";
import RecruiterTalentAnalytics from "@/pages/recruiter-talent-analytics";
import RecruiterWorkforcePlan from "@/pages/recruiter-workforce-plan";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/signup" component={Signup} />
      <Route>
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
            <Route path="/privacy" component={Privacy} />
            <Route path="/terms" component={Terms} />
            <Route path="/service-terms" component={ServiceTerms} />
            <Route path="/blog" component={Blog} />
            <Route path="/contact" component={Contact} />
            <Route path="/testimonials" component={Testimonials} />
            <Route path="/auto-apply" component={AutoApply} />
            <Route path="/loop-apply" component={LoopApply} />
            <Route path="/autofill-profile" component={AutofillProfile} />
            <Route path="/zapier-setup" component={ZapierSetup} />
            <Route path="/ats-check" component={ATSCheck} />
            <Route path="/recruiter/find-candidates" component={Jobs} />
            <Route path="/recruiter/video-interview" component={RecruiterVideoInterview} />
            <Route path="/recruiter/assess" component={RecruiterAssess} />
            <Route path="/recruiter/source" component={RecruiterSource} />
            <Route path="/recruiter/boolean-search" component={RecruiterBooleanSearch} />
            <Route path="/recruiter/chat" component={RecruiterChat} />
            <Route path="/recruiter/talent-analytics" component={RecruiterTalentAnalytics} />
            <Route path="/recruiter/workforce-plan" component={RecruiterWorkforcePlan} />
            <Route component={NotFound} />
          </Switch>
        </Layout>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AuthProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router />
            </WouterRouter>
            <Toaster />
            <SonnerToaster richColors />
          </AuthProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
