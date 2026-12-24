import { collection } from "../config/mongo-store.js";

function getMonthStart(month) {
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(month || "")) return `${month}-01`;
  return `${new Date().toISOString().slice(0, 7)}-01`;
}

function monthLabel(period) {
  return new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(
    new Date(`${period}-01T00:00:00Z`),
  );
}

function dateOf(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function monthOf(value) {
  const date = dateOf(value);
  return date ? date.toISOString().slice(0, 7) : null;
}

export async function getDashboardOverview(req, res, next) {
  try {
    const monthStart = getMonthStart(req.query.month);
    const selectedMonth = monthStart.slice(0, 7);
    const selectedDate = new Date(`${monthStart}T00:00:00.000Z`);
    const endDate = new Date(
      Date.UTC(selectedDate.getUTCFullYear(), selectedDate.getUTCMonth() + 1, 1),
    );
    const chartStart = new Date(
      Date.UTC(selectedDate.getUTCFullYear(), selectedDate.getUTCMonth() - 5, 1),
    );

    const [students, staff, guardians, invoices, payments, expenses, events, notices] =
      await Promise.all([
        collection("students").find({}).toArray(),
        collection("staff")
          .find({ status: "active" }, { projection: { id: 1 } })
          .toArray(),
        collection("guardians")
          .find({}, { projection: { id: 1 } })
          .toArray(),
        collection("student_invoices")
          .find({ currency: "RWF" }, { projection: { id: 1, currency: 1 } })
          .toArray(),
        collection("payments").find({}).toArray(),
        collection("expenses").find({ currency: "RWF" }).toArray(),
        collection("events").find({ status: "scheduled" }).toArray(),
        collection("news_articles").find({ status: "published" }).toArray(),
      ]);

    const invoiceIds = new Set(invoices.map((invoice) => invoice.id));
    const finance = new Map();
    const addAmount = (period, kind, amount) => {
      if (!period || period < chartStart.toISOString().slice(0, 7) || period > selectedMonth)
        return;
      const totals = finance.get(period) ?? { period, earnings: 0, expenses: 0 };
      totals[kind] += Number(amount) || 0;
      finance.set(period, totals);
    };
    let earnings = 0;
    for (const payment of payments) {
      const date = dateOf(payment.paid_at);
      if (!invoiceIds.has(payment.invoice_id) || !date) continue;
      addAmount(monthOf(date), "earnings", payment.amount);
      if (date >= selectedDate && date < endDate) earnings += Number(payment.amount) || 0;
    }
    let outgoing = 0;
    for (const expense of expenses) {
      const date = dateOf(expense.expense_date);
      if (!date) continue;
      addAmount(monthOf(date), "expenses", expense.amount);
      if (date >= selectedDate && date < endDate) outgoing += Number(expense.amount) || 0;
    }

    const byStatus = new Map();
    for (const student of students)
      byStatus.set(student.status, (byStatus.get(student.status) ?? 0) + 1);
    const scheduledEvents = events
      .filter((event) => {
        const date = dateOf(event.starts_at);
        return date && date >= selectedDate && date < endDate;
      })
      .sort((a, b) => dateOf(a.starts_at) - dateOf(b.starts_at))
      .slice(0, 60)
      .map(({ id, title, venue, starts_at }) => ({ id, title, venue, startsAt: starts_at }));
    const publishedNotices = notices
      .filter((notice) => !dateOf(notice.published_at) || dateOf(notice.published_at) <= new Date())
      .sort(
        (a, b) =>
          (dateOf(b.published_at)?.getTime() ?? 0) - (dateOf(a.published_at)?.getTime() ?? 0) ||
          (dateOf(b.created_at)?.getTime() ?? 0) - (dateOf(a.created_at)?.getTime() ?? 0),
      )
      .slice(0, 5)
      .map(({ id, title, excerpt, published_at }) => ({
        id,
        title,
        excerpt,
        publishedAt: published_at ?? null,
      }));

    return res.json({
      month: selectedMonth,
      stats: {
        students: students.filter((student) => student.status === "active").length,
        teachers: staff.length,
        guardians: guardians.length,
        earnings,
        expenses: outgoing,
      },
      finance: [...finance.values()]
        .sort((a, b) => a.period.localeCompare(b.period))
        .map((row) => ({
          month: monthLabel(row.period),
          earnings: row.earnings,
          expenses: row.expenses,
        })),
      studentsByStatus: [...byStatus.entries()]
        .sort(([a], [b]) => String(a).localeCompare(String(b)))
        .map(([name, value]) => ({ name, value })),
      events: scheduledEvents,
      notices: publishedNotices,
    });
  } catch (error) {
    return next(error);
  }
}
