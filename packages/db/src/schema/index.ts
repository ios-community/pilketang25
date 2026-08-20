import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';

// 1. Enum Definition
export const userRoleEnum = mysqlEnum('role', ['ADMIN', 'COMMITTEE', 'PARTICIPANT']);

// 2. Users Table
export const users = mysqlTable(
  'users',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    googleId: varchar('google_id', { length: 255 }).notNull().unique(),
    name: varchar('name', { length: 255 }).notNull(),
    email: varchar('email', { length: 255 }).notNull(),
    nim: varchar('nim', { length: 20 }).notNull().unique(),
    role: userRoleEnum.default('PARTICIPANT').notNull(),
    profilePicture: varchar('profile_picture', { length: 500 }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index('idx_user_lookup').on(table.googleId, table.email, table.nim, table.role)]
);

// 3. Candidates Table
export const candidates = mysqlTable(
  'candidates',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    name: varchar('name', { length: 255 }).notNull(),
    nim: varchar('nim', { length: 20 }).notNull().unique(),
    vision: text('vision').notNull(),
    mission: text('mission').notNull(),
    photoUrl: varchar('photo_url', { length: 500 }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index('idx_candidate_lookup').on(table.name, table.nim)]
);

// 4. Voting Sessions Table
export const votingSessions = mysqlTable(
  'voting_sessions',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    startTime: timestamp('start_time').notNull(),
    endTime: timestamp('end_time').notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    isPublished: boolean('is_published').default(false).notNull(),
    publishedAt: timestamp('published_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_session_status').on(
      table.isActive,
      table.isPublished,
      table.startTime,
      table.endTime
    ),
  ]
);

