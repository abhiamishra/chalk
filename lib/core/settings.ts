import { eq } from "drizzle-orm";
import { db } from "./db";
import { settings, type Settings } from "./schema";

const SETTINGS_ID = 1;

/** Fetches the single settings row, creating it with defaults on first call. */
export async function getSettings(): Promise<Settings> {
  const existing = await db.select().from(settings).where(eq(settings.id, SETTINGS_ID)).limit(1);
  if (existing[0]) return existing[0];

  await db.insert(settings).values({ id: SETTINGS_ID }).onConflictDoNothing({ target: settings.id });
  const [row] = await db.select().from(settings).where(eq(settings.id, SETTINGS_ID)).limit(1);
  return row;
}

export async function updateSettings(
  patch: Partial<Omit<Settings, "id">>,
): Promise<Settings> {
  const [row] = await db
    .update(settings)
    .set(patch)
    .where(eq(settings.id, SETTINGS_ID))
    .returning();
  return row;
}
