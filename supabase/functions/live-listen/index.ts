// live-listen: a short-lived Deepgram pass, live Whisperer question checks and live cost
// (see handler.ts). This file only wires the
// Deno runtime to handler.ts. Vendor keys live in Supabase secrets.

import { createClient } from "jsr:@supabase/supabase-js@2";
import { handle } from "./handler.ts";

Deno.serve((req: Request) =>
  handle(req, {
    env: (name) => Deno.env.get(name),
    fetch: (input, init) => fetch(input, init),
    createClient,
  })
);
