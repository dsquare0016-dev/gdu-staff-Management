import type {
  Staff,
  Department,
  AttendanceRecord,
  AllowanceRequest,
  Announcement,
  Notification,
  Ticket,
  DocumentItem,
  AuditLog,
  Role,
  User,
} from "@/lib/types";

export const DEMO_PASSWORD = "GDU@kogi2026";

export const DEMO_USERS: User[] = [
  {
    id: "u1",
    email: "kogigdu@gmail.com",
    name: "Ibrahim Yakubu",
    role: "super_admin",
    staffId: "GDUADMIN",
    department: "DG Office",
    position: "Super Administrator",
  },
];

export const DEPARTMENTS: Department[] = [
  {
    id: "d1",
    name: "DG Office",
    head: "Ibrahim Yakubu",
    description: "Office of the Director General",
    staffCount: 1,
    status: "Active",
  },
  {
    id: "d2",
    name: "Administration",
    head: "None",
    description: "General administrative coordination",
    staffCount: 0,
    status: "Active",
  },
  {
    id: "d3",
    name: "Finance and Accounts",
    head: "None",
    description: "Payroll, allowances and financial control",
    staffCount: 0,
    status: "Active",
  },
  {
    id: "d4",
    name: "ICT and Operations",
    head: "None",
    description: "Technology, infrastructure and operations",
    staffCount: 0,
    status: "Active",
  },
  {
    id: "d5",
    name: "Strategy and Delivery",
    head: "None",
    description: "Programme delivery and governance reform",
    staffCount: 0,
    status: "Active",
  },
];

export const STAFF: Staff[] = [
  {
    id: "s1",
    staffId: "GDUADMIN",
    fullName: "Ibrahim Yakubu",
    email: "kogigdu@gmail.com",
    phone: "+2348010000000",
    rank: "Director",
    gradeLevel: "GL 16",
    step: "Step 1",
    department: "DG Office",
    position: "Super Administrator",
    role: "super_admin",
    employmentDate: "2015-01-15",
    qualification: "M.Sc",
    gender: "Male",
    dob: "1980-01-12",
    state: "Kogi",
    lga: "Lokoja",
    address: "GDU HQ, Lokoja, Kogi State",
    nextOfKin: "Aisha Yakubu",
    accountName: "Ibrahim Yakubu",
    bankName: "Zenith Bank",
    accountNumber: "0100000000",
    status: "Active",
    mda: "GDU Office",
    psn: "PSN-10000",
    nin: "123456789012340",
    bvn: "987654321098760",
    transferStatus: "Active / In Office",
  },
];

export const ATTENDANCE: AttendanceRecord[] = [];

export const ALLOWANCES: AllowanceRequest[] = [];

export const ANNOUNCEMENTS: Announcement[] = [
  {
    id: "an1",
    title: "Quarterly Delivery Review",
    body: "All directors to submit Q2 delivery reports by Friday.",
    audience: "All",
    pinned: true,
    published: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: "an2",
    title: "ICT System Upgrade",
    body: "Scheduled maintenance window this Saturday, 10pm–2am.",
    audience: "All",
    pinned: false,
    published: true,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

export const NOTIFICATIONS: Notification[] = [
  {
    id: "n1",
    title: "Attendance marked",
    message: "Your attendance for today was recorded.",
    type: "success",
    read: false,
    createdAt: new Date().toISOString(),
  },
];

export const TICKETS: Ticket[] = [];

export const DOCUMENTS: DocumentItem[] = [
  {
    id: "doc1",
    name: "Staff Handbook 2026.pdf",
    category: "Policy",
    owner: "HR",
    uploadedAt: new Date().toISOString(),
    status: "Approved",
    accessControl: "All Users",
  },
];

export const AUDIT_LOGS: AuditLog[] = [
  {
    id: "al1",
    user: "superadmin@gdu.gov.ng",
    action: "Login",
    module: "Auth",
    datetime: new Date().toISOString(),
    status: "Success",
    ip: "10.0.0.12",
  },
];

export const ROLES_LIST: { role: Role; label: string; description: string }[] = [
  {
    role: "super_admin",
    label: "Super Admin",
    description: "Full system access and configuration.",
  },
  { role: "admin", label: "Administrator", description: "Manage staff, departments, content." },
  { role: "staff", label: "Staff", description: "Standard staff portal access." },
  { role: "accounts", label: "Accounts Officer", description: "Approve and process allowances." },
  { role: "dg", label: "Director General", description: "Executive oversight and approvals." },
  {
    role: "technical_assistant",
    label: "Technical Assistant",
    description: "Support DG, view all reports.",
  },
  { role: "ict", label: "ICT / IT Manager", description: "Manage helpdesk and ICT systems." },
  { role: "adhoc", label: "Adhoc Staff", description: "Limited adhoc workforce access." },
];

export const PERMISSIONS = [
  "manage_staff",
  "manage_attendance",
  "approve_allowance",
  "manage_departments",
  "manage_roles",
  "manage_announcements",
  "manage_documents",
  "manage_settings",
  "view_reports",
  "chat_access",
  "manage_helpdesk",
  "manage_payroll",
] as const;

export const PERMISSION_MATRIX: Record<Role, string[]> = {
  super_admin: [...PERMISSIONS],
  admin: [
    "manage_staff",
    "manage_attendance",
    "manage_departments",
    "manage_announcements",
    "manage_documents",
    "view_reports",
    "chat_access",
  ],
  staff: ["chat_access", "view_reports"],
  accounts: ["approve_allowance", "manage_payroll", "view_reports", "chat_access"],
  dg: [...PERMISSIONS],
  technical_assistant: ["view_reports", "manage_announcements", "chat_access"],
  ict: ["manage_helpdesk", "manage_settings", "chat_access", "view_reports"],
  adhoc: ["chat_access"],
};
