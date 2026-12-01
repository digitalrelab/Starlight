import type { StepVerb } from "@starlight/client";

export const TENSES = {
  Check: { running: "Checking", done: "Checked" },
  Create: { running: "Creating", done: "Created" },
  Edit: { running: "Editing", done: "Edited" },
  Get: { running: "Getting", done: "Got" },
  List: { running: "Listing", done: "Listed" },
  Read: { running: "Reading", done: "Read" },
  Run: { running: "Running", done: "Ran" },
  Search: { running: "Searching", done: "Searched" },
  "Search for": { running: "Searching for", done: "Searched for" },
  Start: { running: "Starting", done: "Started" },
  Stop: { running: "Stopping", done: "Stopped" },
  Use: { running: "Using", done: "Used" },
} satisfies Record<StepVerb | "Run", object>;
