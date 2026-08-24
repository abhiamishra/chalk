import { eq } from "drizzle-orm";
import { db } from "./db";
import { settings, userSettings, type Settings, type UserSettings } from "./schema";

const SETTINGS_ID = 1;

/** Fetches the single global settings row (API key, model), creating it with
 * defaults on first call. */
export async function getGlobalSettings(): Promise<Settings> {
  const existing = await db.select().from(settings).where(eq(settings.id, SETTINGS_ID)).limit(1);
  if (existing[0]) return existing[0];

  await db.insert(settings).values({ id: SETTINGS_ID }).onConflictDoNothing({ target: settings.id });
  const [row] = await db.select().from(settings).where(eq(settings.id, SETTINGS_ID)).limit(1);
  return row;
}

export async function updateGlobalSettings(
  patch: Partial<Omit<Settings, "id">>,
): Promise<Settings> {
  await getGlobalSettings();
  const [row] = await db
    .update(settings)
    .set(patch)
    .where(eq(settings.id, SETTINGS_ID))
    .returning();
  return row;
}

/** Fetches a user's settings row, creating it with defaults on first call. */
export async function getUserSettings(userId: number): Promise<UserSettings> {
  const existing = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);
  if (existing[0]) return existing[0];

  await db.insert(userSettings).values({ userId }).onConflictDoNothing({ target: userSettings.userId });
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
  return row;
}

export async function updateUserSettings(
  userId: number,
  patch: Partial<Omit<UserSettings, "id" | "userId">>,
): Promise<UserSettings> {
  await getUserSettings(userId);
  const [row] = await db
    .update(userSettings)
    .set(patch)
    .where(eq(userSettings.userId, userId))
    .returning();
  return row;
}
