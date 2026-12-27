/** How a child signs in: with a username their parent chooses, or with an email address of their own. */
export type ChildSignInMode = "username" | "email";

export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9_.]{2,29}$/i;
export const USERNAME_RULE = "Use 3 to 30 letters, numbers, dots or underscores, starting with a letter or number.";

/** Only the field for the chosen way is sent: the server refuses both at once. */
export function withSignIn<T extends {child_email?: string; child_username?: string}>(data: T, mode: ChildSignInMode): T {
  return {
    ...data,
    child_email: mode === "email" ? data.child_email?.trim() : undefined,
    child_username: mode === "username" ? data.child_username?.trim().toLowerCase() : undefined,
  };
}

/** What to call a child when there is no full name. */
export function childName(child: {full_name?: string | null; username?: string | null; email?: string | null}): string {
  return child.full_name || child.username || child.email || "Your child";
}

/** The line under a child's name: how they sign in. */
export function signInLine(child: {username?: string | null; email?: string | null}): string {
  return child.username ? `Signs in as ${child.username}` : (child.email ?? "");
}
