CREATE TABLE boards (
  id uuid PRIMARY KEY,
  delete_hash text NOT NULL,
  board jsonb NOT NULL,
  featured boolean NOT NULL DEFAULT false,
  views integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX boards_wall ON boards (created_at DESC) WHERE featured;

CREATE TABLE board_views (
  board_id uuid NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  viewer_hash text NOT NULL,
  day date NOT NULL DEFAULT CURRENT_DATE,
  PRIMARY KEY (board_id, viewer_hash, day)
);

CREATE TABLE daily_limits (
  bucket text NOT NULL,
  day date NOT NULL DEFAULT CURRENT_DATE,
  uses integer NOT NULL DEFAULT 1,
  PRIMARY KEY (bucket, day)
);

CREATE TABLE generation_cache (
  input_hash text PRIMARY KEY,
  board jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX generation_cache_age ON generation_cache (created_at);
