export type Role =
  | "super_admin"
  | "admin"
  | "staff"
  | "accounts"
  | "dg"
  | "technical_assistant"
  | "ict"
  | "adhoc";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  staffId: string;
  department: string;
  position: string;
  avatar?: string;
}

export interface Staff {
  id: string;
  staffId: string;
  fullName: string;
  email: string;
  phone: string;
  rank: string;
  gradeLevel: string;
  step: string;
  department: string;
  position: string;
  role: Role;
  employmentDate: string;
  qualification: string;
  gender: "Male" | "Female";
  dob: string;
  state: string;
  lga: string;
  address: string;
  nextOfKin: string;
  nextOfKinPhone?: string;
  nextOfKinRelationship?: string;
  nextOfKinAddress?: string;
  accountName: string;
  bankName: string;
  accountNumber: string;
  status: "Active" | "Inactive";
  passport?: string;
  signature?: string;
  retirementDate?: string;
  is_verified?: boolean;
  password_hash?: string;
  paymentStatus?: "Pending" | "Processing" | "Paid";
  approvalStatus?: "Pending" | "Approved" | "Declined";
  lastPaymentDate?: string;
  mda: string;
  psn?: string;
  nin?: string;
  bvn?: string;
  transferStatus: "Active / In Office" | "Transferred In" | "Transferred Out";
}

export interface Department {
  id: string;
  name: string;
  head: string;
  description: string;
  staffCount: number;
  status: "Active" | "Inactive";
}

export interface AttendanceRecord {
  id: string;
  staffId: string;
  date: string;
  status: "Present" | "Late" | "Absent";
  note?: string;
}

export interface AllowanceRequest {
  id: string;
  staffId: string;
  staffName: string;
  month: string;
  attendancePct: number;
  amount: number;
  status: "Pending" | "Approved" | "Declined" | "Paid" | "Processing" | "Verified";
  declineReason?: string;
  createdAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: "All" | Role | string;
  pinned: boolean;
  published: boolean;
  createdAt: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "alert";
  read: boolean;
  createdAt: string;
}

export interface Ticket {
  id: string;
  subject: string;
  category: string;
  priority: "Low" | "Medium" | "High" | "Critical";
  status: "Open" | "In Progress" | "Resolved" | "Escalated";
  description: string;
  raisedBy: string;
  createdAt: string;
  read?: boolean;
}

export interface DocumentItem {
  id: string;
  name: string;
  category: string;
  owner: string;
  uploadedAt: string;
  status: "Pending" | "Approved" | "Rejected";
  accessControl: "Only Me" | "Selected Users" | "All Users";
  allowedUsers?: string[];
  fileContent?: string;
  fileSize?: number;
  fileType?: string;
}

export interface AuditLog {
  id: string;
  user: string;
  action: string;
  module: string;
  datetime: string;
  status: "Success" | "Failed";
  ip: string;
}

export interface ChatMessage {
  id: string;
  from: string;
  to: string;
  body: string;
  createdAt: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string;
  read?: boolean;
  deliveryStatus?: "sending" | "sent" | "delivered" | "failed" | "read";
  messageType?: "text" | "file" | "voice" | "image";
  readBy?: string[];
  updatedAt?: string;
}

export interface ChatGroup {
  id: string;
  name: string;
  description: string;
  createdBy: string;
  createdAt: string;
}

export interface ChatGroupMember {
  id: string;
  groupId: string;
  staffId: string;
  role: "admin" | "member";
  joinedAt: string;
}

export interface PaymentHistory {
  id: string;
  staffId: string;
  staffName: string;
  amount: number;
  status: string;
  actionBy: string;
  createdAt: string;
}

export interface SystemAlert {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  type: "critical" | "warning" | "info";
}
