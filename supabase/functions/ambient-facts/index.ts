// ambient-facts: conversation → facts with evidence, stored for review
// (docs/specs/ambient-first.md, migration 0025). This file only wires the
// Deno runtime to handler.ts. ANTHROPIC_API_KEY lives in Supabase secrets.

import { createClient } from "jsr:@supabase/supabase-js@2";
import { handle } from "./handler.ts";

Deno.serve((req: Request) =>
  handle(req, {
    env: (name) => Deno.env.get(name),
    fetch: (input, init) => fetch(input, init),
    createClient,
  })
);
