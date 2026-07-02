import { DefaultSession } from "next-auth"

/**
 * NextAuth type augmentation.
 *
 * The default Session.user type only includes name, email, and image.
 * We add `id` via the jwt + session callbacks in src/lib/auth.ts,
 * but TypeScript needs this declaration to know about it.
 *
 * This fixes all "Property 'id' does not exist on type '{ name?: ... }'"
 * errors across every API route that calls `auth()` and accesses
 * `session.user.id`.
 */

declare module "next-auth" {
  interface Session {
    user: {
      id: string
    } & DefaultSession["user"]
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string
  }
}
