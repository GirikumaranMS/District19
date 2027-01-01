import readline from "readline";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db/prisma";
import { validateTechPasswordStrength, type TechRole } from "@/lib/tech/auth";

function parseArg(flag: string): string | undefined {
  const exact = process.argv.find((a) => a.startsWith(`${flag}=`));
  if (exact) return exact.slice(flag.length + 1).trim();
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1] && !process.argv[idx + 1].startsWith("--")) {
    return process.argv[idx + 1].trim();
  }
  return undefined;
}

async function promptLine(question: string, hidden = false): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: true,
  });

  return new Promise((resolve) => {
    if (!hidden) {
      rl.question(question, (ans) => {
        rl.close();
        resolve(ans.trim());
      });
      return;
    }

    process.stdout.write(question);
    let value = "";
    const stdin = process.stdin;
    const onData = (chunk: Buffer) => {
      const ch = chunk.toString("utf8");
      if (ch === "\n" || ch === "\r" || ch === "\u0004") {
        stdin.setRawMode?.(false);
        stdin.pause();
        stdin.removeListener("data", onData);
        process.stdout.write("\n");
        rl.close();
        resolve(value.trim());
      } else if (ch === "\u0003") {
        process.exit(1);
      } else if (ch === "\b" || ch === "\u007f") {
        value = value.slice(0, -1);
      } else {
        value += ch;
      }
    };
    stdin.resume();
    stdin.setRawMode?.(true);
    stdin.on("data", onData);
  });
}

async function main() {
  const rawEmail = parseArg("--email") || (await promptLine("Tech account email: "));
  const email = rawEmail.toLowerCase().trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error("ERROR: A valid email address is required.");
    process.exit(1);
  }

  const rawName = parseArg("--name") || (await promptLine("Display name: "));
  const name = rawName.trim() || "District19 Developer";

  const rawRole = (parseArg("--role") || (await promptLine("Role (DEVELOPER | VIEWER) [DEVELOPER]: ")) || "DEVELOPER")
    .trim()
    .toUpperCase();
  if (rawRole !== "DEVELOPER" && rawRole !== "VIEWER") {
    console.error("ERROR: Role must be DEVELOPER or VIEWER.");
    process.exit(1);
  }
  const role = rawRole as TechRole;

  const password =
    parseArg("--password") ||
    process.env.TECH_BOOTSTRAP_PASSWORD?.trim() ||
    (await promptLine("Strong password (min 12 chars, upper/lower/digit/symbol): ", true));

  const pwError = validateTechPasswordStrength(password);
  if (pwError) {
    console.error(`ERROR: ${pwError}`);
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const existing = await prisma.techUser.findUnique({ where: { email } });
  const reset2fa = process.argv.includes("--reset-2fa");

  const saved = existing
    ? await prisma.techUser.update({
        where: { id: existing.id },
        data: {
          name,
          role,
          passwordHash,
          isActive: true,
          failedLoginAttempts: 0,
          lockedUntil: null,
          tokenVersion: { increment: 1 },
          ...(reset2fa
            ? {
                twoFactorSecret: null,
                twoFactorEnabled: false,
                lastTotpCounter: 0,
                recoveryCodes: null,
              }
            : {}),
        },
        select: { id: true, email: true, name: true, role: true, twoFactorEnabled: true },
      })
    : await prisma.techUser.create({
        data: {
          name,
          email,
          role,
          passwordHash,
          twoFactorEnabled: false,
          isActive: true,
        },
        select: { id: true, email: true, name: true, role: true, twoFactorEnabled: true },
      });

  console.log(
    `[OK] Tech user ${existing ? "updated" : "created"}: ${saved.email} (role=${saved.role}, 2faEnabled=${saved.twoFactorEnabled})`
  );
  if (!saved.twoFactorEnabled) {
    console.log(
      "Next step: Open /tech/login, sign in with your password, scan the QR code in your authenticator app, and store your 8 backup recovery codes."
    );
  }
}

main()
  .catch((err) => {
    console.error("Failed to create tech user:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