// 5. QR Codes Table
export const qrCodes = mysqlTable(
  'qr_codes',
  {
    token: varchar('token', { length: 64 }).primaryKey(),
    votingToken: varchar('voting_token', { length: 64 }).notNull(),
    userId: varchar('user_id', { length: 64 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sessionId: varchar('session_id', { length: 64 })
      .notNull()
      .references(() => votingSessions.id, { onDelete: 'cascade' }),
    isUsed: boolean('is_used').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    expiresAt: timestamp('expires_at').notNull(),
  },
  (table) => [
    uniqueIndex('uid_user_session').on(table.userId, table.sessionId),
    index('idx_qr_token_status').on(table.token, table.isUsed, table.expiresAt),
  ]
);

// 6. Temporary Voting Sessions Table (Bilik Suara Decoupling)
export const temporaryVotingSessions = mysqlTable(
  'temporary_voting_sessions',
  {
    votingToken: varchar('voting_token', { length: 64 }).primaryKey(),
    qrToken: varchar('qr_token', { length: 64 })
      .notNull()
      .references(() => qrCodes.token, { onDelete: 'cascade' }),
    sessionId: varchar('session_id', { length: 64 })
      .notNull()
      .references(() => votingSessions.id, { onDelete: 'cascade' }),
    userId: varchar('user_id', { length: 64 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    isUsed: boolean('is_used').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    expiresAt: timestamp('expires_at').notNull(),
  },
  (table) => [index('idx_temp_token').on(table.votingToken, table.isUsed, table.expiresAt)]
);

// 7. Attendance Records Table
export const attendanceRecords = mysqlTable(
  'attendance_records',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    userId: varchar('user_id', { length: 64 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sessionId: varchar('session_id', { length: 64 })
      .notNull()
      .references(() => votingSessions.id, { onDelete: 'cascade' }),
    hasVoted: boolean('has_voted').default(false).notNull(),
  },
  (table) => [
    uniqueIndex('uid_attendance_user_session').on(table.userId, table.sessionId),
    index('idx_attendance_status').on(table.userId, table.sessionId, table.hasVoted),
  ]
);

// 8. Vote Records Table (ANONYMIZED)
export const voteRecords = mysqlTable(
  'vote_records',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    sessionId: varchar('session_id', { length: 64 })
      .notNull()
      .references(() => votingSessions.id, { onDelete: 'cascade' }),
    candidateId: varchar('candidate_id', { length: 64 })
      .notNull()
      .references(() => candidates.id, { onDelete: 'cascade' }),
    qrToken: varchar('qr_token', { length: 64 }).notNull(),
    votingToken: varchar('voting_token', { length: 64 }).notNull(),
    votedAt: timestamp('voted_at').defaultNow().notNull(),
  },
  (table) => [index('idx_votes_candidate_session').on(table.sessionId, table.candidateId)]
);

// 9. Token Blacklists Table
export const tokenBlacklists = mysqlTable('token_blacklists', {
  jti: varchar('jti', { length: 64 }).primaryKey(),
  userId: varchar('user_id', { length: 64 })
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 10. Audit Logs Table
export const auditLogs = mysqlTable('audit_logs', {
  id: varchar('id', { length: 64 }).primaryKey(),
  userId: varchar('user_id', { length: 64 })
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  action: varchar('action', { length: 100 }).notNull(),
  targetId: varchar('target_id', { length: 64 }).notNull(),
  oldValue: text('old_value'),
  newValue: text('new_value'),
  ipAddress: varchar('ip_address', { length: 45 }).notNull(),
  userAgent: varchar('user_agent', { length: 500 }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 11. Feedbacks Table
export const feedbacks = mysqlTable('feedbacks', {
  id: varchar('id', { length: 64 }).primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  message: text('message').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  qrCodes: many(qrCodes),
  attendanceRecords: many(attendanceRecords),
  auditLogs: many(auditLogs),
  tokenBlacklists: many(tokenBlacklists),
}));

export const candidatesRelations = relations(candidates, ({ many }) => ({
  voteRecords: many(voteRecords),
}));

export const votingSessionsRelations = relations(votingSessions, ({ many }) => ({
  qrCodes: many(qrCodes),
  temporaryVotingSessions: many(temporaryVotingSessions),
  attendanceRecords: many(attendanceRecords),
  voteRecords: many(voteRecords),
}));

export const qrCodesRelations = relations(qrCodes, ({ one, many }) => ({
  user: one(users, { fields: [qrCodes.userId], references: [users.id] }),
  session: one(votingSessions, { fields: [qrCodes.sessionId], references: [votingSessions.id] }),
  temporaryVotingSessions: many(temporaryVotingSessions),
  voteRecords: many(voteRecords),
}));

export const temporaryVotingSessionsRelations = relations(
  temporaryVotingSessions,
  ({ one, many }) => ({
    qrCode: one(qrCodes, {
      fields: [temporaryVotingSessions.qrToken],
      references: [qrCodes.token],
    }),
    session: one(votingSessions, {
      fields: [temporaryVotingSessions.sessionId],
      references: [votingSessions.id],
    }),
    voteRecords: many(voteRecords),
  })
);

export const attendanceRecordsRelations = relations(attendanceRecords, ({ one }) => ({
  user: one(users, { fields: [attendanceRecords.userId], references: [users.id] }),
  session: one(votingSessions, {
    fields: [attendanceRecords.sessionId],
    references: [votingSessions.id],
  }),
}));

export const voteRecordsRelations = relations(voteRecords, ({ one }) => ({
  session: one(votingSessions, {
    fields: [voteRecords.sessionId],
    references: [votingSessions.id],
  }),
  candidate: one(candidates, { fields: [voteRecords.candidateId], references: [candidates.id] }),
  qrCode: one(qrCodes, { fields: [voteRecords.qrToken], references: [qrCodes.token] }),
  tempSession: one(temporaryVotingSessions, {
    fields: [voteRecords.votingToken],
    references: [temporaryVotingSessions.votingToken],
  }),
}));

export const tokenBlacklistsRelations = relations(tokenBlacklists, ({ one }) => ({
  user: one(users, { fields: [tokenBlacklists.userId], references: [users.id] }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  user: one(users, { fields: [auditLogs.userId], references: [users.id] }),
}));
