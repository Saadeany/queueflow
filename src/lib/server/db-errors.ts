/** Detects a Postgres unique-violation (23505), optionally for a specific constraint/index name. */
export function isUniqueViolation(e: unknown, constraint?: string): boolean {
  const err = e as { code?: string; constraint?: string } | null;
  return err?.code === "23505" && (!constraint || err.constraint === constraint);
}
