# LearnVerse Grade 3 Dataset

Source textbook: Cawit, R. DJ., Cabornay, C. M., Dañas, J. P., & Sarto, K. J. T. (Year). *Language Explorers: A Fun Journey Through English* (Grade 3 textbook in English). Department of Education. (Fill in the year from the copyright page.)

## Source labels (column `source`)
- **textbook**: the item itself (word, pair, sentence, or steps) is printed in the textbook. `page` tells you where.
- **adapted**: the prompt comes from a textbook activity or word list, but the answer key is not printed in the scanned pages, so the answer, distractors, or sentence were completed by us. Check these first.
- **expanded**: new items written in the same style and topic as the lesson in `unit`/`lesson`. No page. Not from the book.

## Other columns
- `tier`: Beginner, Intermediate, or Advanced. Your DDA logic can pick from the tier pool.
- `unit`, `lesson`, `page`: where the topic is in the textbook (for expanded rows, the matching lesson).
- `notes`: extra explanation for the validator.
- `validated`: leave blank. The teacher writes Y or N here.
- List columns (`distractors`, `wrong_choices`, `options`) use `|` as the separator.

## Files and games
| File | Game | Rows |
|---|---|---|
| sight_words.csv | Sight Word Catcher | 84 |
| word_relations.csv (relation = synonym) | Synonym Bridge | 96 total |
| word_relations.csv (relation = antonym) | Opposite Rockets | (same file) |
| word_patterns.csv, root_words.csv | Word Pattern Sort | 128, 43 |
| sentences.csv (non_sentence rows excluded) | Punctuation Patrol | 113 total |
| sentences.csv (all rows) | Sentence Type Sorter | (same file) |
| conjunctions.csv | Conjunction Connector | 34 |
| verbs.csv | Verb Action Pick | 59 |
| adjectives.csv | Adjective Dress-Up | 47 |
| story_order.csv | Story Order | 75 (15 stories x 5 steps) |
| reading_passages.csv | Read and Rescue | 32 (8 passages x 4 questions) |
| polite_talk.csv | Polite Talk | 31 |
| glossary.csv | Supporting data (hints, TTS explanations) | 35 |

## Notes
- Punctuation Patrol: use `accepted_marks`. Commands that end with "!" in the book accept "." or "!".
- Capitalization and end marks of some textbook sentences were normalized (see `notes`).
- Only Units 3 and 4 and the glossary were read directly from the scanned pages. Units 1 and 2 were used for topics only.
- Not yet checked by a teacher. Every row has a `validated` column for that.
