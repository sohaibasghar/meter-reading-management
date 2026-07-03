import {
  pgTable,
  uuid,
  varchar,
  boolean,
  date,
  numeric,
  timestamp,
  pgEnum,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const meterTypeEnum = pgEnum("meter_type", ["green", "simple"]);

// Account holders. Credentials auth (email + password) with JWT sessions;
// no Auth.js adapter tables are needed for credentials-only + JWT.
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 255 }).notNull(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    name: varchar("name", { length: 255 }),
    emailVerified: timestamp("email_verified"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("users_email_unique").on(t.email)],
);

export const meters = pgTable(
  "meters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    name: varchar("name", { length: 255 }).notNull(),
    type: meterTypeEnum("type").notNull(),
    meterNumber: varchar("meter_number", { length: 100 }),
    installationDate: date("installation_date"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("meters_user_id_idx").on(t.userId)],
);

export const greenMeterReadings = pgTable(
  "green_meter_readings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    meterId: uuid("meter_id")
      .notNull()
      .references(() => meters.id),
    billingMonth: date("billing_month").notNull(),
    importPeak: numeric("import_peak", { precision: 12, scale: 2 }).notNull(),
    importOffPeak: numeric("import_off_peak", { precision: 12, scale: 2 }).notNull(),
    exportPeak: numeric("export_peak", { precision: 12, scale: 2 }).notNull(),
    exportOffPeak: numeric("export_off_peak", { precision: 12, scale: 2 }).notNull(),
    readingDate: date("reading_date").notNull(),
    notes: varchar("notes", { length: 500 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("green_meter_month_unique").on(t.meterId, t.billingMonth)],
);

export const simpleMeterReadings = pgTable(
  "simple_meter_readings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    meterId: uuid("meter_id")
      .notNull()
      .references(() => meters.id),
    billingMonth: date("billing_month").notNull(),
    currentReading: numeric("current_reading", { precision: 12, scale: 2 }).notNull(),
    readingDate: date("reading_date").notNull(),
    notes: varchar("notes", { length: 500 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("simple_meter_month_unique").on(t.meterId, t.billingMonth)],
);

export type Meter = typeof meters.$inferSelect;
export type GreenReadingRow = typeof greenMeterReadings.$inferSelect;
export type SimpleReadingRow = typeof simpleMeterReadings.$inferSelect;
export type User = typeof users.$inferSelect;
