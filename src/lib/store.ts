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
  Notification, Ticket, DocumentItem, AuditLog, ChatMessage, PaymentHistory,
  ChatGroup, ChatGroupMember
} from "@/lib/types";

type Seeds = {
  staff: Staff[]; departments: Department[]; attendance: AttendanceRecord[];
  allowances: AllowanceRequest[]; announcements: Announcement[];
  notifications: Notification[]; tickets: Ticket[]; documents: DocumentItem[];
  auditLogs: AuditLog[];
  chatMessages: ChatMessage[];
  paymentHistory: PaymentHistory[];
  chatGroups: ChatGroup[];
  chatGroupMembers: ChatGroupMember[];
};

if (typeof window !== "undefined") {
  const RESET_VERSION = "20260618_v2";
  const currentReset = localStorage.getItem("gdu:data_reset_ver");
  if (currentReset !== RESET_VERSION) {
    const keysToReset = [
      "staff", "departments", "attendance", "allowances", "announcements", 
      "notifications", "tickets", "documents", "auditLogs", 
      "chatMessages", "paymentHistory", "chatGroups", "chatGroupMembers"
    ];
    keysToReset.forEach(k => {
      localStorage.removeItem(k);
      localStorage.removeItem(`gdu:seeded:${k}`);
    });
    localStorage.setItem("gdu:data_reset_ver", RESET_VERSION);
  }
}

const SEEDS: Seeds = {
  staff: STAFF, departments: DEPARTMENTS, attendance: ATTENDANCE,
  allowances: ALLOWANCES, announcements: ANNOUNCEMENTS, notifications: NOTIFICATIONS,
  tickets: TICKETS, documents: DOCUMENTS, auditLogs: AUDIT_LOGS,
  chatMessages: [],
  paymentHistory: [],
  chatGroups: [
    { id: "g_general", name: "General GDU Hub", description: "General discussions for GDU", createdBy: "GDU001", createdAt: new Date().toISOString() }
  ],
  chatGroupMembers: [
    { id: "gm1", groupId: "g_general", staffId: "GDU001", role: "admin", joinedAt: new Date().toISOString() }
  ]
};

// Map seed keys to database table names
function mapKeyToTable(key: string): string {
  if (key === "auditLogs") return "audit_logs";
  if (key === "chatMessages") return "chat_messages";
  if (key === "paymentHistory") return "payment_history";
  if (key === "chatGroups") return "chat_groups";
  if (key === "chatGroupMembers") return "chat_group_members";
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
    if (DATABASE_MODE === "mock") {
      // Mock mode: use local data only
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

    // InsForge mode for target collections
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
          const seededMarker = localStorage.getItem(`gdu:seeded:${key}`);
          if (dbData && dbData.length > 0) {
            // Map keys from snake_case back to camelCase
            const mapped = mapObjKeys(dbData, snakeToCamel);
            setData(mapped as any);
            if (!seededMarker) {
              localStorage.setItem(`gdu:seeded:${key}`, "true");
            }
          } else {
            if (!seededMarker) {
              // Auto-seed: Insert local seed data into DB if it is empty and not seeded before
              const seedData = SEEDS[key];
              if (seedData && seedData.length > 0) {
                const mappedSeed = mapObjKeys(seedData, camelToSnake);
                const { error: seedError } = await insforgeClient.database.from(tableName).insert(mappedSeed);
                if (!seedError && active) {
                  setData(seedData);
                  localStorage.setItem(`gdu:seeded:${key}`, "true");
                }
              } else {
                setData([] as any);
              }
            } else {
              setData([] as any);
            }
          }
        }
      } catch (err: any) {
        console.error(`InsForge load failed for ${key}, falling back to localStorage:`, err);
        if (active) {
          setData(read(key, SEEDS[key]));
          setError(null); // Prevent fatal component crashes by resolving with fallback data
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadData();

    let intervalId: any;
    if (DATABASE_MODE === "supabase" && ["chatMessages", "chatGroups", "chatGroupMembers"].includes(key)) {
      intervalId = setInterval(loadData, 5000);
    }

    return () => {
      active = false;
      if (intervalId) clearInterval(intervalId);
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

    // InsForge write
    if (DATABASE_MODE === "supabase") {
      try {
        const tableName = mapKeyToTable(key);
        const mappedNext = mapObjKeys(next, camelToSnake);
        const { error } = await insforgeClient.database.from(tableName).upsert(mappedNext);
        if (error) throw error;
      } catch (err: any) {
        console.error(`InsForge write failed for ${key}, falling back to localStorage:`, err);
        write(key, next);
        setError(null);
      }
    } else {
      write(key, next);
    }
  }, [key]);

  return [data, update, loading, error] as const;
}

export const uid = () => Math.random().toString(36).slice(2, 10);
