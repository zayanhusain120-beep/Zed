import { Router, type IRouter } from "express";
import { db, screeningQuestionsTable, appSettingsTable } from "@workspace/db";
import { asc, eq } from "drizzle-orm";

const router: IRouter = Router();

const DEFAULT_QUESTIONS = [
  {
    order: 0,
    text: "What 3D modeling/CAD software do you use most?",
    type: "multi",
    image: null,
    options: ["Fusion 360", "SolidWorks", "Blender", "Autocad", "Rhino", "SketchUp", "Maya / 3ds Max", "Other"],
    correctAnswer: null,
  },
  {
    order: 1,
    text: "Have you designed models specifically for FDM 3D printing before?",
    type: "single",
    image: null,
    options: ["Yes, many times", "Yes, a few times", "I have only made visual/digital 3D models", "No"],
    correctAnswer: null,
  },
  {
    order: 2,
    text: "Approximate the time it would take you to create a 3D model of this building from scratch. Assume you can utilize Google Earth to get a 360° reference.",
    type: "single",
    image: "skill-1",
    options: ["1 - 2 hours", "2 - 4 hours", "4 - 6 hours", "6 - 8 hours"],
    correctAnswer: null,
  },
  {
    order: 3,
    text: "How comfortable are you with 3D modeling moving parts and mechanisms?",
    type: "single",
    image: null,
    options: ["Not confident", "A little confident", "Somewhat confident", "Mostly confident", "Very confident"],
    correctAnswer: null,
  },
  {
    order: 4,
    text: 'What is the context of the number "203" in the image below?',
    type: "single",
    image: "skill-2",
    options: ["Number of pieces", "Number of lines", "Number of layers", "Progress bar"],
    correctAnswer: "Number of layers",
  },
  {
    order: 5,
    text: "Which object below would a 3D printer have the most trouble with? Assume each object is printed at 0% infill.",
    type: "single",
    image: "skill-3",
    options: ["1", "2", "3", "4"],
    correctAnswer: null,
  },
  {
    order: 6,
    text: "What is the reason for your answer in the previous question?",
    type: "single",
    image: null,
    options: ["Temperature", "Humidity", "Magnetism", "Gravity"],
    correctAnswer: "Gravity",
  },
];

async function seedDefaults() {
  const existing = await db.select().from(screeningQuestionsTable).limit(1);
  if (existing.length === 0) {
    await db.insert(screeningQuestionsTable).values(DEFAULT_QUESTIONS);
  }
  const [setting] = await db.select().from(appSettingsTable).where(eq(appSettingsTable.key, "screening_pass_threshold"));
  if (!setting) {
    await db.insert(appSettingsTable).values({ key: "screening_pass_threshold", value: 60 });
  }
}

// Seed on module load
seedDefaults().catch(console.error);

async function getPassThreshold(): Promise<number> {
  const [row] = await db.select().from(appSettingsTable).where(eq(appSettingsTable.key, "screening_pass_threshold"));
  return typeof row?.value === "number" ? row.value : 60;
}

async function getQuestions() {
  return db.select().from(screeningQuestionsTable).orderBy(asc(screeningQuestionsTable.order));
}

function serializeQuestion(q: typeof screeningQuestionsTable.$inferSelect) {
  return {
    id: q.id,
    order: q.order,
    text: q.text,
    type: q.type,
    image: q.image ?? null,
    options: q.options as string[],
    correctAnswer: q.correctAnswer ?? null,
  };
}

// GET /screening — public (needed by signup flow)
router.get("/screening", async (_req, res): Promise<void> => {
  const [questions, threshold] = await Promise.all([getQuestions(), getPassThreshold()]);
  res.json({ questions: questions.map(serializeQuestion), passThreshold: threshold });
});

// PUT /screening — admin only
router.put("/screening", async (req: any, res): Promise<void> => {
  if (req.headers["x-role"] !== "admin") { res.status(403).json({ error: "Forbidden" }); return; }

  const { questions, passThreshold } = req.body as {
    questions: Array<{
      text: string;
      type: string;
      image?: string | null;
      options: string[];
      correctAnswer?: any;
    }>;
    passThreshold: number;
  };

  if (!Array.isArray(questions) || typeof passThreshold !== "number") {
    res.status(400).json({ error: "questions array and passThreshold number required" });
    return;
  }

  // Replace all questions
  await db.delete(screeningQuestionsTable);
  if (questions.length > 0) {
    await db.insert(screeningQuestionsTable).values(
      questions.map((q, i) => ({
        order: i,
        text: q.text,
        type: q.type,
        image: q.image ?? null,
        options: q.options,
        correctAnswer: q.correctAnswer ?? null,
      }))
    );
  }

  // Update threshold
  await db
    .insert(appSettingsTable)
    .values({ key: "screening_pass_threshold", value: passThreshold })
    .onConflictDoUpdate({ target: appSettingsTable.key, set: { value: passThreshold, updatedAt: new Date() } });

  const updated = await getQuestions();
  const updatedThreshold = await getPassThreshold();
  res.json({ questions: updated.map(serializeQuestion), passThreshold: updatedThreshold });
});

export { getQuestions, getPassThreshold, serializeQuestion };
export default router;
