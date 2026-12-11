# LearnVerse database ERD

**Source of truth:** `src/db/migrations.ts` (`SCHEMA_VERSION = 12`). LearnVerse stores one local learner and all gameplay data in SQLite. The diagram below lists the current normalized schema; no legacy compatibility tables remain after the v6 migration.

```mermaid
erDiagram
  schema_version {
    integer id PK "CHECK id = 1"
    integer version
    integer updated_at
  }
  learners {
    integer id PK "CHECK id = 1"
    text nickname
    integer grade "1..3"
    text avatar
    integer created_at
  }
  games {
    text id PK
    text title
    integer sort_order
  }
  levels {
    text id PK
    text game_id FK
    text tier "Beginner | Intermediate | Advanced"
    integer level "1..10"
  }
  content_sources {
    text id PK
    text title
    text author_or_person
    text publisher_or_org
    integer year
    text type
    text notes
    integer created_at
  }
  questions {
    text id PK
    text game FK
    integer grade "1..3"
    text tier "Beginner | Intermediate | Advanced"
    integer level
    text stage "Easy | Normal | Hard"
    text lesson
    text payload
    text competency_id
    text source
    text source_id FK
    integer teacher_reviewed "0 | 1"
  }
  attempts {
    integer id PK
    integer learner_id FK
    text game_id FK
    text tier "Beginner | Intermediate | Advanced"
    integer level
    text difficulty "Easy | Normal | Hard"
    text question_id
    integer is_correct "0 | 1"
    integer created_at
  }
  progress {
    integer learner_id PK, FK
    text game_id PK, FK
    text tier PK "Beginner | Intermediate | Advanced"
    integer level PK "1..10"
    integer unlocked
    integer completed
    real best_accuracy
    integer completed_at
  }
  dda_state {
    integer learner_id PK, FK
    text game_id PK, FK
    text current_tier "Beginner | Intermediate | Advanced"
    integer current_level
    text stage "Easy | Normal | Hard"
    integer bar_segments "0..12"
    integer consecutive_correct
    integer consecutive_wrong
    integer total_attempts
    integer total_correct
    integer best_score
    text highest_tier_ever "Beginner | Intermediate | Advanced"
    integer updated_at
  }
  points_ledger {
    integer id PK
    integer learner_id FK
    integer amount "positive reward, negative spend"
    text reason
    integer created_at
  }
  hint_inventory {
    integer learner_id PK, FK
    text hint_id PK
    integer count
  }
  shop_items {
    text id PK
    text hint_id
    text label
    text tier
    integer price
    integer sort_order
    integer active
  }
  purchases {
    integer id PK
    integer learner_id FK
    text product_id FK
    integer amount
    integer created_at
  }
  lexi_messages {
    text id PK
    text type "greeting | quote | tip | praise"
    integer grade_min
    integer grade_max
    text text
    integer active
    integer sort_order
    integer created_at
  }
  settings {
    integer id PK "CHECK id = 1"
    real music_volume
    real sfx_volume
    integer voice_enabled
    real voice_volume
    integer lexi_voice_enabled
    integer reduce_motion
    integer show_glove
    integer content_grade
    text content_version
    integer content_seeded_at
    text last_backup_path
  }
  active_game_session {
    integer id PK "CHECK id = 1"
    text game_id
    integer started_at
  }
  daily_activity {
    integer learner_id PK, FK
    text local_date PK
    integer games_started
  }
  daily_chest {
    integer learner_id PK, FK
    integer last_opened_at
    text last_opened_date
    integer streak
    integer free_hints
  }
  trophies {
    integer learner_id PK, FK
    text trophy_id PK
    integer unlocked_at
  }
  trophy_stats {
    integer learner_id PK, FK
    integer hard_perfects
    integer hint_free_levels
    integer best_streak
  }
  seen_questions {
    integer learner_id PK, FK
    text question_id PK
    integer seen_at
  }
  scoreboard_entries {
    integer id PK
    integer learner_id FK "UNIQUE"
    text nickname
    integer grade "1..3"
    integer total_points
    integer levels_completed
    integer games_played
    real best_accuracy
    integer last_played_at
    integer created_at
  }

  games ||--o{ levels : defines
  games ||--o{ attempts : played
  games ||--o{ dda_state : tracks
  games ||--o{ questions : supplies
  content_sources o|--o{ questions : cites
  learners ||--o{ attempts : answers
  learners ||--o{ progress : masters
  learners ||--o{ dda_state : adapts
  learners ||--o{ points_ledger : earns_or_spends
  learners ||--o{ hint_inventory : owns
  learners ||--o{ purchases : buys
  learners ||--o{ daily_activity : starts
  learners ||--o| daily_chest : opens
  learners ||--o{ trophies : earns
  learners ||--o| trophy_stats : curates
  learners ||--o{ seen_questions : has_seen
  learners ||--o{ scoreboard_entries : summarized_by
  levels ||--o{ progress : unlocks
  shop_items ||--o{ purchases : sold_as
```

## Constraints and relationships

- `levels` has a unique `(game_id, tier, level)` key referenced by `progress`.
- Tiers are constrained to Beginner, Intermediate, or Advanced. Difficulty stages are constrained to Easy, Normal, or Hard in questions, attempts, and `dda_state`.
- `questions.game` references `games.id`; `questions.source_id` optionally references `content_sources.id` and becomes null if a source is removed.
- The current learner is ID 1. Most learner-owned tables reference `learners.id`.
- `points_ledger` is the source of truth for wallet balance. Hint purchases are negative ledger rows and also create a `purchases` record.

## Indexes declared by migrations

`idx_scoreboard_grade_points`, `idx_scoreboard_learner` (unique), `idx_questions_lookup`, `idx_questions_game`, `idx_questions_source`, `idx_attempts_learner_created`, `idx_attempts_window`, `idx_attempts_difficulty`, `idx_questions_difficulty`, `idx_attempts_difficulty_learner_time`, `idx_points_ledger_learner_time`, `idx_purchases_learner_time`, `idx_content_sources_title`, `idx_shop_items_sort`, `idx_lexi_messages_type`, and `idx_seen_questions_learner`.

## Version history

Versions 1–8 contain prior schema and migration stages. Version 9 rebuilds the normalized level, progress, DDA, attempt, and question tables with tier/difficulty checks and adds the `questions.game` foreign key while copying all existing rows in the migration transaction. Version 10 migrates the local learner and scoreboard entry to Grade 3 and clears stale content-seed metadata without removing gameplay or points history. Version 11 adds DDA bar segments. Version 12 adds learner avatar selection and persistent daily chest and trophy state. Version 13 adds the glove-overlay setting. Version 14 adds `seen_questions` so a level stops repeating a question until its pool is used up. `PRAGMA foreign_keys` is enabled during normal database initialization and restored after migrations; migration validation runs `PRAGMA foreign_key_check`.
