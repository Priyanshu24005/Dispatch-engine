export type ReplyMessage = { type: "accept" | "decline"; requestId: string };

export const parseReplyMessage = (raw: string): ReplyMessage | null => {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;

  const { type, requestId } = data as Record<string, unknown>;
  if (type !== "accept" && type !== "decline") return null;
  // a Mongo id is 24 hex characters
  if (typeof requestId !== "string" || !/^[a-f0-9]{24}$/i.test(requestId)) return null;

  return { type, requestId };
};