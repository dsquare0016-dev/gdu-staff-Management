import { useEffect, useState, useCallback } from "react";
import { read, write } from "@/lib/adapters/localStore";
import {
  STAFF, DEPARTMENTS, ATTENDANCE, ALLOWANCES, ANNOUNCEMENTS,
  NOTIFICATIONS, TICKETS, DOCUMENTS, AUDIT_LOGS,
} from "@/lib/mock/seed";
import type {
  Staff, Department, AttendanceRecord, AllowanceRequest, Announcement,
  Notification, Ticket, DocumentItem, AuditLog,
} from "@/lib/types";

type Seeds = {
  staff: Staff[]; departments: Department[]; attendance: AttendanceRecord[];
  allowances: AllowanceRequest[]; announcements: Announcement[];
  notifications: Notification[]; tickets: Ticket[]; documents: DocumentItem[];
  auditLogs: AuditLog[];
};

const SEEDS: Seeds = {
  staff: STAFF, departments: DEPARTMENTS, attendance: ATTENDANCE,
  allowances: ALLOWANCES, announcements: ANNOUNCEMENTS, notifications: NOTIFICATIONS,
  tickets: TICKETS, documents: DOCUMENTS, auditLogs: AUDIT_LOGS,
};

export function useCollection<K extends keyof Seeds>(key: K) {
  const [data, setData] = useState<Seeds[K]>(SEEDS[key]);
  useEffect(() => { setData(read(key, SEEDS[key])); }, [key]);
  const update = useCallback((next: Seeds[K]) => {
    setData(next); write(key, next);
  }, [key]);
  return [data, update] as const;
}

export const uid = () => Math.random().toString(36).slice(2, 10);
