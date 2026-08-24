/**
 * Creates a user, or resets the password of an existing one:
 *
 *   npm run user:add -- <username>
 *
 * Prompts for the password (hidden). Run against production with
 * `railway run npm run user:add -- <username>`.
 */
import { hash } from "bcryptjs";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { users } from "../lib/core/schema";

// Non-interactive stdin (piped input, some remote shells) can't hide
// keystrokes -- read plain lines instead. A hand-rolled queue (rather than
// readline) because a piped chunk containing both prompt answers arrives as
// one "data" event: readline emits every "line" it finds in that chunk
// synchronously, so a second `rl.question()` call made after awaiting the
// first would already have missed the second line.
function createPipedLineReader(stdin: NodeJS.ReadStream) {
  let buffer = "";
  const pendingLines: string[] = [];
  const waiters: ((line: string) => void)[] = [];
  stdin.setEncoding("utf8");
  stdin.on("data", (chunk: string) => {
    buffer += chunk;
    let newlineIndex: number;
    while ((newlineIndex = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newlineIndex).replace(/\r$/, "");
      buffer = buffer.slice(newlineIndex + 1);
      const waiter = waiters.shift();
      if (waiter) waiter(line);
      else pendingLines.push(line);
    }
  });
  return function readLine(): Promise<string> {
    const line = pendingLines.shift();
    if (line !== undefined) return Promise.resolve(line);
    return new Promise((resolve) => waiters.push(resolve));
  };
}

const pipedInput = process.stdin.isTTY ? null : createPipedLineReader(process.stdin);

function promptHidden(question: string): Promise<string> {
  const stdin = process.stdin;

  if (pipedInput) {
    process.stdout.write(question);
    return pipedInput().then((line) => {
      process.stdout.write("\n");
      return line;
    });
  }

  return new Promise((resolve) => {
    process.stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (char: string) => {
      if (char === "\r" || char === "\n") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off("data", onData);
        process.stdout.write("\n");
        resolve(value);
      } else if (char === "\u0003" /* Ctrl-C */) {
        process.exit(1);
      } else if (char === "\u007f" /* backspace */ || char === "\b") {
        value = value.slice(0, -1);
      } else {
        value += char;
      }
    };
    stdin.on("data", onData);
  });
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }
  const username = process.argv[2]?.trim().toLowerCase();
  if (!username || !/^[a-z0-9_-]{2,32}$/.test(username)) {
    throw new Error("Usage: npm run user:add -- <username>  (2-32 chars: a-z, 0-9, -, _)");
  }

  const password = await promptHidden(`Password for "${username}": `);
  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters.");
  }
  const confirm = await promptHidden("Confirm password: ");
  if (password !== confirm) {
    throw new Error("Passwords do not match.");
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool);
  const passwordHash = await hash(password, 10);

  const [row] = await db
    .insert(users)
    .values({ username, passwordHash })
    .onConflictDoUpdate({ target: users.username, set: { passwordHash } })
    .returning({ id: users.id, createdAt: users.createdAt });
  await pool.end();

  console.log(`User "${username}" (id ${row.id}) is ready — password ${row.createdAt.getTime() < Date.now() - 5000 ? "reset" : "set"}.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
