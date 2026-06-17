import type {
  Staff, Department, AttendanceRecord, AllowanceRequest, Announcement,
  Notification, Ticket, DocumentItem, AuditLog, Role, User
} from "@/lib/types";

export const DEMO_PASSWORD = "GDU@123";

export const DEMO_USERS: User[] = [
  { id: "u1", email: "superadmin@gdu.gov.ng", name: "Ibrahim Yakubu", role: "super_admin", staffId: "GDU001", department: "DG Office", position: "Super Administrator" },
  { id: "u2", email: "admin@gdu.gov.ng", name: "Amina Bello", role: "admin", staffId: "GDU002", department: "Administration", position: "Administrator" },
  { id: "u3", email: "staff@gdu.gov.ng", name: "Chidinma Okeke", role: "staff", staffId: "GDU003", department: "Strategy and Delivery", position: "Programme Officer" },
  { id: "u4", email: "accounts@gdu.gov.ng", name: "Musa Aliyu", role: "accounts", staffId: "GDU004", department: "Finance and Accounts", position: "Accounts Officer" },
  { id: "u5", email: "dg@gdu.gov.ng", name: "Dr. Abdullahi Sani", role: "dg", staffId: "GDU005", department: "DG Office", position: "Director General" },
  { id: "u6", email: "ta@gdu.gov.ng", name: "Fatima Idris", role: "technical_assistant", staffId: "GDU006", department: "DG Office", position: "Technical Assistant to DG" },
  { id: "u7", email: "ict@gdu.gov.ng", name: "Samuel Adekunle", role: "ict", staffId: "GDU007", department: "ICT and Operations", position: "ICT Manager" },
  { id: "u8", email: "adhoc@gdu.gov.ng", name: "Grace Ojo", role: "adhoc", staffId: "GDU008", department: "Media and Communications", position: "Adhoc Officer" },
];

export const DEPARTMENTS: Department[] = [
  { id: "d1", name: "DG Office", head: "Dr. Abdullahi Sani", description: "Office of the Director General", staffCount: 6, status: "Active" },
  { id: "d2", name: "Administration", head: "Amina Bello", description: "General administrative coordination", staffCount: 14, status: "Active" },
  { id: "d3", name: "Finance and Accounts", head: "Musa Aliyu", description: "Payroll, allowances and financial control", staffCount: 9, status: "Active" },
  { id: "d4", name: "ICT and Operations", head: "Samuel Adekunle", description: "Technology, infrastructure and operations", staffCount: 8, status: "Active" },
  { id: "d5", name: "Strategy and Delivery", head: "Chidinma Okeke", description: "Programme delivery and governance reform", staffCount: 12, status: "Active" },
  { id: "d6", name: "Technical Services", head: "Engr. Daniel Yusuf", description: "Engineering and technical advisory", staffCount: 7, status: "Active" },
  { id: "d7", name: "Human Resources", head: "Hauwa Mohammed", description: "Workforce management and welfare", staffCount: 6, status: "Active" },
  { id: "d8", name: "Monitoring and Evaluation", head: "Tunde Adeyemi", description: "M&E of state delivery programmes", staffCount: 5, status: "Active" },
  { id: "d9", name: "Media and Communications", head: "Grace Ojo", description: "Communications and public engagement", staffCount: 5, status: "Active" },
];

const STATES = ["Kogi", "Kaduna", "Lagos", "Abuja FCT", "Kano", "Rivers"];
const QUAL = ["B.Sc", "M.Sc", "HND", "MBA", "Ph.D"];
const BANKS = ["Zenith Bank", "GTBank", "Access Bank", "UBA", "First Bank"];
const FIRST = ["Ibrahim", "Amina", "Chidinma", "Musa", "Abdullahi", "Fatima", "Samuel", "Grace", "Tunde", "Hauwa", "Daniel", "Aisha", "Emeka", "Yusuf", "Ngozi", "Bola", "Chioma", "Ahmed", "Ifeanyi", "Zainab"];
const LAST = ["Yakubu", "Bello", "Okeke", "Aliyu", "Sani", "Idris", "Adekunle", "Ojo", "Adeyemi", "Mohammed", "Yusuf", "Eze", "Lawal", "Ibrahim", "Adamu", "Nwosu", "Okafor", "Abubakar", "Olawale", "Hassan"];

const rnd = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const pad = (n: number, l = 3) => String(n).padStart(l, "0");

