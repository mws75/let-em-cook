-- Migration: Add admin ticket tracker
-- Date: 2026-12-11
-- Description: Creates ltc_tickets, the admin-only bug/feature ticket list
--              shown at /tickets. Tickets marked "Ready to Implement" are
--              picked up by the ticket-support-agent through
--              scripts/tickets-cli.mjs (list-ready / start / complete / block).
--
--              Stage is a waterfall of booleans: in_progress -> completed ->
--              reviewed. A ticket is "ready" only while
--              ready_to_implement = 1 AND in_progress = 0 AND completed = 0
--              AND reviewed = 0 AND archived = 0.
--
-- See: src/lib/database/tickets.ts, src/app/api/tickets/route.ts,
--      src/app/tickets/, scripts/tickets-cli.mjs,
--      docs/Tickets_Implementation_Guide.md
--
-- Access: the page and API are admin-only (ltc_users.role = 'admin').

USE `one-offs-v2`;

-- ============================================================================
-- STEP 1: Create table
-- ============================================================================

CREATE TABLE IF NOT EXISTS ltc_tickets (
  id                  INT           NOT NULL AUTO_INCREMENT,
  ticket_name         VARCHAR(255)  NOT NULL,
  ticket_body         TEXT          NOT NULL,
  ticket_type         ENUM('bug','feature') NOT NULL DEFAULT 'bug',
  ready_to_implement  TINYINT(1)    NOT NULL DEFAULT 0,
  in_progress         TINYINT(1)    NOT NULL DEFAULT 0,
  completed           TINYINT(1)    NOT NULL DEFAULT 0,
  reviewed            TINYINT(1)    NOT NULL DEFAULT 0,
  archived            TINYINT(1)    NOT NULL DEFAULT 0,
  created_on          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by          VARCHAR(255)  NOT NULL,
  ready_on            DATETIME      NULL,
  completed_on        DATETIME      NULL,
  archived_on         DATETIME      NULL,
  agent_notes         TEXT          NULL
    COMMENT 'Written by ticket-support-agent: summary of the fix or block reason',
  agent_commit        VARCHAR(255)  NULL
    COMMENT 'Comma-separated short commit sha(s) from ticket-support-agent',
  PRIMARY KEY (id),
  KEY ix_tickets_stage (ready_to_implement, in_progress, completed, archived)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- STEP 2: Verify
-- ============================================================================

DESCRIBE ltc_tickets;

-- ============================================================================
-- NOTES
-- ============================================================================
-- 1. PlanetScale-compatible: no FOREIGN KEY constraints. created_by holds the
--    creating admin's email (text, not a user_id) to match the agent contract.
-- 2. All timestamps are UTC (written with UTC_TIMESTAMP() by the app and as
--    explicit UTC values by the CLI).
-- 3. Grant access: UPDATE ltc_users SET role = 'admin' WHERE email = '<you>';
