#!/usr/bin/env node
// Run ledger for multi-agent builds, derived from git so it cannot drift from what was merged.
// A task id (for example stage-2-of-8/charts) names the task's branch and appears as a "Task-Id:" trailer
// on every commit the task makes.
//
//   node scripts/ledger.mjs list [--into <branch>]          task ids merged into the integration branch
//   node scripts/ledger.mjs done <task> [--into <branch>]   exit 0 if the task is merged (skip it), else 1
//   node scripts/ledger.mjs start <task> [--into <branch>]  create the task branch at the integration tip;
//                                                           a previous attempt is kept under refs/attempts/
//   node scripts/ledger.mjs verify <task> [--into <branch>] every task commit carries its trailer
//   node scripts/ledger.mjs merge <task> [--into <branch>]  fast-forward only when the task contains the
//                                                           current integration tip and verifies
// The integration branch defaults to the current branch.
import { execFileSync } from "node:child_process";

const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const tryGit = (...args) => {
  try {
    return git(...args);
  } catch {
    return null;
  }
};
const [command, task] = process.argv.slice(2);
const flag = process.argv.indexOf("--into");
const into = flag > 0 ? process.argv[flag + 1] : git("branch", "--show-current");
const TASK = /^stage-[1-8]-of-8\/[a-z0-9][a-z0-9-]*$/;
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const trailers = (range) =>
  git("log", "--format=%H%x09%(trailers:key=Task-Id,valueonly,separator=%x2C)", range)
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [sha, ids = ""] = line.split("\t");
      return {
        sha,
        ids: ids
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
    });
const merged = () => new Set(trailers(into).flatMap((commit) => commit.ids));

if (command !== "list" && !TASK.test(task || "")) fail("Task ids look like stage-N-of-8/short-name.");
if (command === "list") {
  for (const id of [...merged()].sort()) console.log(id);
} else if (command === "done") {
  process.exit(merged().has(task) ? 0 : 1);
} else if (command === "start") {
  if (merged().has(task)) fail(`${task} is already merged into ${into}; nothing to start.`);
  const tip = tryGit("rev-parse", "--verify", `refs/heads/${task}`);
  if (tip) {
    // Never lose a previous attempt: keep its tip, then begin again from the integration branch.
    const attempts = tryGit("for-each-ref", "--format=%(refname)", `refs/attempts/${task}/`);
    const n = attempts ? attempts.split("\n").length + 1 : 1;
    git("update-ref", `refs/attempts/${task}/${n}`, tip);
    console.log(`Kept the previous attempt as refs/attempts/${task}/${n}.`);
  }
  git("branch", "--force", task, into);
  console.log(`${task} starts at ${into} (${git("rev-parse", "--short", into)}).`);
} else if (command === "verify" || command === "merge") {
  if (!tryGit("rev-parse", "--verify", `refs/heads/${task}`)) fail(`No branch ${task}.`);
  const commits = trailers(`${into}..${task}`);
  if (!commits.length) fail(`${task} has no commits beyond ${into}.`);
  const missing = commits.filter((commit) => !commit.ids.includes(task));
  if (missing.length)
    fail(`Commits without "Task-Id: ${task}": ${missing.map((c) => c.sha.slice(0, 9)).join(", ")}`);
  if (command === "merge") {
    if (merged().has(task)) fail(`${task} is already merged into ${into}.`);
    if (tryGit("merge-base", "--is-ancestor", into, task) === null)
      fail(`${task} does not contain the current ${into}; rebase it onto ${into} and run the gates again.`);
    if (git("branch", "--show-current") !== into) fail(`Check out ${into} before merging into it.`);
    git("merge", "--ff-only", task);
    console.log(`Merged ${task} into ${into} (${commits.length} commit(s)).`);
  } else console.log(`${task}: ${commits.length} commit(s), all carry the trailer.`);
} else fail("Usage: ledger.mjs list|done|start|verify|merge <task> [--into <branch>]");
