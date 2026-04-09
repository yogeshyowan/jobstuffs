import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, interviewPrepsTable } from "@workspace/db";
import {
  CreateInterviewPrepBody,
  GetInterviewPrepParams,
  GetInterviewPrepResponse,
  UpdateInterviewPrepParams,
  UpdateInterviewPrepBody,
  UpdateInterviewPrepResponse,
  DeleteInterviewPrepParams,
  ListInterviewPrepsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/interviews", async (_req, res): Promise<void> => {
  const preps = await db.select().from(interviewPrepsTable).orderBy(interviewPrepsTable.createdAt);
  res.json(ListInterviewPrepsResponse.parse(preps));
});

router.post("/interviews", async (req, res): Promise<void> => {
  const parsed = CreateInterviewPrepBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [prep] = await db.insert(interviewPrepsTable).values(parsed.data).returning();
  res.status(201).json(GetInterviewPrepResponse.parse(prep));
});

router.get("/interviews/:id", async (req, res): Promise<void> => {
  const params = GetInterviewPrepParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [prep] = await db.select().from(interviewPrepsTable).where(eq(interviewPrepsTable.id, params.data.id));
  if (!prep) {
    res.status(404).json({ error: "Interview prep not found" });
    return;
  }

  res.json(GetInterviewPrepResponse.parse(prep));
});

router.patch("/interviews/:id", async (req, res): Promise<void> => {
  const params = UpdateInterviewPrepParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateInterviewPrepBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [prep] = await db.update(interviewPrepsTable).set(parsed.data).where(eq(interviewPrepsTable.id, params.data.id)).returning();
  if (!prep) {
    res.status(404).json({ error: "Interview prep not found" });
    return;
  }

  res.json(UpdateInterviewPrepResponse.parse(prep));
});

router.delete("/interviews/:id", async (req, res): Promise<void> => {
  const params = DeleteInterviewPrepParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [prep] = await db.delete(interviewPrepsTable).where(eq(interviewPrepsTable.id, params.data.id)).returning();
  if (!prep) {
    res.status(404).json({ error: "Interview prep not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
