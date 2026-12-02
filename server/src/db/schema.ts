export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  life_stage TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  core_values_json TEXT NOT NULL DEFAULT '[]',
  voice_preference TEXT NOT NULL DEFAULT 'default',
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS explorations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  raw_transcript TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  decision_question TEXT NOT NULL DEFAULT '',
  goals_json TEXT NOT NULL DEFAULT '[]',
  fears_json TEXT NOT NULL DEFAULT '[]',
  circumstances_json TEXT NOT NULL DEFAULT '[]',
  constraints_json TEXT NOT NULL DEFAULT '[]',
  known_facts_json TEXT NOT NULL DEFAULT '[]',
  assumptions_json TEXT NOT NULL DEFAULT '[]',
  follow_up_questions_json TEXT NOT NULL DEFAULT '[]',
  follow_up_answers_json TEXT NOT NULL DEFAULT '[]',
  generation_source TEXT NOT NULL DEFAULT 'pending',
  is_saved INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS scenarios (
  id TEXT PRIMARY KEY,
  exploration_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  parent_scenario_id TEXT,
  branch_id TEXT,
  slot_index INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  pivotal_choice TEXT NOT NULL,
  horizon_years INTEGER NOT NULL DEFAULT 5,
  tone TEXT NOT NULL DEFAULT 'reflective',
  persona_name TEXT NOT NULL,
  persona_voice_style TEXT NOT NULL DEFAULT 'calm, grounded, unhurried',
  persona_backstory TEXT NOT NULL DEFAULT '',
  opportunities_json TEXT NOT NULL DEFAULT '[]',
  difficulties_json TEXT NOT NULL DEFAULT '[]',
  sacrifices_json TEXT NOT NULL DEFAULT '[]',
  known_facts_json TEXT NOT NULL DEFAULT '[]',
  assumptions_json TEXT NOT NULL DEFAULT '[]',
  generation_source TEXT NOT NULL DEFAULT 'gemini',
  is_saved INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (exploration_id) REFERENCES explorations(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (parent_scenario_id) REFERENCES scenarios(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS scenario_events (
  id TEXT PRIMARY KEY,
  scenario_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  year_offset INTEGER NOT NULL,
  timeframe_label TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'milestone',
  emotional_weight TEXT NOT NULL DEFAULT 'bittersweet',
  is_milestone INTEGER NOT NULL DEFAULT 1,
  is_assumption INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (scenario_id) REFERENCES scenarios(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS branches (
  id TEXT PRIMARY KEY,
  exploration_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  source_scenario_id TEXT NOT NULL,
  target_scenario_id TEXT NOT NULL,
  fork_point_event_id TEXT,
  changed_decision TEXT NOT NULL,
  rationale TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (exploration_id) REFERENCES explorations(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (source_scenario_id) REFERENCES scenarios(id) ON DELETE CASCADE,
  FOREIGN KEY (target_scenario_id) REFERENCES scenarios(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  exploration_id TEXT NOT NULL,
  scenario_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (exploration_id) REFERENCES explorations(id) ON DELETE CASCADE,
  FOREIGN KEY (scenario_id) REFERENCES scenarios(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  input_mode TEXT NOT NULL DEFAULT 'text',
  audio_transcript TEXT,
  generation_source TEXT NOT NULL DEFAULT 'user',
  created_at TEXT NOT NULL,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS echoes (
  id TEXT PRIMARY KEY,
  exploration_id TEXT NOT NULL,
  scenario_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  context_prompt TEXT NOT NULL DEFAULT '',
  transcript TEXT NOT NULL,
  emotional_tone TEXT NOT NULL DEFAULT 'intimate',
  duration_seconds INTEGER NOT NULL DEFAULT 35,
  voice_pitch REAL NOT NULL DEFAULT 1.0,
  voice_rate REAL NOT NULL DEFAULT 0.94,
  play_count INTEGER NOT NULL DEFAULT 0,
  last_played_at TEXT,
  generation_source TEXT NOT NULL DEFAULT 'gemini',
  created_at TEXT NOT NULL,
  FOREIGN KEY (exploration_id) REFERENCES explorations(id) ON DELETE CASCADE,
  FOREIGN KEY (scenario_id) REFERENCES scenarios(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS reflections (
  id TEXT PRIMARY KEY,
  exploration_id TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL,
  shared_lessons_json TEXT NOT NULL DEFAULT '[]',
  compared_opportunities_json TEXT NOT NULL DEFAULT '[]',
  compared_sacrifices_json TEXT NOT NULL DEFAULT '[]',
  potential_regrets_json TEXT NOT NULL DEFAULT '[]',
  unresolved_questions_json TEXT NOT NULL DEFAULT '[]',
  user_notes TEXT NOT NULL DEFAULT '',
  emotional_resonance TEXT NOT NULL DEFAULT '',
  generation_source TEXT NOT NULL DEFAULT 'gemini',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (exploration_id) REFERENCES explorations(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_explorations_user ON explorations(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_scenarios_exp ON scenarios(exploration_id, slot_index);
CREATE INDEX IF NOT EXISTS idx_events_scenario ON scenario_events(scenario_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_branches_exp ON branches(exploration_id);
CREATE INDEX IF NOT EXISTS idx_conversations_scenario ON conversations(scenario_id);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_echoes_exp ON echoes(exploration_id, scenario_id);
`;
