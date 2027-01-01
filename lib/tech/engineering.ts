import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import prisma from "@/lib/db/prisma";
import { getCachedServiceCheck, type ServiceStatus } from "@/lib/tech/cache";
import { checkDatabase, checkRedis } from "@/lib/tech/services";

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 5000
): Promise<{ ok: boolean; status: number; data: any }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: "no-store",
    });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  } catch (err: any) {
    return {
      ok: false,
      status: 0,
      data: { error: err?.message || "Network timeout" },
    };
  } finally {
    clearTimeout(timer);
  }
}

function getLocalGitInfo(): {
  branch: string | null;
  commitSha: string | null;
  author: string | null;
  message: string | null;
  committedAt: string | null;
} {
  try {
    const sha = execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
    const branch = execSync("git rev-parse --abbrev-ref HEAD", {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
    const logLine = execSync('git log -1 --format="%an|%aI|%s"', {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim()
      .replace(/^"|"$/g, "");
    const [author, committedAt, ...msgParts] = logLine.split("|");
    return {
      branch: branch || null,
      commitSha: sha || null,
      author: author || null,
      committedAt: committedAt || null,
      message: msgParts.join("|") || null,
    };
  } catch {
    return {
      branch: null,
      commitSha: null,
      author: null,
      message: null,
      committedAt: null,
    };
  }
}

// ── 1. Git & Releases Parity + CI Status ───────────────────────────────────
export async function checkGitReleases(opts?: { force?: boolean; checkedBy?: string }) {
  return getCachedServiceCheck<Record<string, any>>(
    "releases",
    300, // 5 min
    async () => {
      const repoSlug = (process.env.GITHUB_REPO || "GirikumaranMS/District19").trim();
      const githubToken = process.env.GITHUB_TOKEN?.trim();
      const localGit = getLocalGitInfo();

      const liveCommitSha = process.env.VERCEL_GIT_COMMIT_SHA?.trim() || localGit.commitSha;
      const liveBranch = process.env.VERCEL_GIT_COMMIT_REF?.trim() || localGit.branch || "main";
      const liveAuthor = process.env.VERCEL_GIT_COMMIT_AUTHOR_NAME?.trim() || localGit.author;
      const liveMessage = process.env.VERCEL_GIT_COMMIT_MESSAGE?.trim() || localGit.message;

      const ghHeaders: Record<string, string> = {
        Accept: "application/vnd.github+json",
        "User-Agent": "District19-Tech-Monitor",
      };
      if (githubToken) {
        ghHeaders.Authorization = `Bearer ${githubToken}`;
      }

      const t0 = performance.now();
      const [repoRes, commitsRes, runsRes] = await Promise.all([
        fetchJsonWithTimeout(`https://api.github.com/repos/${repoSlug}`, { headers: ghHeaders }),
        fetchJsonWithTimeout(
          `https://api.github.com/repos/${repoSlug}/commits?sha=main&per_page=8`,
          { headers: ghHeaders }
        ),
        fetchJsonWithTimeout(
          `https://api.github.com/repos/${repoSlug}/actions/runs?per_page=8`,
          { headers: ghHeaders }
        ),
      ]);
      const latencyMs = Math.round(performance.now() - t0);

      const repoOk = repoRes.ok && repoRes.data;
      const commitsList = Array.isArray(commitsRes.data) ? commitsRes.data : [];
      const latestMain = commitsList[0] || null;
      const latestMainSha: string | null = latestMain?.sha || null;

      const recentCommits = commitsList.map((c: any) => ({
        sha: String(c.sha || ""),
        message: String(c.commit?.message || "").split("\n")[0],
        author: String(c.commit?.author?.name || c.author?.login || "Unknown"),
        date: c.commit?.author?.date || null,
        url: c.html_url || null,
      }));

      const workflowRuns = Array.isArray(runsRes.data?.workflow_runs)
        ? runsRes.data.workflow_runs.map((r: any) => ({
            id: r.id,
            name: String(r.name || "CI"),
            status: String(r.status || ""),
            conclusion: r.conclusion ? String(r.conclusion) : null,
            branch: String(r.head_branch || ""),
            commitSha: String(r.head_sha || ""),
            createdAt: r.created_at || null,
            url: r.html_url || null,
          }))
        : [];

      const latestCi = workflowRuns[0] || null;
      const matchesMain =
        liveCommitSha && latestMainSha
          ? liveCommitSha.toLowerCase() === latestMainSha.toLowerCase()
          : null;

      let status: ServiceStatus = "up";
      let summary = "";

      if (!repoOk && (repoRes.status === 401 || repoRes.status === 403 || repoRes.status === 404)) {
        status = githubToken ? "degraded" : "not_configured";
        summary = githubToken
          ? `GitHub API returned HTTP ${repoRes.status} for ${repoSlug}`
          : `Set read-only GITHUB_TOKEN to read ${repoSlug} commits & Actions`;
      } else if (!repoOk) {
        status = "down";
        summary = `Unable to reach GitHub API (${repoRes.status || "network error"})`;
      } else {
        if (latestCi?.conclusion === "failure") status = "degraded";
        if (matchesMain === false) status = "degraded";
        summary =
          matchesMain === true
            ? `Live ${String(liveCommitSha).slice(0, 7)} matches main · CI ${latestCi?.conclusion || latestCi?.status || "none"}`
            : matchesMain === false
              ? `Live ${String(liveCommitSha).slice(0, 7)} differs from main (${String(latestMainSha).slice(0, 7)})`
              : `Branch ${liveBranch} · ${recentCommits.length} commits fetched`;
      }

      return {
        status,
        latencyMs,
        summary,
        data: {
          repo: repoSlug,
          githubConfigured: Boolean(githubToken),
          apiStatus: repoRes.status,
          lastPushAt: repoOk ? repoRes.data.pushed_at || null : null,
          defaultBranch: repoOk ? repoRes.data.default_branch || "main" : "main",
          liveDeployment: {
            branch: liveBranch,
            commitSha: liveCommitSha,
            author: liveAuthor,
            message: liveMessage,
            committedAt: localGit.committedAt,
          },
          latestMainCommit: latestMain
            ? {
                sha: latestMain.sha,
                message: String(latestMain.commit?.message || "").split("\n")[0],
                author: String(latestMain.commit?.author?.name || "Unknown"),
                date: latestMain.commit?.author?.date || null,
                url: latestMain.html_url || null,
              }
            : null,
          matchesMain,
          latestCi,
          workflowRuns,
          recentCommits,
        },
      };
    },
    opts
  );
}

// ── 2. App, Runtime, DB, Package Versions, Latest npm & OSV CVEs ───────────
function cleanSemver(raw: string): string {
  return raw.replace(/^[\^~>=<\s]+/, "").split(" ")[0].trim();
}

function compareMajorVersion(current: string, latest: string): "current" | "minor_behind" | "major_behind" {
  const cParts = cleanSemver(current).split(".").map((n) => parseInt(n, 10));
  const lParts = cleanSemver(latest).split(".").map((n) => parseInt(n, 10));
  if (Number.isNaN(cParts[0]) || Number.isNaN(lParts[0])) return "current";
  if (lParts[0] > cParts[0]) return "major_behind";
  if (lParts[0] === cParts[0] && ((lParts[1] ?? 0) > (cParts[1] ?? 0) || (lParts[2] ?? 0) > (cParts[2] ?? 0))) {
    return "minor_behind";
  }
  return "current";
}

function getInstalledPackageVersion(name: string, fallbackSpec: string): string {
  try {
    const pkgPath = path.join(process.cwd(), "node_modules", ...name.split("/"), "package.json");
    if (fs.existsSync(pkgPath)) {
      const raw = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
      if (raw?.version) return String(raw.version);
    }
  } catch {
    // fallback below
  }
  return cleanSemver(fallbackSpec);
}

const NODE_EOL_DATES: Record<number, { status: string; eolDate: string }> = {
  18: { status: "EOL", eolDate: "2025-04-30" },
  20: { status: "EOL_OR_EXTENDED", eolDate: "2026-04-30" },
  22: { status: "ACTIVE_LTS", eolDate: "2027-04-30" },
  24: { status: "CURRENT_OR_LTS", eolDate: "2028-04-30" },
};

export async function checkVersionsAndCves(opts?: { force?: boolean; checkedBy?: string }) {
  return getCachedServiceCheck<Record<string, any>>(
    "versions",
    43200, // 12 hours cache for npm + OSV registry friendliness
    async () => {
      const t0 = performance.now();
      const rootPkgPath = path.join(process.cwd(), "package.json");
      const pkg = JSON.parse(fs.readFileSync(rootPkgPath, "utf8"));

      const deps: Record<string, string> = {
        ...(pkg.dependencies || {}),
        ...(pkg.devDependencies || {}),
      };
      const depEntries = Object.entries(deps).map(([name, spec]) => ({
        name,
        declaredSpec: spec,
        installedVersion: getInstalledPackageVersion(name, spec),
        isDev: Boolean(pkg.devDependencies?.[name] && !pkg.dependencies?.[name]),
      }));

      // Fetch latest npm versions in controlled batches of 8
      const latestMap = new Map<string, string | null>();
      for (let i = 0; i < depEntries.length; i += 8) {
        const batch = depEntries.slice(i, i + 8);
        const results = await Promise.all(
          batch.map(async (item) => {
            const res = await fetchJsonWithTimeout(
              `https://registry.npmjs.org/${encodeURIComponent(item.name)}/latest`,
              { headers: { Accept: "application/json" } },
              3500
            );
            return [item.name, res.ok && res.data?.version ? String(res.data.version) : null] as const;
          })
        );
        for (const [name, latest] of results) latestMap.set(name, latest);
      }

      // Check known vulnerabilities via OSV.dev batch API (zero key needed)
      const osvVulnsByPkg = new Map<string, Array<{ id: string; summary: string }>>();
      try {
        const queries = depEntries
          .filter((d) => /^\d+\.\d+\.\d+/.test(d.installedVersion))
          .map((d) => ({
            package: { name: d.name, ecosystem: "npm" },
            version: d.installedVersion,
          }));
        if (queries.length > 0) {
          const osvRes = await fetchJsonWithTimeout(
            "https://api.osv.dev/v1/querybatch",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ queries }),
            },
            5000
          );
          const validEntries = depEntries.filter((d) => /^\d+\.\d+\.\d+/.test(d.installedVersion));
          if (osvRes.ok && Array.isArray(osvRes.data?.results)) {
            osvRes.data.results.forEach((r: any, idx: number) => {
              const target = validEntries[idx];
              if (!target || !Array.isArray(r?.vulns) || r.vulns.length === 0) return;
              osvVulnsByPkg.set(
                target.name,
                r.vulns.map((v: any) => ({
                  id: String(v.id || "ADVISORY"),
                  summary: String(v.summary || v.details || "Security advisory").slice(0, 140),
                }))
              );
            });
          }
        }
      } catch {
        // non-fatal
      }

      // PostgreSQL version
      const pgVerRows = await prisma
        .$queryRaw<Array<{ version: string }>>`SELECT version()`
        .catch(() => []);
      const postgresVersion = pgVerRows[0]?.version || "Unavailable";

      const nodeMajor = parseInt(process.version.replace(/^v/, "").split(".")[0], 10);
      const nodeEol = NODE_EOL_DATES[nodeMajor] || {
        status: nodeMajor < 20 ? "EOL" : "SUPPORTED",
        eolDate: "Check nodejs.org release schedule",
      };

      const packages = depEntries.map((d) => {
        const latest = latestMap.get(d.name) || null;
        const drift = latest ? compareMajorVersion(d.installedVersion, latest) : "unknown";
        const vulns = osvVulnsByPkg.get(d.name) || [];
        const isEolNext = d.name === "next" && d.installedVersion.startsWith("14.");
        return {
          name: d.name,
          isDev: d.isDev,
          declaredSpec: d.declaredSpec,
          installedVersion: d.installedVersion,
          latestVersion: latest,
          drift,
          vulnerabilities: vulns,
          eolWarning: isEolNext ? "Next.js 14 is in maintenance; Next 15+ is current LTS" : null,
        };
      });

      const vulnCount = packages.reduce((s, p) => s + p.vulnerabilities.length, 0);
      const outdatedCount = packages.filter(
        (p) => p.drift === "minor_behind" || p.drift === "major_behind"
      ).length;
      const majorBehindCount = packages.filter((p) => p.drift === "major_behind").length;
      const eolFlags = [
        ...(nodeEol.status === "EOL" || nodeEol.status === "EOL_OR_EXTENDED"
          ? [`Node.js ${process.version} (${nodeEol.status}, EOL ${nodeEol.eolDate})`]
          : []),
        ...packages.filter((p) => p.eolWarning).map((p) => p.eolWarning!),
      ];

      let status: ServiceStatus = "up";
      if (vulnCount > 0 || nodeEol.status === "EOL") status = "degraded";
      else if (majorBehindCount > 0) status = "degraded";

      return {
        status,
        latencyMs: Math.round(performance.now() - t0),
        summary: `${packages.length} packages checked · ${vulnCount} CVE(s) · ${outdatedCount} updates available`,
        data: {
          appVersion: pkg.version || "1.0.0",
          nodeVersion: process.version,
          nodeEol,
          frameworkVersion: getInstalledPackageVersion("next", deps.next || "14"),
          reactVersion: getInstalledPackageVersion("react", deps.react || "18"),
          prismaVersion: getInstalledPackageVersion("@prisma/client", deps["@prisma/client"] || "5"),
          postgresVersion,
          vulnCount,
          outdatedCount,
          majorBehindCount,
          eolFlags,
          packages,
        },
      };
    },
    opts
  );
}

// ── 3. Health & Network Telemetry ──────────────────────────────────────────
export async function checkHealthAndNetwork(opts?: { force?: boolean; checkedBy?: string }) {
  return getCachedServiceCheck<Record<string, any>>(
    "health",
    60, // 1 min
    async () => {
      const t0 = performance.now();
      const [dbCheck, redisCheck, recentLogs, uptimeLogs, cleanupCronLogs, activeSessions, activeTechSessions] =
        await Promise.all([
          checkDatabase(opts),
          checkRedis(opts),
          prisma.techLogEntry.findMany({
            where: {
              createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
            },
            select: { level: true, category: true, message: true, createdAt: true },
            orderBy: { createdAt: "desc" },
            take: 250,
          }),
          prisma.techLogEntry.findMany({
            where: {
              category: "uptime",
              createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
            },
            orderBy: { createdAt: "desc" },
            take: 100,
          }),
          prisma.techLogEntry.findMany({
            where: { category: "cron" },
            orderBy: { createdAt: "desc" },
            take: 10,
          }),
          prisma.session.count({ where: { revokedAt: null, expiresAt: { gt: new Date() } } }),
          prisma.techSession.count({ where: { revokedAt: null, expiresAt: { gt: new Date() } } }),
        ]);

      let migrationsAppliedCount = 0;
      let lastMigration: { name: string; finishedAt: string | null } | null = null;
      try {
        const migRows = await prisma.$queryRaw<
          Array<{ migration_name: string; finished_at: Date | null }>
        >`SELECT migration_name, finished_at FROM "_prisma_migrations" ORDER BY finished_at DESC LIMIT 20`;
        migrationsAppliedCount = migRows.length;
        if (migRows[0]) {
          lastMigration = {
            name: migRows[0].migration_name,
            finishedAt: migRows[0].finished_at ? new Date(migRows[0].finished_at).toISOString() : null,
          };
        }
      } catch {
        // non-fatal
      }

      const errorLogs24h = recentLogs.filter((l) => l.level === "ERROR").length;
      const warnLogs24h = recentLogs.filter((l) => l.level === "WARN").length;
      const uptimeUp = uptimeLogs.filter((u) => u.level === "INFO").length;
      const uptimeDown = uptimeLogs.filter((u) => u.level !== "INFO").length;
      const uptimePct =
        uptimeUp + uptimeDown > 0
          ? Number(((uptimeUp / (uptimeUp + uptimeDown)) * 100).toFixed(2))
          : null;

      const status: ServiceStatus =
        dbCheck.status === "down"
          ? "down"
          : errorLogs24h > 5 || uptimeDown > 0
            ? "degraded"
            : "up";

      return {
        status,
        latencyMs: Math.round(performance.now() - t0),
        summary: `DB ${dbCheck.latencyMs ?? "?"}ms · ${errorLogs24h} errors (24h)${
          uptimePct !== null ? ` · Uptime ${uptimePct}%` : ""
        }`,
        data: {
          database: dbCheck,
          redis: redisCheck,
          uptime: {
            checksTotal7d: uptimeLogs.length,
            upCount: uptimeUp,
            downCount: uptimeDown,
            uptimePct,
            lastCheck: uptimeLogs[0]
              ? {
                  level: uptimeLogs[0].level,
                  message: uptimeLogs[0].message,
                  at: uptimeLogs[0].createdAt.toISOString(),
                }
              : null,
          },
          errors24h: errorLogs24h,
          warnings24h: warnLogs24h,
          activeStoreSessions: activeSessions,
          activeTechSessions,
          migrations: {
            appliedRecentCount: migrationsAppliedCount,
            latest: lastMigration,
          },
          backgroundJobs: [
            {
              name: "External Website Uptime Check (GitHub Actions)",
              endpoint: "/api/tech/uptime-ping",
              lastRunAt: uptimeLogs[0]?.createdAt.toISOString() || null,
              lastStatus: uptimeLogs[0]?.level || "No runs recorded yet",
            },
            {
              name: "Custom Artwork Cleanup Cron",
              endpoint: "/api/cron/cleanup-uploads",
              lastRunAt: cleanupCronLogs[0]?.createdAt.toISOString() || null,
              lastStatus: cleanupCronLogs[0]?.message || "Triggered via cron secret",
            },
          ],
          recentErrors: recentLogs
            .filter((l) => l.level === "ERROR" || l.level === "WARN")
            .slice(0, 10)
            .map((l) => ({
              level: l.level,
              category: l.category,
              message: l.message,
              at: l.createdAt.toISOString(),
            })),
        },
      };
    },
    opts
  );
}
