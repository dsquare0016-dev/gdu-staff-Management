import { useEffect, useState, useCallback } from "react";
import { read, write } from "@/lib/adapters/localStore";
import insforgeClient from '@/lib/insforgeClient';
import { DATABASE_MODE } from "@/config/databaseMode";
import {
  STAFF, DEPARTMENTS, ATTENDANCE, ALLOWANCES, ANNOUNCEMENTS,
  NOTIFICATIONS, TICKETS, DOCUMENTS, AUDIT_LOGS,
} from "@/lib/mock/seed";
import type {
  Staff, Department, AttendanceRecord, AllowanceRequest, Announcement,
  Notification, Ticket, DocumentItem, AuditLog, ChatMessage, PaymentHistory
} from "@/lib/types";

type Seeds = {
  staff: Staff[]; departments: Department[]; attendance: AttendanceRecord[];
  allowances: AllowanceRequest[]; announcements: Announcement[];
  notifications: Notification[]; tickets: Ticket[]; documents: DocumentItem[];
  auditLogs: AuditLog[];
  chatMessages: ChatMessage[];
  paymentHistory: PaymentHistory[];
};

const SEEDS: Seeds = {
  staff: STAFF, departments: DEPARTMENTS, attendance: ATTENDANCE,
  allowances: ALLOWANCES, announcements: ANNOUNCEMENTS, notifications: NOTIFICATIONS,
  tickets: TICKETS, documents: DOCUMENTS, auditLogs: AUDIT_LOGS,
  chatMessages: [
    { id: "m1_1", from: "GDU003", to: "GDU001", body: "Hello Ibrahim, please review the registration form.", createdAt: new Date(Date.now() - 3600000).toISOString(), read: false },
    { id: "m1_2", from: "GDU004", to: "GDU001", body: "Draft report is ready for your signature.", createdAt: new Date(Date.now() - 1800000).toISOString(), read: false },
    { id: "m2_1", from: "GDU001", to: "GDU002", body: "Hi Amina, did you approve the new HR document?", createdAt: new Date(Date.now() - 7200000).toISOString(), read: false },
    { id: "m2_2", from: "GDU003", to: "GDU002", body: "Please check the department settings.", createdAt: new Date(Date.now() - 3600000).toISOString(), read: false },
    { id: "m3_1", from: "GDU002", to: "GDU003", body: "Chidinma, the program agenda has been updated.", createdAt: new Date(Date.now() - 5400000).toISOString(), read: false },
    { id: "m_others", from: "GDU001", to: "GDU004", body: "Musa, please check the monthly budget projections.", createdAt: new Date().toISOString(), read: false },
    { id: "m_others2", from: "GDU001", to: "GDU005", body: "Dr. Abdullahi, we are ready for the review meeting.", createdAt: new Date().toISOString(), read: false },
    { id: "m_others3", from: "GDU001", to: "GDU006", body: "Fatima, please print the TA brief.", createdAt: new Date().toISOString(), read: false },
    { id: "m_others4", from: "GDU001", to: "GDU007", body: "Samuel, the database migration needs verification.", createdAt: new Date().toISOString(), read: false },
    { id: "m_others5", from: "GDU001", to: "GDU008", body: "Grace, please publish the media release.", createdAt: new Date().toISOString(), read: false },
  ],
  paymentHistory: [],
};

// Map seed keys to database table names
function mapKeyToTable(key: string): string {
  if (key === "auditLogs") return "audit_logs";
  if (key === "chatMessages") return "chat_messages";
  if (key === "paymentHistory") return "payment_history";
  return key; // staff, departments, allowances, etc.
}


