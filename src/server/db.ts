import "server-only";

import { createClient } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";

// service_role client: bypasses RLS. Server only, and every query on a user's rows
// must still filter by user_id (rules.md 3.4).
let admin: ReturnType<typeof createClient> | undefined;

export function adminDb() {
  if (!admin) {
    admin = createClient(process.env.AMPLIFY_BACKEND_URL!, { awsCredentialsProvider: fromNodeProviderChain() });
  }
  return admin;
}