export const STAFF: Staff[] = (() => {
  const list: Staff[] = [];
  // include demo users as staff entries too
  DEMO_USERS.forEach((u, i) => {
    list.push({
      id: `s${i + 1}`,
      staffId: u.staffId,
      fullName: u.name,
      email: u.email,
      phone: `+23480${pad(10000000 + i, 8)}`,
      rank: ["Officer I", "Officer II", "Principal Officer", "Director", "Asst. Director"][i % 5],
      gradeLevel: `GL ${[8, 10, 12, 14, 16, 9, 13, 7][i]}`,
      step: `Step ${(i % 6) + 1}`,
      department: u.department,
      position: u.position,
      role: u.role,
      employmentDate: `20${15 + (i % 9)}-0${(i % 9) + 1}-15`,
      qualification: rnd(QUAL),
      gender: i % 2 === 0 ? "Male" : "Female",
      dob: `198${i % 10}-0${(i % 9) + 1}-12`,
      state: rnd(STATES),
      lga: "Lokoja",
      address: "GDU HQ, Lokoja, Kogi State",
      nextOfKin: rnd(FIRST) + " " + rnd(LAST),
      accountName: u.name,
      bankName: rnd(BANKS),
      accountNumber: `0${pad(10000000 + i * 7, 9)}`,
      status: "Active",
      mda: "GDU Office",
      psn: `PSN-${pad(10000 + i, 5)}`,
      nin: `12345678901234${i % 10}`,
      bvn: `98765432109876${i % 10}`,
      transferStatus: "Active / In Office",
    });
  });
  for (let i = 0; i < 40; i++) {
    const fn = rnd(FIRST), ln = rnd(LAST);
    const d = rnd(DEPARTMENTS).name;
    list.push({
      id: `s${list.length + 1}`,
      staffId: `GDU${pad(list.length + 1)}`,
      fullName: `${fn} ${ln}`,
      email: `${fn.toLowerCase()}.${ln.toLowerCase()}@gdu.gov.ng`,
      phone: `+23481${pad(20000000 + i, 8)}`,
      rank: ["Officer I", "Officer II", "Principal Officer", "Asst. Director"][i % 4],
      gradeLevel: `GL ${[7, 8, 9, 10, 12, 14][i % 6]}`,
      step: `Step ${(i % 6) + 1}`,
      department: d,
      position: ["Programme Officer", "Analyst", "Coordinator", "Engineer", "Communications Officer"][i % 5],
      role: "staff",
      employmentDate: `20${15 + (i % 9)}-${pad((i % 12) + 1, 2)}-10`,
      qualification: rnd(QUAL),
      gender: i % 2 === 0 ? "Female" : "Male",
      dob: `199${i % 10}-${pad((i % 12) + 1, 2)}-22`,
      state: rnd(STATES),
      lga: "Lokoja",
      address: "Lokoja, Kogi State",
      nextOfKin: rnd(FIRST) + " " + rnd(LAST),
      accountName: `${fn} ${ln}`,
      bankName: rnd(BANKS),
      accountNumber: `0${pad(20000000 + i * 13, 9)}`,
      status: i % 17 === 0 ? "Inactive" : "Active",
      mda: rnd(["Ministry of Finance", "Ministry of Health", "Ministry of Education", "GDU HQ"]),
      psn: `PSN-${pad(20000 + i, 5)}`,
      nin: `1234567890${pad(10000 + i, 5)}`,
      bvn: `9876543210${pad(10000 + i, 5)}`,
      transferStatus: i % 20 === 0 ? "Transferred In" : i % 25 === 0 ? "Transferred Out" : "Active / In Office",
    });
  }
  return list;
})();

export const ATTENDANCE: AttendanceRecord[] = (() => {
  const out: AttendanceRecord[] = [];
  const today = new Date();
  STAFF.forEach((s) => {
    for (let d = 0; d < 22; d++) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - d);
      const r = Math.random();
      const status: AttendanceRecord["status"] = r > 0.15 ? "Present" : r > 0.07 ? "Late" : "Absent";
      out.push({ id: `${s.id}-${d}`, staffId: s.staffId, date: dt.toISOString().slice(0, 10), status });
    }
  });
  return out;
})();

export const ALLOWANCES: AllowanceRequest[] = STAFF.slice(0, 18).map((s, i) => {
  const statuses: AllowanceRequest["status"][] = ["Pending", "Approved", "Paid", "Declined", "Processing"];
  return {
    id: `a${i + 1}`,
    staffId: s.staffId,
    staffName: s.fullName,
    month: "2026-06",
    attendancePct: 70 + Math.floor(Math.random() * 30),
    amount: 75000 + (i % 4) * 15000,
    status: statuses[i % statuses.length],
    declineReason: i % 5 === 3 ? "Attendance below threshold" : undefined,
    createdAt: new Date(Date.now() - i * 86400000).toISOString(),
  };
});

export const ANNOUNCEMENTS: Announcement[] = [
  { id: "an1", title: "Quarterly Delivery Review", body: "All directors to submit Q2 delivery reports by Friday.", audience: "All", pinned: true, published: true, createdAt: new Date().toISOString() },
  { id: "an2", title: "ICT System Upgrade", body: "Scheduled maintenance window this Saturday, 10pm–2am.", audience: "All", pinned: false, published: true, createdAt: new Date(Date.now() - 86400000).toISOString() },
  { id: "an3", title: "Staff Welfare Notice", body: "June allowances will be processed from the 25th.", audience: "staff", pinned: false, published: true, createdAt: new Date(Date.now() - 2 * 86400000).toISOString() },
];

