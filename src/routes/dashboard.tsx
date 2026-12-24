import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Globe,
  GraduationCap,
  LayoutDashboard,
  Library,
  LogOut,
  LayoutGrid,
  Menu,
  MessageSquare,
  Megaphone,
  NotebookPen,
  Package,
  Receipt,
  Search,
  ShieldCheck,
  UserRound,
  UserRoundPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SchoolInformationSettings } from "@/components/dashboard/school-information-settings";
import { UserManagement } from "@/components/dashboard/user-management";
import { TeacherWorkspace } from "@/components/dashboard/teacher-workspace";
import { ResultsReview } from "@/components/dashboard/results-review";
import { ParentResults } from "@/components/dashboard/parent-results";
import { StudentResultsPanel } from "@/components/results/student-results-panel";
import { MarkAppealsWorkspace } from "@/components/dashboard/mark-appeals-workspace";
import { SchoolOperations } from "@/components/dashboard/school-operations";
import { useSession } from "@/hooks/use-session";
import { useSignOut } from "@/hooks/use-sign-out";
import { getAdminOverview, getBackendToken, type AdminOverview } from "@/lib/backend-api";
import { LanguageSelector, Localized } from "@/lib/i18n";

export const Route = createFileRoute("/dashboard")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Admin dashboard — Ruhuha Green Star" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Dashboard,
});

const sidebarItems = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Website Setting", icon: Globe },
  { label: "Admission", icon: UserRoundPlus },
  { label: "Academics", icon: BookOpen },
  { label: "Attendance", icon: ClipboardCheck },
  { label: "Exam", icon: FileText },
  { label: "Marks Appeals", icon: MessageSquare },
  { label: "Results Review", icon: GraduationCap },
  { label: "Notice", icon: Megaphone },
  { label: "Library", icon: Library },
  { label: "Inventory", icon: Package },
  { label: "Messaging", icon: MessageSquare },
  { label: "Homework", icon: NotebookPen },
  { label: "Fees Collection", icon: Wallet },
  { label: "Users & Roles", icon: ShieldCheck },
  { label: "Hostel", icon: Building2 },
  { label: "Expense", icon: Receipt },
] as const;

const sidebarIconTones = [
  "text-rose-500",
  "text-sky-500",
  "text-emerald-500",
  "text-violet-500",
  "text-amber-500",
  "text-blue-500",
  "text-orange-500",
  "text-teal-500",
  "text-pink-500",
  "text-indigo-500",
  "text-lime-600",
  "text-cyan-500",
  "text-fuchsia-500",
  "text-yellow-600",
  "text-red-500",
];

const sectionRoles: Record<string, string[]> = {
  Dashboard: [
    "super_admin",
    "school_admin",
    "head_teacher",
    "secretary",
    "teacher",
    "student",
    "parent",
    "accountant",
    "librarian",
    "patron",
    "ict_staff",
    "staff",
  ],
  "Website Setting": ["super_admin", "school_admin"],
  "Users & Roles": ["super_admin", "school_admin"],
  "Results Review": ["super_admin", "school_admin", "head_teacher", "secretary"],
  "Marks Appeals": ["super_admin", "school_admin", "head_teacher", "teacher"],
  Admission: ["super_admin", "school_admin", "secretary"],
  Academics: ["super_admin", "school_admin", "head_teacher", "teacher", "student"],
  Attendance: ["super_admin", "school_admin", "head_teacher", "teacher"],
  Exam: ["super_admin", "school_admin", "head_teacher", "teacher", "student", "parent"],
  Notice: ["super_admin", "school_admin", "head_teacher", "teacher"],
  Library: ["super_admin", "school_admin", "librarian"],
  Inventory: ["super_admin", "school_admin", "secretary", "ict_staff"],
  Messaging: ["super_admin", "school_admin", "head_teacher", "teacher"],
  Homework: ["super_admin", "school_admin", "head_teacher", "teacher"],
  "Fees Collection": ["super_admin", "school_admin", "accountant", "parent"],
  Hostel: ["super_admin", "school_admin", "patron"],
  Expense: ["super_admin", "school_admin", "accountant"],
};

