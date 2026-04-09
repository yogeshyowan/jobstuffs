import { useState } from "react";
import { useListResumes, useListJobs, useAnalyzeSkillGaps } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Wand2, CheckCircle2, XCircle, AlertTriangle, ArrowRight } from "lucide-react";

export default function Skills() {
  const [selectedResume, setSelectedResume] = useState<string>("");
  const [selectedJob, setSelectedJob] = useState<string>("");

  const { data: resumes } = useListResumes();
  const { data: jobs } = useListJobs();

  const analyzeGaps = useAnalyzeSkillGaps();

  const analysis = analyzeGaps.data;

  const handleAnalyze = () => {
    if (selectedResume && selectedJob) {
      analyzeGaps.mutate({
        data: { resumeId: Number(selectedResume), jobId: Number(selectedJob) },
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Skill Gap Analysis</h1>
        <p className="text-muted-foreground">Compare your skills against job requirements</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Analyze Your Fit</CardTitle>
          <CardDescription>Select a resume and a target job to see how well your skills match</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="grid gap-2">
              <Label>Resume</Label>
              <Select value={selectedResume} onValueChange={setSelectedResume}>
                <SelectTrigger data-testid="select-resume"><SelectValue placeholder="Choose a resume" /></SelectTrigger>
                <SelectContent>
                  {resumes?.map((r) => <SelectItem key={r.id} value={String(r.id)}>{r.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Target Job</Label>
              <Select value={selectedJob} onValueChange={setSelectedJob}>
                <SelectTrigger data-testid="select-job"><SelectValue placeholder="Choose a job" /></SelectTrigger>
                <SelectContent>
                  {jobs?.map((j) => <SelectItem key={j.id} value={String(j.id)}>{j.title} - {j.company}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button
                onClick={handleAnalyze}
                disabled={!selectedResume || !selectedJob || analyzeGaps.isPending}
                className="w-full"
                data-testid="button-analyze"
              >
                {analyzeGaps.isPending ? "Analyzing..." : "Analyze Skills"}
                <Wand2 className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {analysis && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                Overall Match Score
                <span className={`text-3xl font-bold ${analysis.overallScore >= 70 ? "text-green-500" : analysis.overallScore >= 40 ? "text-yellow-500" : "text-red-500"}`}>
                  {analysis.overallScore}%
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Progress value={analysis.overallScore} className="h-3" />
              <p className="text-sm text-muted-foreground mt-2">
                {analysis.overallScore >= 70 ? "Great match! You have most of the required skills." :
                 analysis.overallScore >= 40 ? "Decent match. There are some areas to improve." :
                 "There's a significant gap. Consider upskilling before applying."}
              </p>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                  Your Skills ({analysis.currentSkills.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {analysis.currentSkills.map((skill, i) => {
                    const isMatched = analysis.requiredSkills.some(r =>
                      r.toLowerCase().includes(skill.toLowerCase()) || skill.toLowerCase().includes(r.toLowerCase())
                    );
                    return (
                      <Badge
                        key={i}
                        variant={isMatched ? "default" : "secondary"}
                        className={isMatched ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" : ""}
                      >
                        {skill}
                      </Badge>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-yellow-500" />
                  Required Skills ({analysis.requiredSkills.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {analysis.requiredSkills.map((skill, i) => {
                    const isMissing = analysis.missingSkills.some(m =>
                      m.toLowerCase() === skill.toLowerCase()
                    );
                    return (
                      <Badge
                        key={i}
                        variant="outline"
                        className={isMissing ? "border-red-300 text-red-700 dark:border-red-800 dark:text-red-300" : "border-green-300 text-green-700 dark:border-green-800 dark:text-green-300"}
                      >
                        {isMissing && <XCircle className="h-3 w-3 mr-1" />}
                        {!isMissing && <CheckCircle2 className="h-3 w-3 mr-1" />}
                        {skill}
                      </Badge>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          {analysis.missingSkills.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <XCircle className="h-5 w-5 text-red-500" />
                  Missing Skills ({analysis.missingSkills.length})
                </CardTitle>
                <CardDescription>Skills you need to develop for this role</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analysis.missingSkills.map((skill, i) => (
                    <div key={i} className="flex items-center gap-3 p-3 rounded-md bg-red-50 dark:bg-red-950/20">
                      <XCircle className="h-4 w-4 text-red-500 shrink-0" />
                      <span className="font-medium text-sm">{skill}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {analysis.recommendations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Recommendations</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analysis.recommendations.map((rec, i) => (
                    <div key={i} className="flex items-start gap-3 text-sm">
                      <ArrowRight className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                      <span>{rec}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {!analysis && !analyzeGaps.isPending && (
        <Card className="p-12 text-center">
          <div className="text-muted-foreground space-y-2">
            <Wand2 className="h-12 w-12 mx-auto opacity-20" />
            <p className="text-lg font-medium">Select a resume and job to analyze</p>
            <p className="text-sm">We'll show you how well your skills match the job requirements</p>
          </div>
        </Card>
      )}
    </div>
  );
}
