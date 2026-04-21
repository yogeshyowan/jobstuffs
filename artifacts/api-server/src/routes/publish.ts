import { Router, type Request, type Response, type NextFunction } from "express";
import { db, blogsTable, testimonialsTable, usersTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import jwt from "jsonwebtoken";

const router = Router();
const JWT_SECRET = process.env["SESSION_SECRET"] ?? "jobstuffsai-secret-2024";
const PUBLISH_SECRET = (process.env["SESSION_SECRET"] ?? "jobstuffsai-secret-2024") + "_publish";

// ─── Auth helpers ─────────────────────────────────────────────────────────────
function requireAuth(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers["authorization"];
  if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Not authenticated." });
  try {
    const decoded = jwt.verify(auth.slice(7), JWT_SECRET) as { id: number };
    (req as any).user = decoded;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token." });
  }
}

function verifyPublishToken(token: string): boolean {
  try {
    const decoded = jwt.verify(token, PUBLISH_SECRET) as { publish: true };
    return !!decoded.publish;
  } catch {
    return false;
  }
}

const COLORS = [
  "bg-blue-500", "bg-purple-500", "bg-teal-500", "bg-amber-500",
  "bg-rose-500", "bg-green-500", "bg-indigo-500", "bg-pink-500",
];
function randomColor() { return COLORS[Math.floor(Math.random() * COLORS.length)]!; }

function slugify(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").slice(0, 80);
}

function initials(name: string) {
  return name.split(" ").map(w => w[0] ?? "").join("").slice(0, 2).toUpperCase();
}

// ─── GET /api/publish/token — generate a publish token (admin auth required) ─
router.get("/publish/token", requireAuth, (req, res) => {
  const token = jwt.sign({ publish: true }, PUBLISH_SECRET);
  const publishUrl = `${req.headers["origin"] ?? ""}/api/publish/blog`;
  res.json({ publishToken: token, publishUrl });
});

// ─── POST /api/publish/blog — blog writer posts a new article ─────────────────
// Token via header "x-publish-token" OR body field "publishToken"
router.post("/publish/blog", async (req, res): Promise<void> => {
  const token = (req.headers["x-publish-token"] as string) ?? req.body.publishToken;
  if (!token || !verifyPublishToken(token)) {
    res.status(401).json({ error: "Missing or invalid x-publish-token header." });
    return;
  }

  const {
    title, excerpt = "", content = "", author = "JobstuffsAI Team",
    category = "Career Tips", tags = "", imageUrl = "", featured = false,
    readTime, slug: rawSlug, color,
  } = req.body as {
    title?: string; excerpt?: string; content?: string; author?: string;
    category?: string; tags?: string; imageUrl?: string; featured?: boolean;
    readTime?: string; slug?: string; color?: string;
  };

  if (!title) { res.status(400).json({ error: "title is required" }); return; }

  const words = (content || excerpt).split(/\s+/).length;
  const mins = Math.max(1, Math.round(words / 200));
  const finalSlug = rawSlug ? slugify(rawSlug) : slugify(title) + "-" + Date.now();

  try {
    const existing = await db.select({ id: blogsTable.id }).from(blogsTable).where(eq(blogsTable.slug, finalSlug));
    if (existing.length > 0) {
      res.status(409).json({ error: "A post with this slug already exists. Provide a unique slug." });
      return;
    }

    const [post] = await db.insert(blogsTable).values({
      slug: finalSlug,
      title,
      excerpt,
      content,
      author,
      category,
      tags,
      imageUrl,
      featured: !!featured,
      published: true,
      color: color ?? randomColor(),
      readTime: readTime ?? `${mins} min read`,
      publishedAt: new Date(),
    }).returning();

    res.status(201).json({ success: true, post });
  } catch (err) {
    console.error("publish blog error:", err);
    res.status(500).json({ error: "Failed to publish blog post" });
  }
});

// ─── GET /api/blogs — public list of published posts ─────────────────────────
router.get("/blogs", async (_req, res): Promise<void> => {
  try {
    const posts = await db.select().from(blogsTable)
      .where(eq(blogsTable.published, true))
      .orderBy(desc(blogsTable.publishedAt));
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch blogs" });
  }
});

// ─── GET /api/blogs/:slug — single post ───────────────────────────────────────
router.get("/blogs/:slug", async (req, res): Promise<void> => {
  try {
    const [post] = await db.select().from(blogsTable)
      .where(and(eq(blogsTable.slug, req.params.slug!), eq(blogsTable.published, true)));
    if (!post) { res.status(404).json({ error: "Post not found" }); return; }
    res.json(post);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch blog post" });
  }
});

// ─── DELETE /api/blogs/:id — delete post (admin auth required) ────────────────
router.delete("/blogs/:id", requireAuth, async (req, res): Promise<void> => {
  try {
    await db.delete(blogsTable).where(eq(blogsTable.id, Number(req.params.id)));
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Failed to delete post" });
  }
});

// ─── GET /api/testimonials — public approved testimonials ─────────────────────
router.get("/testimonials", async (_req, res): Promise<void> => {
  try {
    const rows = await db.select().from(testimonialsTable)
      .where(eq(testimonialsTable.approved, true))
      .orderBy(desc(testimonialsTable.createdAt));
    res.json(rows);
  } catch {
    res.status(500).json({ error: "Failed to fetch testimonials" });
  }
});

// ─── POST /api/testimonials — user submits a review ──────────────────────────
router.post("/testimonials", async (req, res): Promise<void> => {
  const { name, role = "", company = "", rating = 5, text } = req.body as {
    name?: string; role?: string; company?: string; rating?: number; text?: string;
  };

  if (!name || !text) { res.status(400).json({ error: "name and text are required" }); return; }
  if (text.length < 20) { res.status(400).json({ error: "Review must be at least 20 characters" }); return; }
  if (rating < 1 || rating > 5) { res.status(400).json({ error: "Rating must be 1-5" }); return; }

  try {
    const [row] = await db.insert(testimonialsTable).values({
      name,
      role,
      company,
      text,
      rating: Number(rating),
      avatar: initials(name),
      color: randomColor(),
      approved: false,
      source: "user",
    }).returning();
    res.status(201).json({ success: true, message: "Thank you! Your review has been submitted for approval.", id: row.id });
  } catch (err) {
    res.status(500).json({ error: "Failed to submit review" });
  }
});

// ─── PATCH /api/testimonials/:id/approve — approve a review (admin) ──────────
router.patch("/testimonials/:id/approve", requireAuth, async (req, res): Promise<void> => {
  try {
    await db.update(testimonialsTable).set({ approved: true }).where(eq(testimonialsTable.id, Number(req.params.id)));
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Failed to approve testimonial" });
  }
});

// ─── DELETE /api/testimonials/:id — delete (admin) ───────────────────────────
router.delete("/testimonials/:id", requireAuth, async (req, res): Promise<void> => {
  try {
    await db.delete(testimonialsTable).where(eq(testimonialsTable.id, Number(req.params.id)));
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Failed to delete testimonial" });
  }
});

export default router;