function formatRole(role: string) {
  return role
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

const studentColors: Record<string, string> = {
  active: "#22c55e",
  graduated: "#f59e0b",
  transferred: "#06b6d4",
  suspended: "#f43f5e",
  withdrawn: "#94a3b8",
};

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function formattingLocale() {
  return typeof document !== "undefined" && /(?:^|;\s*)rgs_language=rw(?:;|$)/.test(document.cookie)
    ? "rw-RW"
    : "en-RW";
}

function money(value: number) {
  return new Intl.NumberFormat(formattingLocale(), {
    style: "currency",
    currency: "RWF",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(date: Date, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(formattingLocale(), options).format(date);
}

function StatCard({
  label,
  value,
  helper,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  helper: string;
  icon: typeof Users;
  tone: "blue" | "teal" | "amber" | "rose";
}) {
  const tones = {
    blue: {
      card: "bg-gradient-to-br from-[#2f6bff] to-[#1d4ed8] text-white shadow-lg shadow-blue-500/25",
      icon: "bg-white/20 text-white",
      helper: "text-blue-100",
    },
    teal: {
      card: "bg-gradient-to-br from-[#a855f7] via-[#c026d3] to-[#e11d8f] text-white shadow-lg shadow-fuchsia-500/25",
      icon: "bg-white/20 text-white",
      helper: "text-fuchsia-100",
    },
    amber: {
      card: "bg-white text-slate-900 border border-slate-200/80 shadow-sm shadow-slate-200/50",
      icon: "bg-emerald-50 text-emerald-500",
      helper: "text-slate-500",
    },
    rose: {
      card: "bg-white text-slate-900 border border-slate-200/80 shadow-sm shadow-slate-200/50",
      icon: "bg-amber-50 text-amber-500",
      helper: "text-slate-500",
    },
  }[tone];

  return (
    <Localized>
      <article className={`rounded-3xl p-5 ${tones.card}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p
              className={`text-3xl font-extrabold tracking-tight ${tones.card.includes("text-white") ? "text-white" : "text-slate-900"}`}
            >
              {value}
            </p>
            <p
              className={`mt-1.5 text-sm font-semibold ${tones.card.includes("text-white") ? "text-white/95" : "text-slate-500"}`}
            >
              {label}
            </p>
          </div>
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${tones.icon}`}>
            <Icon className="h-5 w-5" />
          </span>
        </div>
        <p className={`mt-3 text-[11px] font-medium ${tones.helper}`}>{helper}</p>
      </article>
    </Localized>
  );
}

function Dashboard() {
  const navigate = useNavigate();
  const { user, loading } = useSession();
  const signOut = useSignOut();
  const [activeSection, setActiveSection] = useState("Dashboard");
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [viewMonth, setViewMonth] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => new Date());
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");
  const token = getBackendToken();
  const isAdmin =
    user?.roles.some((role) => role === "super_admin" || role === "school_admin") ?? false;
  const isTeacherView = !isAdmin && (user?.roles.includes("teacher") ?? false);
  const visibleSidebarItems = user
    ? sidebarItems.filter(({ label }) =>
        (sectionRoles[label] ?? []).some((role) => user.roles.includes(role)),
      )
    : [];

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/auth", search: { redirect: "/dashboard" }, replace: true });
    }
  }, [loading, navigate, user]);

  useEffect(() => {
    if (!user || !token || !isAdmin || isTeacherView) {
      setOverviewLoading(false);
      return;
    }

    let active = true;
    setOverviewLoading(true);
    setOverviewError("");
    getAdminOverview(token, monthKey(viewMonth))
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch((error) => {
        if (active) {
          setOverviewError(
            error instanceof Error ? error.message : "Could not load the dashboard data.",
          );
        }
      })
      .finally(() => {
        if (active) setOverviewLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAdmin, isTeacherView, token, user, viewMonth]);

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return [
      ...Array(firstWeekday).fill(null),
      ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
    ];
  }, [viewMonth]);

  const filteredNotices = useMemo(() => {
    const notices = overview?.notices ?? [];
    if (!search.trim()) return notices;
    const query = search.toLowerCase();
    return notices.filter((notice) =>
      `${notice.title} ${notice.excerpt ?? ""}`.toLowerCase().includes(query),
    );
  }, [overview?.notices, search]);

  const eventsForSelectedDay = useMemo(() => {
    const selectedKey = `${selectedDay.getFullYear()}-${String(selectedDay.getMonth() + 1).padStart(2, "0")}-${String(selectedDay.getDate()).padStart(2, "0")}`;
    return (overview?.events ?? []).filter((event) => event.startsAt.slice(0, 10) === selectedKey);
  }, [overview?.events, selectedDay]);

  if (loading || !user) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#fdf6f6] px-6 text-center">
        <p className="text-sm text-slate-500">Checking your school account…</p>
      </main>
    );
  }

  if (!user.roles.length) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#fdf6f6] px-6 text-center">
        <section className="max-w-md rounded-3xl border border-slate-100 bg-white p-8 shadow-xl shadow-rose-100/50">
          <ShieldCheck className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-4 text-2xl font-bold text-slate-900">No role assigned</h1>
          <p className="mt-2 text-sm text-slate-600">
            Ask a school administrator to assign your account a role, then sign in again.
          </p>
          <Button
            className="mt-6 rounded-full bg-gradient-to-r from-fuchsia-600 to-rose-500 hover:from-fuchsia-700 hover:to-rose-600"
            onClick={() => void signOut()}
          >
            Sign out
          </Button>
        </section>
      </main>
    );
  }

  const initials = user.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  const todayLabel = formatDate(new Date(), {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const administratorTitle = user.roles.includes("super_admin")
    ? "Master Administrator"
    : user.roles.includes("school_admin")
      ? "School Administrator"
      : formatRole(user.roles[0]!);

  function openDashboardSection(section: string) {
    if (section === "Dashboard" || visibleSidebarItems.some((item) => item.label === section)) {
      setActiveSection(section);
    }
    setProfileMenuOpen(false);
  }

  function openNotices() {
    setProfileMenuOpen(false);
    if (isAdmin) {
      setActiveSection("Dashboard");
      window.setTimeout(
        () => document.getElementById("dashboard-notices")?.scrollIntoView({ behavior: "smooth" }),
        0,
      );
    } else if (visibleSidebarItems.some((item) => item.label === "Notice")) {
      setActiveSection("Notice");
    }
  }

  function changeMonth(amount: number) {
    const next = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + amount, 1);
    setViewMonth(next);
    setSelectedDay(next);
  }

  return (
    <Localized>
      <div className="relative min-h-screen bg-[#f6f7fb] text-slate-800">
        <div className="fixed right-4 top-4 z-[60] rounded-lg bg-white/90 p-1 shadow">
          <LanguageSelector />
        </div>
        {sidebarOpen && (
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-slate-950/45 lg:hidden"
          />
        )}

        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col border-r border-slate-100 bg-white shadow-[4px_0_24px_-18px_rgba(15,23,42,0.25)] transition-transform duration-200 lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
        >
          <div className="flex h-[76px] items-center gap-3 px-5">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-rose-500 via-fuchsia-600 to-purple-600 text-lg font-black text-white shadow-lg shadow-rose-300/50">
              W
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-extrabold tracking-tight text-slate-900">
                Ruhuha Green Star
              </p>
              <p className="text-[11px] font-medium text-slate-400">School management</p>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="px-4 pb-2 pt-4">
            <p className="px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
              Main Menu
            </p>
          </div>
          <nav
            className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4"
            aria-label="Dashboard sections"
          >
            {visibleSidebarItems.map(({ label, icon: Icon }, index) => {
              const selected = activeSection === label;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setActiveSection(label);
                    setSidebarOpen(false);
                  }}
                  className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold transition ${selected ? "bg-gradient-to-r from-fuchsia-50 to-rose-50 text-rose-600 shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"}`}
                  aria-current={selected ? "page" : undefined}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${selected ? "text-rose-500" : sidebarIconTones[index % sidebarIconTones.length]}`}
                  />
                  <span className="flex-1">{label}</span>
                  {label !== "Dashboard" && (
                    <ChevronDown className="h-3.5 w-3.5 text-slate-300 opacity-0 transition group-hover:opacity-100" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-3">
            <button
              type="button"
              onClick={() => void signOut()}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-[18px] w-[18px]" /> Sign out
            </button>
            <div className="mt-2 flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-xs font-bold text-white">
                {initials || "RG"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-slate-800">{user.fullName}</p>
                <p className="truncate text-[10px] text-slate-400">{administratorTitle}</p>
              </div>
            </div>
          </div>
        </aside>

        <div className="min-h-screen lg:pl-[260px]">
          <header className="sticky top-0 z-20 flex h-[76px] items-center gap-3 border-b border-slate-100 bg-white/95 px-4 backdrop-blur md:px-7">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-600 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden min-w-0 flex-1 sm:block">
              <p className="text-[11px] font-medium text-slate-400">
                Home <span className="px-1.5">/</span>{" "}
                <span className="text-rose-500">
                  {activeSection === "Dashboard" ? "Overview" : activeSection}
                </span>
              </p>
              <h1 className="mt-0.5 truncate text-base font-extrabold text-slate-900">
                {activeSection === "Dashboard" ? "Overview" : activeSection}
              </h1>
            </div>
            <label className="relative ml-auto w-full max-w-[330px]">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search here..."
                className="h-10 w-full rounded-full border border-slate-200 bg-slate-50 pl-10 pr-3 text-xs outline-none transition placeholder:text-slate-400 focus:border-rose-300 focus:bg-white focus:ring-2 focus:ring-rose-100"
                aria-label="Search notices"
              />
            </label>
            <span className="hidden whitespace-nowrap text-xs font-medium text-slate-400 xl:block">
              {todayLabel}
            </span>
            <Link
              to="/"
              aria-label="Visit public website"
              className="hidden h-10 items-center gap-2 rounded-full border border-slate-200 px-4 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 md:inline-flex"
            >
              <Globe className="h-4 w-4" /> Website
            </Link>
            <button
              type="button"
              onClick={() =>
                document.getElementById("dashboard-notices")?.scrollIntoView({ behavior: "smooth" })
              }
              className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
              aria-label="Go to latest notices"
            >
              <Bell className="h-4 w-4" />
              {(overview?.notices.length ?? 0) > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
              )}
            </button>
            <div className="flex shrink-0 items-center gap-2">
              <span
                className="hidden h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-600 sm:inline-flex"
                title="Current year"
              >
                <CalendarDays className="h-3.5 w-3.5 text-slate-400" /> {new Date().getFullYear()}
              </span>
              <DropdownMenu open={profileMenuOpen} onOpenChange={setProfileMenuOpen}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Open ${administratorTitle} menu`}
                    className="flex h-10 max-w-[190px] items-center gap-2 rounded-full border border-rose-200 bg-gradient-to-r from-rose-50 to-fuchsia-50 px-2.5 text-left shadow-sm transition hover:border-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-200"
                  >
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-rose-500 to-fuchsia-600 text-xs font-extrabold text-white">
                      {initials || <UserRound className="h-4 w-4" />}
                    </span>
                    <span className="hidden min-w-0 sm:block">
                      <span className="block truncate text-[11px] font-bold leading-4 text-slate-800">
                        {administratorTitle}
                      </span>
                      <span className="block truncate text-[10px] leading-3 text-slate-500">
                        {user.fullName}
                      </span>
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={8}
                  className="z-50 w-60 rounded-2xl border-slate-100 bg-white p-2 shadow-xl shadow-rose-900/10"
                >
                  <DropdownMenuLabel className="px-3 py-2.5 font-normal">
                    <span className="block truncate text-sm font-bold text-slate-900">
                      {administratorTitle}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500">
                      {user.fullName}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-400">
                      {user.email}
                    </span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="my-1 bg-slate-100" />
                  <DropdownMenuItem
                    onSelect={() => openDashboardSection("Dashboard")}
                    className="cursor-pointer gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:bg-rose-50 focus:text-rose-700"
                  >
                    <LayoutDashboard className="h-4 w-4 text-rose-500" /> Dashboard
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={openNotices}
                    className="cursor-pointer gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:bg-amber-50 focus:text-amber-700"
                  >
                    <Bell className="h-4 w-4 text-amber-500" /> Notifications
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => openDashboardSection("Messaging")}
                    className="cursor-pointer gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:bg-violet-50 focus:text-violet-700"
                  >
                    <MessageSquare className="h-4 w-4 text-violet-500" /> Messages
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={openNotices}
                    className="cursor-pointer gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:bg-orange-50 focus:text-orange-700"
                  >
                    <Megaphone className="h-4 w-4 text-orange-500" /> Official Notices
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="my-1 bg-slate-100" />
                  <DropdownMenuItem
                    onSelect={() => openDashboardSection("Dashboard")}
                    className="cursor-pointer gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:bg-blue-50 focus:text-blue-700"
                  >
                    <LayoutGrid className="h-4 w-4 text-blue-500" /> Admin Center
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="my-1 bg-slate-100" />
                  <DropdownMenuItem
                    onSelect={() => void signOut()}
                    className="cursor-pointer gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                  >
                    <LogOut className="h-4 w-4" /> Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <main className="mx-auto max-w-[1600px] space-y-5 p-4 md:p-7">
            {activeSection === "Marks Appeals" ? (
              <MarkAppealsWorkspace
                token={token ?? ""}
                canManageWindows={user.roles.some((role) =>
                  ["super_admin", "school_admin"].includes(role),
                )}
                canDecide={user.roles.some((role) =>
                  ["super_admin", "school_admin", "head_teacher"].includes(role),
                )}
                canRespond={user.roles.includes("teacher")}
              />
            ) : activeSection === "Dashboard" && !isAdmin ? (
              <RoleDashboard
                fullName={user.fullName}
                roles={user.roles}
                sections={visibleSidebarItems.filter((item) => item.label !== "Dashboard")}
                onOpenSection={openDashboardSection}
              />
            ) : activeSection === "Exam" && user.roles.includes("parent") ? (
              <ParentResults token={token ?? ""} />
            ) : activeSection === "Exam" && user.roles.includes("student") ? (
              <StudentResultsPanel token={token ?? ""} />
            ) : activeSection === "Admission" ? (
              <ResultsReview
                token={token ?? ""}
                canReview={false}
                canConfigure={false}
                canRegister
              />
            ) : [
                "Academics",
                "Library",
                "Inventory",
                "Fees Collection",
                "Hostel",
                "Expense",
              ].includes(activeSection) ? (
              <SchoolOperations
                token={token ?? ""}
                module={
                  activeSection as
                    "Academics" | "Library" | "Inventory" | "Fees Collection" | "Hostel" | "Expense"
                }
                canManage={user.roles.some((role) => {
                  if (activeSection === "Library")
                    return ["super_admin", "school_admin", "librarian"].includes(role);
                  if (activeSection === "Fees Collection" || activeSection === "Expense")
                    return ["super_admin", "school_admin", "accountant"].includes(role);
                  if (activeSection === "Hostel")
                    return ["super_admin", "school_admin", "patron"].includes(role);
                  return ["super_admin", "school_admin", "head_teacher"].includes(role);
                })}
                canManageClasses={user.roles.some((role) =>
                  ["super_admin", "school_admin"].includes(role),
                )}
              />
            ) : activeSection === "Website Setting" ? (
              <SchoolInformationSettings token={token} />
            ) : activeSection === "Users & Roles" ? (
              <UserManagement token={token} />
            ) : activeSection === "Results Review" ? (
              <ResultsReview
                token={token ?? ""}
                canReview={user.roles.some((role) =>
                  ["super_admin", "school_admin", "head_teacher"].includes(role),
                )}
                canConfigure={user.roles.some((role) =>
                  ["super_admin", "school_admin"].includes(role),
                )}
                canRegister={user.roles.some((role) =>
                  ["super_admin", "school_admin", "secretary"].includes(role),
                )}
              />
            ) : ["Attendance", "Exam", "Homework", "Notice", "Messaging"].includes(activeSection) &&
              user.roles.some((role) =>
                ["teacher", "head_teacher", "school_admin", "super_admin"].includes(role),
              ) ? (
              <TeacherWorkspace token={token} section={activeSection} />
            ) : activeSection !== "Dashboard" ? (
              <section className="rounded-3xl border border-slate-100 bg-white p-8 shadow-sm shadow-slate-200/50">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-50 to-fuchsia-50 text-rose-500">
                  {(() => {
                    const ActiveIcon =
                      sidebarItems.find((item) => item.label === activeSection)?.icon ?? Activity;
                    return <ActiveIcon className="h-6 w-6" />;
                  })()}
                </div>
                <h2 className="mt-5 text-2xl font-bold text-slate-900">{activeSection}</h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
                  This section is part of the admin workspace. Its management screens will appear
                  here as the corresponding school data tools are connected.
                </p>
                <Button
                  className="mt-6 rounded-full bg-gradient-to-r from-fuchsia-600 to-rose-500 hover:from-fuchsia-700 hover:to-rose-600"
                  onClick={() => setActiveSection("Dashboard")}
                >
                  Return to overview
                </Button>
              </section>
            ) : (
              <>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-rose-500">
                      Admin dashboard
                    </p>
                    <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 md:text-3xl">
                      School overview
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      A live summary of the records in your school database.
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${overviewError ? "border-rose-200 bg-rose-50 text-rose-700" : overviewLoading ? "border-amber-200 bg-amber-50 text-amber-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${overviewError ? "bg-rose-500" : overviewLoading ? "bg-amber-500" : "bg-emerald-500"}`}
                    />
                    {overviewError
                      ? "Database unavailable"
                      : overviewLoading
                        ? "Connecting to MySQL"
                        : "MySQL connected"}
                  </span>
                </div>

                {overviewError && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                  >
                    Could not load the overview: {overviewError}. Check that the dashboard tables
                    exist and restart the backend.
                  </div>
                )}

                <section
                  className="grid grid-cols-2 gap-4 xl:grid-cols-4"
                  aria-label="School totals"
                >
                  <StatCard
                    label="Active students"
                    value={overviewLoading ? "—" : (overview?.stats.students ?? 0).toLocaleString()}
                    helper="Currently active records"
                    icon={Users}
                    tone="teal"
                  />
                  <StatCard
                    label="Total teachers"
                    value={overviewLoading ? "—" : (overview?.stats.teachers ?? 0).toLocaleString()}
                    helper="Staff marked active"
                    icon={GraduationCap}
                    tone="blue"
                  />
                  <StatCard
                    label="Parents & guardians"
                    value={
                      overviewLoading ? "—" : (overview?.stats.guardians ?? 0).toLocaleString()
                    }
                    helper="Guardian records"
                    icon={UserRound}
                    tone="amber"
                  />
                  <StatCard
                    label={`Fees received · ${formatDate(viewMonth, { month: "short" })}`}
                    value={overviewLoading ? "—" : money(overview?.stats.earnings ?? 0)}
                    helper={`${formatDate(viewMonth, { month: "long", year: "numeric" })} · Payments in RWF`}
                    icon={Wallet}
                    tone="rose"
                  />
                </section>

                <section
                  className="grid gap-5 xl:grid-cols-[1.35fr_1fr_1fr]"
                  aria-label="School charts"
                >
                  <article className="min-w-0 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm shadow-slate-200/50">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">School Finance</h3>
                        <p className="mt-1 text-xs text-slate-400">Last six months · RWF</p>
                      </div>
                      <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-600">
                        {overviewLoading ? "—" : money(overview?.stats.earnings ?? 0)}
                      </span>
                    </div>
                    <div className="mt-4 h-[230px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={overview?.finance ?? []}
                          margin={{ top: 8, right: 6, left: -18, bottom: 0 }}
                        >
                          <defs>
                            <linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#22c55e" stopOpacity={0.28} />
                              <stop offset="95%" stopColor="#22c55e" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid stroke="#f1f5f9" vertical={false} />
                          <XAxis
                            dataKey="month"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: "#94a3b8", fontSize: 10 }}
                          />
                          <YAxis
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: "#94a3b8", fontSize: 10 }}
                          />
                          <Tooltip formatter={(value) => money(Number(value))} />
                          <Area
                            type="monotone"
                            dataKey="earnings"
                            name="Fees received"
                            stroke="#22c55e"
                            strokeWidth={2.5}
                            fill="url(#incomeFill)"
                          />
                          <Area
                            type="monotone"
                            dataKey="expenses"
                            name="Expenses"
                            stroke="#f59e0b"
                            strokeWidth={2.5}
                            fill="transparent"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-5 text-[11px] font-medium text-slate-500">
                      <span className="flex items-center gap-2">
                        <i className="h-2 w-2 rounded-full bg-emerald-500" />
                        Fees received
                      </span>
                      <span className="flex items-center gap-2">
                        <i className="h-2 w-2 rounded-full bg-amber-500" />
                        Expenses
                      </span>
                    </div>
                  </article>

                  <article className="min-w-0 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm shadow-slate-200/50">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Expenses</h3>
                        <p className="mt-1 text-xs text-slate-400">Monthly spending · RWF</p>
                      </div>
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-amber-50 text-amber-500">
                        <ArrowDownRight className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="mt-4 h-[230px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={overview?.finance ?? []}
                          margin={{ top: 8, right: 0, left: -24, bottom: 0 }}
                        >
                          <CartesianGrid stroke="#f1f5f9" vertical={false} />
                          <XAxis
                            dataKey="month"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: "#94a3b8", fontSize: 9 }}
                          />
                          <YAxis
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: "#94a3b8", fontSize: 9 }}
                          />
                          <Tooltip formatter={(value) => money(Number(value))} />
                          <Bar
                            dataKey="expenses"
                            name="Expenses"
                            fill="#f59e0b"
                            radius={[6, 6, 6, 6]}
                            maxBarSize={22}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-3 rounded-2xl bg-gradient-to-r from-amber-50 to-rose-50 px-4 py-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-rose-500">
                        {formatDate(viewMonth, { month: "long" })} expenses
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-slate-900">
                        {overviewLoading ? "—" : money(overview?.stats.expenses ?? 0)}
                      </p>
                    </div>
                  </article>

                  <article className="min-w-0 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm shadow-slate-200/50">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Student records</h3>
                      <p className="mt-1 text-xs text-slate-400">By enrollment status</p>
                    </div>
                    {overview?.studentsByStatus.length ? (
                      <div className="relative mt-2 h-[190px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={overview.studentsByStatus}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={52}
                              outerRadius={78}
                              paddingAngle={3}
                              stroke="none"
                            >
                              {overview.studentsByStatus.map((entry) => (
                                <Cell
                                  key={entry.name}
                                  fill={studentColors[entry.name] ?? "#94a3b8"}
                                />
                              ))}
                            </Pie>
                            <Tooltip formatter={(value) => Number(value).toLocaleString()} />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                          <span className="text-xl font-extrabold text-slate-900">
                            {overview.stats.students.toLocaleString()}
                          </span>
                          <span className="text-[10px] text-slate-400">active</span>
                        </div>
                      </div>
                    ) : (
                      <div className="grid h-[190px] place-items-center text-center text-xs text-slate-400">
                        No student records yet
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-x-2 gap-y-2 border-t border-slate-100 pt-3">
                      {(overview?.studentsByStatus ?? []).slice(0, 4).map((entry) => (
                        <span
                          key={entry.name}
                          className="flex items-center gap-2 truncate text-[10px] capitalize text-slate-500"
                        >
                          <i
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: studentColors[entry.name] ?? "#94a3b8" }}
                          />
                          {entry.name.replaceAll("_", " ")}{" "}
                          <b className="text-slate-700">{entry.value}</b>
                        </span>
                      ))}
                    </div>
                  </article>
                </section>

                <section className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr_1fr]">
                  <article className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm shadow-slate-200/50">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">School Event Calendar</h3>
                        <p className="mt-1 text-xs text-slate-400">
                          Select a date to view scheduled events
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => changeMonth(-1)}
                          className="grid h-8 w-8 place-items-center rounded-full text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          aria-label="Previous month"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => changeMonth(1)}
                          className="grid h-8 w-8 place-items-center rounded-full text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          aria-label="Next month"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-4 text-center text-sm font-extrabold text-slate-800">
                      {formatDate(viewMonth, { month: "long", year: "numeric" })}
                    </p>
                    <div className="mt-3 grid grid-cols-7 gap-y-1 text-center">
                      {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => (
                        <span
                          key={`${day}-${index}`}
                          className={`pb-2 text-[10px] font-bold ${index === 6 ? "text-rose-500" : "text-slate-400"}`}
                        >
                          {day}
                        </span>
                      ))}
                      {calendarDays.map((day, index) => {
                        if (day === null) return <span key={`blank-${index}`} />;
                        const isSelected =
                          day === selectedDay.getDate() &&
                          viewMonth.getMonth() === selectedDay.getMonth() &&
                          viewMonth.getFullYear() === selectedDay.getFullYear();
                        const dayKey = `${viewMonth.getFullYear()}-${String(viewMonth.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                        const hasEvent = (overview?.events ?? []).some(
                          (event) => event.startsAt.slice(0, 10) === dayKey,
                        );
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() =>
                              setSelectedDay(
                                new Date(viewMonth.getFullYear(), viewMonth.getMonth(), day),
                              )
                            }
                            className={`relative mx-auto grid h-8 w-8 place-items-center rounded-lg text-[11px] transition ${isSelected ? "bg-gradient-to-br from-rose-500 to-fuchsia-600 font-bold text-white shadow-md shadow-rose-300/50" : "text-slate-600 hover:bg-rose-50 hover:text-rose-600"}`}
                            aria-pressed={isSelected}
                          >
                            {day}
                            {hasEvent && (
                              <i
                                className={`absolute bottom-0.5 h-1 w-1 rounded-full ${isSelected ? "bg-white" : "bg-emerald-500"}`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <p className="text-[11px] font-bold text-slate-700">
                        {formatDate(selectedDay, {
                          weekday: "long",
                          day: "numeric",
                          month: "short",
                        })}
                      </p>
                      {eventsForSelectedDay.length ? (
                        eventsForSelectedDay.map((event) => (
                          <div
                            key={event.id}
                            className="mt-2 rounded-xl bg-gradient-to-r from-rose-50 to-fuchsia-50 px-3 py-2 text-[11px]"
                          >
                            <p className="font-semibold text-rose-700">{event.title}</p>
                            <p className="mt-0.5 text-slate-500">
                              {event.venue || "School campus"} ·{" "}
                              {formatDate(new Date(event.startsAt), {
                                hour: "numeric",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="mt-1 text-[11px] text-slate-400">
                          No scheduled events for this date.
                        </p>
                      )}
                    </div>
                  </article>

                  <article className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm shadow-slate-200/50">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Website traffic</h3>
                        <p className="mt-1 text-xs text-slate-400">Visitor analytics</p>
                      </div>
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-violet-50 text-violet-500">
                        <Activity className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="mt-6 rounded-3xl border border-dashed border-rose-200 bg-gradient-to-br from-rose-50/60 to-fuchsia-50/60 px-5 py-8 text-center">
                      <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-white text-rose-400 shadow-sm">
                        <Activity className="h-5 w-5" />
                      </div>
                      <p className="mt-3 text-sm font-semibold text-slate-700">
                        Analytics not connected
                      </p>
                      <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-slate-500">
                        Connect a website analytics source to see visits, channels and page views
                        here.
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between text-[11px] text-slate-400">
                      <span>Traffic sources</span>
                      <span>Waiting for data</span>
                    </div>
                  </article>

                  <article
                    id="dashboard-notices"
                    className="scroll-mt-24 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm shadow-slate-200/50"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Latest notices & news</h3>
                        <p className="mt-1 text-xs text-slate-400">Published school updates</p>
                      </div>
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-rose-50 text-rose-500">
                        <Bell className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="mt-4 space-y-3">
                      {filteredNotices.length ? (
                        filteredNotices.map((notice) => (
                          <div
                            key={notice.id}
                            className="rounded-xl border-l-2 border-rose-500 bg-slate-50/60 pl-3 pr-3 py-2 transition hover:bg-rose-50/60"
                          >
                            <p className="line-clamp-1 text-xs font-semibold text-slate-800">
                              {notice.title}
                            </p>
                            <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-slate-500">
                              {notice.excerpt || "Published school update"}
                            </p>
                            <p className="mt-1 text-[10px] font-medium text-slate-400">
                              {notice.publishedAt
                                ? formatDate(new Date(notice.publishedAt), {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                  })
                                : "Published"}
                            </p>
                          </div>
                        ))
                      ) : (
                        <div className="grid min-h-36 place-items-center rounded-2xl bg-slate-50 px-4 text-center text-xs text-slate-400">
                          {search ? "No notices match your search." : "No published notices yet."}
                        </div>
                      )}
                    </div>
                  </article>
                </section>

                <p className="flex items-center justify-center gap-2 pb-2 text-[10px] text-slate-400">
                  <ArrowUpRight className="h-3 w-3" /> Counts and finance charts come from the
                  connected MySQL records. Website analytics are not connected.
                </p>
              </>
            )}
          </main>
        </div>
      </div>
    </Localized>
  );
}

function RoleDashboard({
  fullName,
  roles,
  sections,
  onOpenSection,
}: {
  fullName: string;
  roles: string[];
  sections: (typeof sidebarItems)[number][];
  onOpenSection: (section: string) => void;
}) {
  const descriptions: Record<string, string> = {
    "Website Setting": "Manage the school website and public information.",
    Admission: "Work with student admission records and enrollment tasks.",
    Academics: "Open your academic planning and learning tools.",
    Attendance: "Review attendance tools available to your account.",
    Exam: "View examination and student results tools.",
    "Marks Appeals": "Review or respond to mark appeals assigned to you.",
    "Results Review": "Review marks, student records, and result settings.",
    Notice: "Read school notices and announcements.",
    Library: "Open library tools and resources.",
    Inventory: "Manage school equipment and inventory records.",
    Messaging: "Open your school messages and conversations.",
    Homework: "View and manage homework for your classes or child.",
    "Fees Collection": "Review fee information available to your account.",
    "Users & Roles": "Manage user accounts and assigned school roles.",
    Hostel: "Open hostel information and management tools.",
    Expense: "Review school expense records and finance tools.",
  };

  return (
    <Localized>
      <section className="space-y-6" aria-labelledby="role-dashboard-heading">
        <div className="rounded-3xl bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-800 p-6 text-white shadow-sm sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-200">
            {roles.map(formatRole).join(" · ")} workspace
          </p>
          <h2 id="role-dashboard-heading" className="mt-2 text-2xl font-extrabold sm:text-3xl">
            Welcome, {fullName}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-100">
            Your dashboard brings together the school tools and information available to your
            account. Choose a section below to continue.
          </p>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
              Your access
            </p>
            <h3 className="mt-1 text-xl font-extrabold text-slate-900">Available sections</h3>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
            {sections.length} sections
          </span>
        </div>

        {sections.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {sections.map(({ label, icon: Icon }) => (
              <button
                key={label}
                type="button"
                onClick={() => onOpenSection(label)}
                className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
              >
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-800 transition group-hover:bg-emerald-100">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="mt-4 block font-bold text-slate-900">{label}</span>
                <span className="mt-1 block text-sm leading-5 text-slate-500">
                  {descriptions[label] ?? "Open this school workspace section."}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            No dashboard sections are assigned to your account yet. Contact a school administrator
            if you need access.
          </p>
        )}
      </section>
    </Localized>
  );
}