// Map camelCase to snake_case for DB columns
function camelToSnake(str: string): string {
  return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

// Map snake_case to camelCase for TS
function snakeToCamel(str: string): string {
  return str.replace(/([-_][a-z])/g, (group) =>
    group.toUpperCase().replace("-", "").replace("_", "")
  );
}

function mapObjKeys(obj: any, transform: (s: string) => string): any {
  if (!obj || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map((x) => mapObjKeys(x, transform));
  const out: any = {};
  for (const k of Object.keys(obj)) {
    let newKey = transform(k);
    if (k === "from" && transform === camelToSnake) newKey = "from_staff_id";
    if (k === "to" && transform === camelToSnake) newKey = "to_staff_id";
    if (k === "from_staff_id" && transform === snakeToCamel) newKey = "from";
    if (k === "to_staff_id" && transform === snakeToCamel) newKey = "to";
    out[newKey] = mapObjKeys(obj[k], transform);
  }
  return out;
}

export function useCollection<K extends keyof Seeds>(key: K) {
  const [data, setData] = useState<Seeds[K]>(() => {
    if (typeof window !== "undefined" && DATABASE_MODE === "mock") {
      return read(key, SEEDS[key]);
    }
    return SEEDS[key];
  });
  const [loading, setLoading] = useState(DATABASE_MODE === "supabase" && (key === "departments" || key === "announcements" || key === "documents" || key === "notifications" || key === "tickets" || key === "paymentHistory" || key === "auditLogs"));

  const [error, setError] = useState<string | null>(null);

  // Sync state between different useCollection instances
  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail && customEvent.detail.key === key) {
        setData(customEvent.detail.next);
      }
    };
    window.addEventListener("gdu:collection_updated", handleUpdate);
    return () => {
      window.removeEventListener("gdu:collection_updated", handleUpdate);
    };
  }, [key]);

  useEffect(() => {
    if (DATABASE_MODE === "mock" || (key !== "departments" && key !== "announcements" && key !== "documents" && key !== "notifications" && key !== "tickets" && key !== "paymentHistory" && key !== "auditLogs")) {
      // Non-target collections or mock mode: use local data only
      const localData = read(key, SEEDS[key]);
      if (key === "chatMessages" && (!localData || localData.length === 0)) {
        setData(SEEDS.chatMessages);
        write(key, SEEDS.chatMessages);
      } else if (key === "staff" && Array.isArray(localData)) {
        const hasNewFields = localData.some(s => s.transferStatus !== undefined);
        if (!hasNewFields) {
          setData(SEEDS.staff);
          write(key, SEEDS.staff);
        } else {
          setData(localData);
        }
      } else {
        setData(localData);
      }
      setLoading(false);
      return;
    }

    // InsForge mode for target collections (departments or announcements)
    let active = true;
    const tableName = mapKeyToTable(key);

    async function loadData() {
      try {
        setLoading(true);
        const { data: dbData, error } = await insforgeClient.database
          .from(tableName)
          .select("*")
          .order("id", { ascending: true });

        if (error) throw error;

        if (active) {
          if (dbData && dbData.length > 0) {
            // Map keys from snake_case back to camelCase
            const mapped = mapObjKeys(dbData, snakeToCamel);
            setData(mapped as any);
          } else {
            // Auto-seed: Insert local seed data into DB if it is empty
            const seedData = SEEDS[key];
            if (seedData.length > 0) {
              const mappedSeed = mapObjKeys(seedData, camelToSnake);
              const { error: seedError } = await insforgeClient.database.from(tableName).insert(mappedSeed);
              if (!seedError && active) {
                setData(seedData);
              }
            }
          }
        }
      } catch (err) {
        console.error(`InsForge load failed for ${key}, falling back to localStorage:`, err);
        if (active) {
          setError(err instanceof Error ? err.message : String(err));
          setData(read(key, SEEDS[key]));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadData();

    return () => {
      active = false;
    };
  }, [key]);

  const update = useCallback(async (next: Seeds[K]) => {
    setData(next);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("gdu:collection_updated", { detail: { key, next } }));
    }
    if (DATABASE_MODE === "mock") {
      write(key, next);
      return;
    }

    // InsForge write (only for departments or announcements)
    if (DATABASE_MODE === "supabase" && (key === "departments" || key === "announcements" || key === "documents" || key === "notifications" || key === "tickets" || key === "paymentHistory" || key === "auditLogs")) {
      try {
        const tableName = mapKeyToTable(key);
        let mappedNext = mapObjKeys(next, camelToSnake);
        if (key === "tickets" && Array.isArray(mappedNext)) {
          mappedNext = mappedNext.map((t: any) => {
            const { read, ...rest } = t;
            return rest;
          });
        }
        const { error } = await insforgeClient.database.from(tableName).upsert(mappedNext);
        if (error) throw error;
      } catch (err) {
        console.error(`InsForge write failed for ${key}, falling back to localStorage:`, err);
        setError(err instanceof Error ? err.message : String(err));
        write(key, next);
      }
    } else {
      // Fallback for other keys
      write(key, next);
    }
  }, [key]);

  return [data, update, loading, error] as const;
}

export const uid = () => Math.random().toString(36).slice(2, 10);
