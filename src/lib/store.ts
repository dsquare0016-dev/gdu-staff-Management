import { useEffect, useState, useCallback } from "react";
import { read, write } from "@/lib/adapters/localStore";
import { supabase } from "@/integrations/supabase/client";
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
  chatMessages: [],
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
  const [loading, setLoading] = useState(DATABASE_MODE === "supabase");

  useEffect(() => {
    if (DATABASE_MODE === "mock") {
      setData(read(key, SEEDS[key]));
      setLoading(false);
      return;
    }

    // Supabase Mode
    let active = true;
    const tableName = mapKeyToTable(key);

    async function loadData() {
      try {
        setLoading(true);
        const { data: dbData, error } = await supabase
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
              const { error: seedError } = await supabase.from(tableName).insert(mappedSeed);
              if (!seedError && active) {
                setData(seedData);
              }
            }
          }
        }
      } catch (err) {
        console.error(`Supabase load failed for ${key}, falling back to localStorage:`, err);
        if (active) {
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
    if (DATABASE_MODE === "mock") {
      write(key, next);
      return;
    }

    // Supabase mode
    try {
      const tableName = mapKeyToTable(key);
      const mappedNext = mapObjKeys(next, camelToSnake);
      const { error } = await supabase.from(tableName).upsert(mappedNext);
      if (error) throw error;
    } catch (err) {
      console.error(`Supabase write failed for ${key}, falling back to localStorage:`, err);
      write(key, next);
    }
  }, [key]);

  return [data, update, loading] as const;
}

export const uid = () => Math.random().toString(36).slice(2, 10);
