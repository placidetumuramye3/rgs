export type PortalRole =
  | "super_admin"
  | "school_admin"
  | "head_teacher"
  | "secretary"
  | "teacher"
  | "student"
  | "parent"
  | "accountant"
  | "librarian"
  | "patron"
  | "ict_staff"
  | "staff";

export const roleLabels: Record<PortalRole, string> = {
  super_admin: "Super Administrator",
  school_admin: "School Administrator",
  head_teacher: "Head Teacher",
  secretary: "Secretary",
  teacher: "Teacher",
  student: "Student",
  parent: "Parent or Guardian",
  accountant: "Accountant",
  librarian: "Librarian",
  patron: "Patron / Matron",
  ict_staff: "ICT Staff",
  staff: "School Staff",
};

/** Highest-priority role wins when someone holds more than one. */
const rolePriority: PortalRole[] = [
  "super_admin",
  "school_admin",
  "head_teacher",
  "accountant",
  "secretary",
  "teacher",
  "librarian",
  "patron",
  "ict_staff",
  "parent",
  "student",
  "staff",
];

export function primaryRole(roles: PortalRole[]): PortalRole | null {
  if (!roles.length) return null;
  const sorted = [...roles].sort(
    (a, b) => rolePriority.indexOf(a) - rolePriority.indexOf(b),
  );
  return sorted[0] ?? null;
}

/** Where the school-created account lands after a successful sign-in. */
export const PORTAL_HOME = "/dashboard";

/** sessionStorage key holding the page the user was aiming at before sign-in. */
export const RETURN_KEY = "portal_return_to";

/**
 * Only same-origin app paths survive a redirect. Blocks `//evil.com`,
 * `https://evil.com` and anything else a crafted sign-in link could smuggle in.
 */
export function safeRedirectPath(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  if (!value.startsWith("/")) return undefined;
  if (value.startsWith("//")) return undefined;
  if (value.includes("://")) return undefined;
  return value;
}

export type PortalModuleKey =
  | "students"
  | "staff"
  | "attendance"
  | "marks"
  | "fees"
  | "library"
  | "boarding"
  | "website"
  | "access";

export const portalModules: {
  key: PortalModuleKey;
  label: string;
  blurb: string;
  roles: PortalRole[];
}[] = [
  {
    key: "students",
    label: "Student records",
    blurb: "Enrolment, profiles, transfers",
    roles: ["super_admin", "school_admin", "head_teacher", "secretary"],
  },
  {
    key: "staff",
    label: "Teachers & staff",
    blurb: "Register, classes, subject assignments",
    roles: ["super_admin", "school_admin", "head_teacher"],
  },
  {
    key: "attendance",
    label: "Attendance",
    blurb: "Daily registers and absence reports",
    roles: [
      "super_admin",
      "school_admin",
      "head_teacher",
      "teacher",
      "patron",
      "student",
      "parent",
    ],
  },
  {
    key: "marks",
    label: "Marks & reports",
    blurb: "Scores, grades, report cards",
    roles: [
      "super_admin",
      "school_admin",
      "head_teacher",
      "teacher",
      "student",
      "parent",
    ],
  },
  {
    key: "fees",
    label: "Fees & finance",
    blurb: "Invoices, payments, balances",
    roles: [
      "super_admin",
      "school_admin",
      "accountant",
      "student",
      "parent",
    ],
  },
  {
    key: "library",
    label: "Library",
    blurb: "Catalogue, loans, fines",
    roles: [
      "super_admin",
      "school_admin",
      "librarian",
      "teacher",
      "student",
      "parent",
    ],
  },
  {
    key: "boarding",
    label: "Boarding",
    blurb: "Dormitories, patrons, leave records",
    roles: ["super_admin", "school_admin", "head_teacher", "patron"],
  },
  {
    key: "website",
    label: "Website content",
    blurb: "News, events, gallery, downloads",
    roles: ["super_admin", "school_admin", "ict_staff"],
  },
  {
    key: "access",
    label: "Users & roles",
    blurb: "Accounts, permissions, activation",
    roles: ["super_admin", "school_admin"],
  },
];

export function modulesFor(role: PortalRole | null) {
  if (!role) return [];
  return portalModules.filter((m) => m.roles.includes(role));
}
