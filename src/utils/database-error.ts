export function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const dbError = error as {
    code?: string;
    cause?: {
      code?: string;
    };
  };

  return (
    dbError.code === "23505" ||
    dbError.cause?.code === "23505"
  );
}