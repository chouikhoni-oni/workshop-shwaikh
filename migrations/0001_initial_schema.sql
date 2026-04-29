-- ============================
-- قاعدة بيانات ورشة شويخ - نظام إدارة تصليح المحركات
-- ============================

-- جدول المستخدمين (الزبائن، الفنيين، المدراء)
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  user_type TEXT NOT NULL CHECK(user_type IN ('customer', 'technician', 'manager')),
  -- خاص بالفنيين
  experience_years INTEGER DEFAULT 0,
  specialty TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- جدول المحركات (سابقاً المضخات)
CREATE TABLE IF NOT EXISTS pumps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  technician_id INTEGER,
  pump_name TEXT NOT NULL,
  pump_type TEXT NOT NULL,
  power TEXT,
  fault_description TEXT,
  fault_images TEXT,
  estimated_price REAL DEFAULT 0,
  actual_price REAL DEFAULT 0,
  used_parts TEXT,
  status TEXT NOT NULL DEFAULT 'unrepaired' CHECK(status IN ('unrepaired', 'in_progress', 'ready', 'delivered')),
  payment_status TEXT CHECK(payment_status IN ('paid', 'debt', NULL)),
  entry_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  expected_delivery_date DATETIME,
  repair_date DATETIME,
  delivery_date DATETIME,
  FOREIGN KEY (customer_id) REFERENCES users(id),
  FOREIGN KEY (technician_id) REFERENCES users(id)
);

-- جدول قطع الغيار المرتبطة بالمحركات
CREATE TABLE IF NOT EXISTS spare_parts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pump_id INTEGER NOT NULL,
  part_name TEXT NOT NULL,
  quantity INTEGER DEFAULT 1,
  is_available INTEGER DEFAULT 1, -- 0 = غير متوفرة (ناقصة), 1 = متوفرة
  price REAL DEFAULT 0,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (pump_id) REFERENCES pumps(id) ON DELETE CASCADE
);

-- جدول قطع الغيار الناقصة (المفقودة في المخزن والمطلوب توفيرها)
CREATE TABLE IF NOT EXISTS missing_parts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  part_name TEXT NOT NULL,
  pump_id INTEGER,
  requested_by INTEGER NOT NULL,
  quantity_needed INTEGER DEFAULT 1,
  priority TEXT DEFAULT 'normal' CHECK(priority IN ('low', 'normal', 'high', 'urgent')),
  status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'ordered', 'received', 'cancelled')),
  notes TEXT,
  requested_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  received_at DATETIME,
  FOREIGN KEY (pump_id) REFERENCES pumps(id) ON DELETE SET NULL,
  FOREIGN KEY (requested_by) REFERENCES users(id)
);

-- جدول الرسائل (المحادثات بين الفني والزبون)
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender_id INTEGER NOT NULL,
  receiver_id INTEGER NOT NULL,
  pump_id INTEGER,
  message_text TEXT,
  image_url TEXT,
  is_read INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (sender_id) REFERENCES users(id),
  FOREIGN KEY (receiver_id) REFERENCES users(id),
  FOREIGN KEY (pump_id) REFERENCES pumps(id)
);

-- جدول الإشعارات
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  pump_id INTEGER,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  notification_type TEXT DEFAULT 'info',
  priority TEXT DEFAULT 'normal' CHECK(priority IN ('low', 'normal', 'high', 'urgent')),
  action_url TEXT,
  icon TEXT,
  is_read INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (pump_id) REFERENCES pumps(id)
);

-- جدول الديون
CREATE TABLE IF NOT EXISTS debts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  pump_id INTEGER NOT NULL,
  total_amount REAL NOT NULL,
  paid_amount REAL DEFAULT 0,
  remaining_amount REAL NOT NULL,
  notes TEXT,
  -- إعدادات التذكير
  reminder_frequency TEXT DEFAULT 'none' CHECK(reminder_frequency IN ('none', 'weekly', 'monthly')),
  reminder_day INTEGER DEFAULT 1,
  reminder_enabled INTEGER DEFAULT 0,
  last_reminder_date DATETIME,
  next_reminder_date DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES users(id),
  FOREIGN KEY (pump_id) REFERENCES pumps(id)
);

-- جدول دفعات الديون
CREATE TABLE IF NOT EXISTS debt_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  debt_id INTEGER NOT NULL,
  amount REAL NOT NULL,
  payment_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  received_by INTEGER,
  notes TEXT,
  FOREIGN KEY (debt_id) REFERENCES debts(id) ON DELETE CASCADE,
  FOREIGN KEY (received_by) REFERENCES users(id)
);

-- سجل تذكيرات الديون المرسلة
CREATE TABLE IF NOT EXISTS debt_reminders_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  debt_id INTEGER NOT NULL,
  customer_id INTEGER NOT NULL,
  amount_remaining REAL NOT NULL,
  reminder_type TEXT NOT NULL,
  sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (debt_id) REFERENCES debts(id) ON DELETE CASCADE,
  FOREIGN KEY (customer_id) REFERENCES users(id)
);

-- جدول الجلسات (للمصادقة)
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- الفهارس لتحسين الأداء
CREATE INDEX IF NOT EXISTS idx_pumps_customer ON pumps(customer_id);
CREATE INDEX IF NOT EXISTS idx_pumps_technician ON pumps(technician_id);
CREATE INDEX IF NOT EXISTS idx_pumps_status ON pumps(status);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver ON messages(receiver_id);
CREATE INDEX IF NOT EXISTS idx_messages_pump ON messages(pump_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_priority ON notifications(priority);
CREATE INDEX IF NOT EXISTS idx_spare_parts_pump ON spare_parts(pump_id);
CREATE INDEX IF NOT EXISTS idx_spare_parts_available ON spare_parts(is_available);
CREATE INDEX IF NOT EXISTS idx_missing_parts_status ON missing_parts(status);
CREATE INDEX IF NOT EXISTS idx_missing_parts_priority ON missing_parts(priority);
CREATE INDEX IF NOT EXISTS idx_debts_customer ON debts(customer_id);
CREATE INDEX IF NOT EXISTS idx_debts_remaining ON debts(remaining_amount);
CREATE INDEX IF NOT EXISTS idx_debts_reminder ON debts(reminder_enabled, next_reminder_date);
CREATE INDEX IF NOT EXISTS idx_reminders_log_debt ON debt_reminders_log(debt_id);
CREATE INDEX IF NOT EXISTS idx_reminders_log_customer ON debt_reminders_log(customer_id);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_type ON users(user_type);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
