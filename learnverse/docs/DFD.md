# LearnVerse data flow

LearnVerse is an offline Expo application with one local learner profile. Grade-specific question banks are bundled with the app, seeded into SQLite, and read through the content repository. Schema version 9 is defined in `src/db/migrations.ts`.

```mermaid
flowchart LR
  Learner[Child learner]
  Screens[Expo screens and 12 mini-games]
  Content[Content repository]
  Engine[Game and progression engine]
  Seed[Bundled grade-specific JSON]
  SQLite[(Local learnverse.db)]
  Review[Teacher/research review outside the app]

  Learner -->|nickname and grade| Screens
  Screens -->|profile and settings| SQLite
  Seed -->|versioned transactional seed| SQLite
  Screens -->|grade, game, tier, level, difficulty| Content
  Content -->|grade-filtered questions| SQLite
  SQLite -->|question and source metadata| Content
  Content -->|game round| Screens
  Screens -->|answer and question ID| Engine
  Engine -->|attempt, DDA, mastery, points| SQLite
  SQLite -->|saved progress, points, hints, daily goal| Screens
  Review -.->|source citations and review status| Seed
```

## Data ownership

- Nickname, grade, settings, answer history, DDA state, mastery, points, hints, purchases, and daily game starts stay on the device.
- Every content lookup is grade-filtered. An empty pool does not silently use another grade's questions.
- `points_ledger` is the source of truth for rewards and purchases. `scoreboard_entries` is a cached local summary and is refreshed from attempts, progress, learner details, and the ledger before display.
- Source and competency placeholders indicate content awaiting review; the app does not make curriculum or teacher-review decisions.
- The v9 migration backs up before destructive migration steps, copies learner-owned data, and checks foreign-key integrity.