export const NOTIFICATIONS: Notification[] = [
  { id: "n1", title: "Attendance marked", message: "Your attendance for today was recorded.", type: "success", read: false, createdAt: new Date().toISOString() },
  { id: "n2", title: "Allowance approved", message: "Your June allowance request has been approved.", type: "info", read: false, createdAt: new Date(Date.now() - 3600000).toISOString() },
  { id: "n3", title: "New announcement", message: "Quarterly Delivery Review pinned to the dashboard.", type: "info", read: true, createdAt: new Date(Date.now() - 7200000).toISOString() },
  { id: "n4", title: "Helpdesk ticket update", message: "Ticket #2041 has been resolved by ICT.", type: "success", read: true, createdAt: new Date(Date.now() - 86400000).toISOString() },
];

export const TICKETS: Ticket[] = [
  { id: "t1", subject: "Cannot access portal", category: "Login", priority: "High", status: "Open", description: "Receiving 401 on login attempt.", raisedBy: "GDU003", createdAt: new Date().toISOString(), read: false },
  { id: "t2", subject: "Email not syncing", category: "Email", priority: "Medium", status: "In Progress", description: "Outlook not receiving mail since morning.", raisedBy: "GDU004", createdAt: new Date(Date.now() - 86400000).toISOString(), read: false },
  { id: "t3", subject: "Password reset", category: "Account", priority: "Low", status: "Resolved", description: "Requested a password reset.", raisedBy: "GDU008", createdAt: new Date(Date.now() - 3 * 86400000).toISOString(), read: true },
  { id: "t4", subject: "Printer offline", category: "Hardware", priority: "Medium", status: "Escalated", description: "Floor 2 printer unavailable.", raisedBy: "GDU002", createdAt: new Date(Date.now() - 2 * 86400000).toISOString(), read: false },
];

export const DOCUMENTS: DocumentItem[] = [
  { id: "doc1", name: "Staff Handbook 2026.pdf", category: "Policy", owner: "HR", uploadedAt: new Date().toISOString(), status: "Approved", accessControl: "All Users" },
  { id: "doc2", name: "Q1 Delivery Report.pdf", category: "Reports", owner: "Strategy", uploadedAt: new Date().toISOString(), status: "Approved", accessControl: "All Users" },
  { id: "doc3", name: "Appointment Letter - GDU003.pdf", category: "Staff", owner: "GDU003", uploadedAt: new Date().toISOString(), status: "Pending", accessControl: "Only Me" },
];

export const AUDIT_LOGS: AuditLog[] = [
  { id: "al1", user: "superadmin@gdu.gov.ng", action: "Login", module: "Auth", datetime: new Date().toISOString(), status: "Success", ip: "10.0.0.12" },
  { id: "al2", user: "accounts@gdu.gov.ng", action: "Approved allowance", module: "Payroll", datetime: new Date(Date.now() - 3600000).toISOString(), status: "Success", ip: "10.0.0.34" },
  { id: "al3", user: "ict@gdu.gov.ng", action: "Resolved ticket", module: "Helpdesk", datetime: new Date(Date.now() - 7200000).toISOString(), status: "Success", ip: "10.0.0.55" },
];

export const ROLES_LIST: { role: Role; label: string; description: string }[] = [
  { role: "super_admin", label: "Super Admin", description: "Full system access and configuration." },
  { role: "admin", label: "Administrator", description: "Manage staff, departments, content." },
  { role: "staff", label: "Staff", description: "Standard staff portal access." },
  { role: "accounts", label: "Accounts Officer", description: "Approve and process allowances." },
  { role: "dg", label: "Director General", description: "Executive oversight and approvals." },
  { role: "technical_assistant", label: "Technical Assistant", description: "Support DG, view all reports." },
  { role: "ict", label: "ICT / IT Manager", description: "Manage helpdesk and ICT systems." },
  { role: "adhoc", label: "Adhoc Staff", description: "Limited adhoc workforce access." },
];

export const PERMISSIONS = [
  "manage_staff", "manage_attendance", "approve_allowance", "manage_departments",
  "manage_roles", "manage_announcements", "manage_documents", "manage_settings",
  "view_reports", "chat_access", "manage_helpdesk", "manage_payroll",
] as const;

export const PERMISSION_MATRIX: Record<Role, string[]> = {
  super_admin: [...PERMISSIONS],
  admin: ["manage_staff","manage_attendance","manage_departments","manage_announcements","manage_documents","view_reports","chat_access"],
  staff: ["chat_access","view_reports"],
  accounts: ["approve_allowance","manage_payroll","view_reports","chat_access"],
  dg: [...PERMISSIONS],
  technical_assistant: ["view_reports","manage_announcements","chat_access"],
  ict: ["manage_helpdesk","manage_settings","chat_access","view_reports"],
  adhoc: ["chat_access"],
};
