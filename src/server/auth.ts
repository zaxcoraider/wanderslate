import "server-only";

import { cookies } from "next/headers";
import { createServerAuth } from "@aws-amplifygen3/auth-js/server";

export type ServerUser = { id: string; email: string };

/** The signed-in user of the current request, or null. Every API route calls this first. */
export async function getServerUser(): Promise<ServerUser | null> {
  const url = process.env.AMPLIFY_BACKEND_URL;
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  const auth = createServerAuth({ baseUrl: `${url}/auth`, publishableKey: key, cookies: await cookies() });
  const { data } = await auth.getUser();
  const user = data?.user;
  return user ? { id: user.id, email: user.email ?? "" } : null;
}
