# LearnVerse learning engine

This file documents the rules implemented by `src/progression/config.ts`, `dda.ts`, `engine.ts`, and the SQLite repositories. These are prototype parameters and are not validated educational outcomes.

## Difficulty adjustment

Each level uses a 12-segment bar. A correct answer adds one segment; a wrong answer or timeout removes one segment, never below zero. Bar 0-3 uses Easy, 4-7 uses Medium, and 8-11 uses Hard. Every new entry starts at Easy.

The learner label is "Medium"; the database keeps the existing stage value `Normal`.

## Level mastery

A level passes at 9 segments (75%). Segments 10-12 are optional bonus progress for three stars. Each grade/tier/level/difficulty cell contains six items and draws without repeats until the six are used, then reshuffles.

## Points and hints

A correct answer earns 1 point. Every fifth consecutive learner-wide win (5th, 10th, 15th, and so on) earns 2 additional points. An incorrect answer ends the win streak. Streak calculation uses the durable attempt history and is separate from DDA counters.

Weak, medium, and strong hints cost 3, 5, and 7 points. Hints are purchased in the Hint Shop, not during a game. `points_ledger` stores rewards and purchases as positive and negative entries; wallet balance is derived from that ledger.

## Hearts and timers

Hearts are decorative UI only. They do not deduct progress, end an attempt, or change DDA. Timeouts are scored as incorrect answers in games with timers; only those games use a timer.

## Content and validation status

The bundled question banks contain 16,200 sample questions. They do not yet have exact approved competency citations or qualified teacher review. Grade labels and broad subject names are not sufficient evidence of curriculum alignment.

Content provenance, age suitability, mastery thresholds, DDA choices, hint prices, and the evaluation method require teacher/research review before being described as validated results.
