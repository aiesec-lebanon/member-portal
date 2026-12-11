// GDPR's one month: the same day next month, or that month's last day.
export function replyBy(asked: Date): Date {
  const due = new Date(asked);
  due.setUTCDate(1);
  due.setUTCMonth(due.getUTCMonth() + 1);
  const lastDay = new Date(Date.UTC(due.getUTCFullYear(), due.getUTCMonth() + 1, 0)).getUTCDate();
  due.setUTCDate(Math.min(asked.getUTCDate(), lastDay));
  return due;
}
