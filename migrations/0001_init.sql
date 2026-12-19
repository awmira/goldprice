CREATE TABLE IF NOT EXISTS game_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  completed_at TEXT NOT NULL,
  reference_price REAL NOT NULL,
  floor_min REAL NOT NULL,
  floor_max REAL NOT NULL,
  ceiling_min REAL NOT NULL,
  ceiling_max REAL NOT NULL,
  question_count INTEGER NOT NULL,
  order_result INTEGER NOT NULL CHECK (order_result IN (0, 1)),
  answer_history_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_game_results_completed_at
ON game_results(completed_at);
