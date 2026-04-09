import { Router, type IRouter } from "express";
import { sql, eq, desc, gte } from "drizzle-orm";
import { db, jobsTable, applicationsTable, resumesTable, contactsTable, activitiesTable, interviewPrepsTable } from "@workspace/db";
import {
  GetDashboardSummaryResponse,
  GetRecentActivityResponse,
  GetApplicationStatsResponse,
  GetUpcomingInterviewsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const [jobCount] = await db.select({ count: sql<number>`count(*)::int` }).from(jobsTable);
  const [appCount] = await db.select({ count: sql<number>`count(*)::int` }).from(applicationsTable);
  const [activeApps] = await db.select({ count: sql<number>`count(*)::int` }).from(applicationsTable)
    .where(sql`${applicationsTable.status} NOT IN ('rejected', 'withdrawn')`);
  const [interviewCount] = await db.select({ count: sql<number>`count(*)::int` }).from(applicationsTable)
    .where(eq(applicationsTable.status, "interview_scheduled"));
  const [offerCount] = await db.select({ count: sql<number>`count(*)::int` }).from(applicationsTable)
    .where(eq(applicationsTable.status, "offered"));
  const [resumeCount] = await db.select({ count: sql<number>`count(*)::int` }).from(resumesTable);
  const [contactCount] = await db.select({ count: sql<number>`count(*)::int` }).from(contactsTable);

  const [avgScore] = await db.select({ avg: sql<number>`COALESCE(AVG(${jobsTable.matchScore}), 0)::int` }).from(jobsTable)
    .where(sql`${jobsTable.matchScore} IS NOT NULL`);

  res.json(GetDashboardSummaryResponse.parse({
    totalJobs: jobCount.count,
    totalApplications: appCount.count,
    activeApplications: activeApps.count,
    interviewsScheduled: interviewCount.count,
    offersReceived: offerCount.count,
    resumeCount: resumeCount.count,
    contactCount: contactCount.count,
    avgMatchScore: avgScore.avg,
  }));
});

router.get("/dashboard/recent-activity", async (_req, res): Promise<void> => {
  const activities = await db.select().from(activitiesTable).orderBy(desc(activitiesTable.createdAt)).limit(20);
  res.json(GetRecentActivityResponse.parse(activities));
});

router.get("/dashboard/application-stats", async (_req, res): Promise<void> => {
  const statusCounts = await db
    .select({
      status: applicationsTable.status,
      count: sql<number>`count(*)::int`,
    })
    .from(applicationsTable)
    .groupBy(applicationsTable.status);

  const statusMap: Record<string, number> = {};
  for (const row of statusCounts) {
    statusMap[row.status] = row.count;
  }

  const fourWeeksAgo = new Date();
  fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28);

  const weeklyData = await db
    .select({
      week: sql<string>`to_char(date_trunc('week', ${applicationsTable.createdAt}), 'YYYY-MM-DD')`,
      count: sql<number>`count(*)::int`,
    })
    .from(applicationsTable)
    .where(gte(applicationsTable.createdAt, fourWeeksAgo))
    .groupBy(sql`date_trunc('week', ${applicationsTable.createdAt})`)
    .orderBy(sql`date_trunc('week', ${applicationsTable.createdAt})`);

  res.json(GetApplicationStatsResponse.parse({
    draft: statusMap["draft"] ?? 0,
    submitted: statusMap["submitted"] ?? 0,
    underReview: statusMap["under_review"] ?? 0,
    interviewScheduled: statusMap["interview_scheduled"] ?? 0,
    offered: statusMap["offered"] ?? 0,
    rejected: statusMap["rejected"] ?? 0,
    withdrawn: statusMap["withdrawn"] ?? 0,
    weeklyApplications: weeklyData,
  }));
});

router.get("/dashboard/upcoming-interviews", async (_req, res): Promise<void> => {
  const apps = await db
    .select()
    .from(applicationsTable)
    .where(eq(applicationsTable.status, "interview_scheduled"))
    .orderBy(applicationsTable.updatedAt)
    .limit(10);

  const upcoming = apps.map(app => ({
    id: app.id,
    jobTitle: app.jobTitle,
    company: app.company,
    interviewDate: app.updatedAt.toISOString(),
    type: "Interview",
    notes: app.notes,
  }));

  res.json(GetUpcomingInterviewsResponse.parse(upcoming));
});

export default router;
