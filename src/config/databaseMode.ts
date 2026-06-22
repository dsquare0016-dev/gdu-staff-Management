// Database mode configuration. Default to mock — no backend connection.
// Future-supported modes: "mock" | "supabase" | "rest-api" | "mysql-api" | "firebase"
export type DatabaseMode = "mock" | "supabase" | "rest-api" | "mysql-api" | "firebase";

export const DATABASE_MODE = "supabase" as DatabaseMode;

export const isMock = () => DATABASE_MODE === "mock";
