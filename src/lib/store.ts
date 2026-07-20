import { useEffect, useState, useCallback } from "react";
import { read, write } from "@/lib/adapters/localStore";
import insforgeClient from "@/lib/insforgeClient";
import { DATABASE_MODE } from "@/config/databaseMode";
import {
  STAFF,
  DEPARTMENTS,
  ATTENDANCE,
  ALLOWANCES,
  ANNOUNCEMENTS,
  NOTIFICATIONS,
  TICKETS,
  DOCUMENTS,
  AUDIT_LOGS,
} from "@/lib/mock/seed";

export interface MessageAttachment {
  id: string;
  messageId: string;
  uploadedBy: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  storagePath: string;
  publicUrl: string;
  createdAt: string;
}

export interface VoiceNote {
  id: string;
  messageId: string;
  uploadedBy: string;
  duration: number;
  storagePath: string;
  publicUrl: string;
  createdAt: string;
}

import type {
  Staff,
  Department,
  AttendanceRecord,
  AllowanceRequest,
  Announcement,
  Notification as AppNotif,
  Ticket,
  DocumentItem,
  AuditLog,
  ChatMessage,
  PaymentHistory,
  ChatGroup,
  ChatGroupMember,
  SystemAlert,
} from "@/lib/types";

export type {
  Staff,
  Department,
  AttendanceRecord,
  AllowanceRequest,
  Announcement,
  Ticket,
  DocumentItem,
  AuditLog,
  ChatMessage,
  PaymentHistory,
  ChatGroup,
  ChatGroupMember,
  SystemAlert,
};

// Export Notification type without conflicting with the browser global
export type { AppNotif as AppNotification };
export type { AppNotif as Notification };

export interface OrganogramNode {
  id: string;
  name: string;
  role: string;
  department?: string;
  parentId: string | null;
}

type Seeds = {
  staff: Staff[];
  departments: Department[];
  attendance: AttendanceRecord[];
  allowances: AllowanceRequest[];
  announcements: Announcement[];
  notifications: AppNotif[];
  tickets: Ticket[];
  documents: DocumentItem[];
  auditLogs: AuditLog[];
  chatMessages: ChatMessage[];
  paymentHistory: PaymentHistory[];
  chatGroups: ChatGroup[];
  chatGroupMembers: ChatGroupMember[];
  systemAlerts: SystemAlert[];
  organogramNodes: OrganogramNode[];
  messageAttachments: MessageAttachment[];
  voiceNotes: VoiceNote[];
};

if (typeof window !== "undefined") {
  const RESET_VERSION = "20260713_v1";
  const currentReset = localStorage.getItem("gdu:data_reset_ver");
  if (currentReset !== RESET_VERSION) {
    const keysToReset = [
      "staff",
      "departments",
      "attendance",
      "allowances",
      "announcements",
      "notifications",
      "tickets",
      "documents",
      "auditLogs",
      "chatMessages",
      "paymentHistory",
      "chatGroups",
      "chatGroupMembers",
      "systemAlerts",
      "organogramNodes",
      "messageAttachments",
      "voiceNotes",
    ];
    keysToReset.forEach((k) => {
      localStorage.removeItem(k);
      localStorage.removeItem(`gdu:seeded:${k}`);
    });
    localStorage.setItem("gdu:data_reset_ver", RESET_VERSION);
  }
}

const SEEDS: Seeds = {
  staff: STAFF,
  departments: DEPARTMENTS,
  attendance: ATTENDANCE,
  allowances: ALLOWANCES,
  announcements: ANNOUNCEMENTS,
  notifications: NOTIFICATIONS,
  tickets: TICKETS,
  documents: DOCUMENTS,
  auditLogs: AUDIT_LOGS,
  chatMessages: [],
  paymentHistory: [],
  chatGroups: [
    {
      id: "g_general",
      name: "General GDU Hub",
      description: "General discussions for GDU",
      createdBy: "GDU001",
      createdAt: new Date().toISOString(),
    },
  ],
  chatGroupMembers: [
    {
      id: "gm1",
      groupId: "g_general",
      staffId: "GDU001",
      role: "admin",
      joinedAt: new Date().toISOString(),
    },
  ],
  systemAlerts: [
    {
      id: "a_1",
      title: "Security Policies Control Enabled",
      body: "Admin has updated security requirements. Please review password settings and 2FA rules under settings.",
      createdAt: new Date().toISOString(),
      type: "warning",
    },
    {
      id: "a_2",
      title: "System Maintenance Schedule",
      body: "The GDU Portal will undergo upgrades tonight starting 23:00 WAT. Maintenance page will render for non-admin users.",
      createdAt: new Date().toISOString(),
      type: "info",
    },
  ],
  organogramNodes: [],
  messageAttachments: [],
  voiceNotes: [],
};

// Map seed keys to database table names
function mapKeyToTable(key: string): string {
  if (key === "auditLogs") return "audit_logs";
  if (key === "chatMessages") return "chat_messages";
  if (key === "paymentHistory") return "payment_history";
  if (key === "chatGroups") return "chat_groups";
  if (key === "chatGroupMembers") return "chat_group_members";
  if (key === "systemAlerts") return "system_alerts";
  if (key === "organogramNodes") return "organogram_nodes";
  if (key === "messageAttachments") return "message_attachments";
  if (key === "voiceNotes") return "voice_notes";
  return key; // staff, departments, allowances, etc.
}

