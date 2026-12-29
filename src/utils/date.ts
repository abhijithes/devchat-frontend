/** A day as a date field holds it, such as "2026-12-29", in this person's own time. */
export const dayFromNow = (days: number) => {
  const day = new Date();
  day.setDate(day.getDate() + days);
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
};

/** When a message was sent, such as "29 Dec, 10:24". */
export const formatSentAt = (sentAt: string | Date) =>
  new Date(sentAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function datePipe(dateString: string, isShort?: boolean) {
  return new Date(dateString || "").toLocaleDateString(
    "en-US",
    isShort
      ? {
          weekday: "short",
          year: "numeric",
          month: "short",
          day: "numeric",
        }
      : {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        }
  );
}
