# Decisions and open validation items

## Decisions applied from the supplied implementation brief

- Grade 2 and Grade 3 progress are kept separately. A grade change does not erase the other grade's learner progress, attempts, or points; implementation will use grade-aware storage where existing tables do not already separate it.
- The 12-segment bar replaces the old 15-answer/80%/Hard mastery rule. Pass at 9 segments, with 10-12 reserved as optional 3-star bonus progress.

- The old 15-answer/80%/Hard-streak decision is superseded by the 12-segment bar rules in the build brief.
- Each new entry to the current level starts at Easy with cleared live DDA streaks. Stored answer history and rewards remain.
- Hearts are visual decoration only. Wrong answers and timeouts follow the DDA rules; they do not consume lives or end an attempt.
- Keep the current 1 point per correct answer, 2-point bonus on each fifth consecutive win, and hint prices of 3/5/7.
- No new runtime dependencies and no seed-data edits.

## Pending product, teacher, or research input

- Provide approved curriculum sources and competency citations for the 16,200 sample questions, plus qualified review for correctness and age suitability. Until then, the app must not claim validated curriculum alignment.
- Pilot and approve the 15-answer/80%/Hard mastery rule, DDA thresholds, hint prices, timer use, and grade-by-grade scope before presenting them as educationally validated.
- The app stores one local learner per device, so a grade-wide percentile or multi-learner podium cannot be calculated from local data alone. Do not manufacture comparison players; show percentile only when real comparison data exists.
- Confirm whether the 3-game daily goal and any future placement assessment belong in the final research scope.
- Confirm the thesis evaluation method, participant permissions, instruments, and approval process.

## Implementation limitations to verify manually

- The supplied four viewport sizes and device reduce-motion settings require emulator/device review. Automated static checks cannot establish that every screen is readable on physical hardware.