// Map camelCase to snake_case for DB columns
function camelToSnake(str: string): string {
  return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

// Map snake_case to camelCase for TS
function snakeToCamel(str: string): string {
  return str.replace(/([-_][a-z])/g, (group) =>
    group.toUpperCase().replace("-", "").replace("_", ""),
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
        setData(SEEDS.chatMessages as any);
        write(key, SEEDS.chatMessages);
      } else if (key === "staff" && Array.isArray(localData)) {
        const hasNewFields = localData.some((s: any) => s.transferStatus !== undefined);
        if (!hasNewFields) {
          setData(SEEDS.staff as any);
          write(key, SEEDS.staff);
        } else {
          setData(localData as any);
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

    async function loadData(isSilent = false) {
      try {
        if (!isSilent) setLoading(true);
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
                const { error: seedError } = await insforgeClient.database
                  .from(tableName)
                  .insert(mappedSeed);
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

    loadData(false);

    let intervalId: any;
    if (
      DATABASE_MODE === "supabase" &&
      ["chatMessages", "chatGroups", "chatGroupMembers"].includes(key)
    ) {
      intervalId = setInterval(() => loadData(true), 5000);
    }

    return () => {
      active = false;
      if (intervalId) clearInterval(intervalId);
    };
  }, [key]);

  const update = useCallback(
    async (next: Seeds[K]) => {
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
          // Do not perform full table upserts on append-only logs like chat messages to avoid primary key conflicts
          if (key === "chatMessages") return;

          let mappedNext = mapObjKeys(next, camelToSnake);

          if (tableName === "staff" && Array.isArray(mappedNext)) {
            const validColumns = [
              "id", "staff_id", "full_name", "email", "phone", "rank", "grade_level",
              "step", "department", "position", "role", "employment_date", "qualification",
              "gender", "dob", "state", "lga", "address", "next_of_kin", "account_name",
              "bank_name", "account_number", "status", "passport", "payment_status",
              "approval_status", "last_payment_date", "signature", "retirement_date",
              "mda", "psn", "nin", "bvn", "transfer_status"
            ];
            mappedNext = mappedNext.map((row: any) => {
              const cleanRow: any = {};
              validColumns.forEach((col) => {
                if (row[col] !== undefined) {
                  cleanRow[col] = row[col];
                }
              });
              return cleanRow;
            });

            // Filter down to only rows that have changed compared to the previous state to satisfy RLS
            const currentMapped = mapObjKeys(data, camelToSnake);
            mappedNext = mappedNext.filter((newRow: any) => {
              const oldRow = currentMapped.find((r: any) => r.id === newRow.id);
              if (!oldRow) return true;
              return validColumns.some((col) => {
                const newVal = newRow[col] === undefined || newRow[col] === null ? "" : String(newRow[col]);
                const oldVal = oldRow[col] === undefined || oldRow[col] === null ? "" : String(oldRow[col]);
                return newVal !== oldVal;
              });
            });

            if (mappedNext.length === 0) {
              return;
            }
          }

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
    },
    [key],
  );

  return [data, update, loading, error] as const;
}

export function useAppSettings<T>(key: string, defaultState: T) {
  const [data, setData] = useState<T>(() => {
    if (typeof window !== "undefined" && DATABASE_MODE === "mock") {
      return read(key, defaultState);
    }
    return defaultState;
  });
  const [loading, setLoading] = useState(DATABASE_MODE === "supabase");
  const [error, setError] = useState<string | null>(null);

  // Sync state between different useAppSettings instances
  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail && customEvent.detail.key === key) {
        setData(customEvent.detail.next);
      }
    };
    window.addEventListener("gdu:settings_updated", handleUpdate);
    return () => {
      window.removeEventListener("gdu:settings_updated", handleUpdate);
    };
  }, [key]);

  useEffect(() => {
    if (DATABASE_MODE === "mock") {
      setData(read(key, defaultState));
      setLoading(false);
      return;
    }

    let active = true;
    async function loadData(isSilent = false) {
      try {
        if (!isSilent) setLoading(true);
        const { data: dbData, error: dbError } = await insforgeClient.database
          .from("app_settings")
          .select("value")
          .eq("key", key)
          .single();

        if (dbError && dbError.code !== "PGRST116") throw dbError; // Ignore row not found

        if (active) {
          if (dbData && dbData.value !== undefined) {
            setData(dbData.value as T);
          } else {
            setData(defaultState);
            // Auto-seed
            await insforgeClient.database
              .from("app_settings")
              .insert({ key, value: defaultState as any, updated_at: new Date().toISOString() });
          }
        }
      } catch (err: any) {
        console.error(`InsForge load failed for app_settings ${key}, falling back:`, err);
        if (active) {
          setData(read(key, defaultState));
          setError(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadData(false);

    let intervalId: any;
    if (DATABASE_MODE === "supabase") {
      intervalId = setInterval(() => loadData(true), 5000);
    }

    return () => {
      active = false;
      if (intervalId) clearInterval(intervalId);
    };
  }, [key]);

  const update = useCallback(
    async (next: T) => {
      setData(next);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("gdu:settings_updated", { detail: { key, next } }));
      }
      if (DATABASE_MODE === "mock") {
        write(key, next);
        return;
      }
      try {
        const { error } = await insforgeClient.database.from("app_settings").upsert({
          key,
          value: next as any,
          updated_at: new Date().toISOString(),
        });
        if (error) throw error;
      } catch (err: any) {
        console.error(`InsForge write failed for app_settings ${key}:`, err);
        write(key, next);
        setError(null);
      }
    },
    [key],
  );

  return [data, update, loading, error] as const;
}

export const uid = () => Math.random().toString(36).slice(2, 10);
