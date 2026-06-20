-- SQL DDL Schema for Kogi State GDU Portal
-- Copy and run this in your Supabase SQL Editor.

-- Enable Row Level Security (RLS) by default, or you can disable it for testing.

-- 1. Staff Table
CREATE TABLE IF NOT EXISTS staff (
  id TEXT PRIMARY KEY,
  staff_id TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  rank TEXT,
  grade_level TEXT,
  step TEXT,
  department TEXT,
  position TEXT,
  role TEXT NOT NULL,
  employment_date TEXT,
  qualification TEXT,
  gender TEXT,
  dob TEXT,
  state TEXT,
  lga TEXT,
  address TEXT,
  next_of_kin TEXT,
  account_name TEXT,
  bank_name TEXT,
  account_number TEXT,
  last_login_at TEXT,
  last_seen_at TEXT,
  login_count INT DEFAULT 0,
  is_online BOOLEAN DEFAULT FALSE,
  is_verified BOOLEAN DEFAULT FALSE,
  status TEXT DEFAULT 'Active',
  password_hash TEXT
);

-- 12. Staff OTPs Table
CREATE TABLE IF NOT EXISTS staff_otps (
  id TEXT PRIMARY KEY,
  staff_id TEXT NOT NULL REFERENCES staff(staff_id) ON DELETE CASCADE,
  otp_hash TEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  used BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT now()
);


-- 2. Departments Table
CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  head TEXT,
  description TEXT,
  staff_count INT DEFAULT 0,
  status TEXT NOT NULL
);

-- 3. Attendance Table
CREATE TABLE IF NOT EXISTS attendance (
  id TEXT PRIMARY KEY,
  staff_id TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL,
  note TEXT
);

-- 4. Allowances Table
CREATE TABLE IF NOT EXISTS allowances (
  id TEXT PRIMARY KEY,
  staff_id TEXT NOT NULL,
  staff_name TEXT NOT NULL,
  month TEXT NOT NULL,
  attendance_pct NUMERIC NOT NULL,
  amount NUMERIC NOT NULL,
  status TEXT NOT NULL,
  decline_reason TEXT,
  created_at TEXT NOT NULL
);

-- 5. Announcements Table
CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  audience TEXT NOT NULL,
  pinned BOOLEAN DEFAULT false,
  published BOOLEAN DEFAULT true,
  created_at TEXT NOT NULL
);

-- 6. Notifications Table
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL,
  read BOOLEAN DEFAULT false,
  created_at TEXT NOT NULL
);

-- 7. Tickets Table
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  category TEXT NOT NULL,
  priority TEXT NOT NULL,
  status TEXT NOT NULL,
  description TEXT NOT NULL,
  raised_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- 8. Documents Table
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  owner TEXT NOT NULL,
  uploaded_at TEXT NOT NULL,
  status TEXT NOT NULL,
  access_control TEXT,
  allowed_users TEXT[],
  file_content TEXT,
  file_size NUMERIC,
  file_type TEXT
);

-- 9. Audit Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  "user" TEXT NOT NULL,
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  datetime TEXT NOT NULL,
  status TEXT NOT NULL,
  ip TEXT NOT NULL
);

-- 10. Chat Messages Table
CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  from_staff_id TEXT NOT NULL,
  to_staff_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  attachment_url TEXT,
  attachment_name TEXT,
  attachment_type TEXT
);

-- 11. Payment History Table
CREATE TABLE IF NOT EXISTS payment_history (
  id TEXT PRIMARY KEY,
  staff_id TEXT NOT NULL,
  staff_name TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  status TEXT NOT NULL,
  action_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

