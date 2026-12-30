# Wrapped: the year as a story video

`/running/wrapped/<year>` turns a member's year into a vertical video (1080×1920) for an Instagram story.
Everything is drawn in the browser. The file is made on the member's device and nothing is uploaded.

| I want to change… | File |
|---|---|
| Which scenes, their order and length, when the link shows | `years.js` |
| Colours, the runner, the city, how a scene looks | `sports/running.js` |
| The music: chords and tempo per look | `music` in `sports/running.js`; the instruments are in `music.js` |
| What a scene says, and the numbers in it | `sports/runningWords.js`, and `running.wrapped.video` in both locale files |
| What the member's Claude is asked, and what is accepted back | `story.js` |
| Text sizes, fonts, how scenes change | `engine.js` |
| The numbers themselves | `fitflex-backend/running-wrapped.js` (works for any year) |

**Next year (2027):** copy the 2026 entry in `years.js`, change the key and the two dates, and pick looks and scenes.
A new look is a list of colour sets in `sports/running.js`; scenes take turns using them. Don't change a look 2026
uses unless last year's videos should change too. Nothing on the server changes.

**Music** is composed in the browser from the chords, so it belongs to no one else. Don't add recorded songs: that needs a licence.
A new look needs its own line under `music`.

**A new scene:** add it to `scenes` in the sport's file (`when(data)` says if there's enough data, `draw(kit, data, words)`
draws it), its words in `runningWords.js`, a default line in both locale files, and its place in `years.js`.

**A new sport:** a file like `sports/running.js`, a words file, an entry under `sports` in `years.js`, and an endpoint with
its numbers. `engine.js`, `exportVideo.js` and `story.js` stay as they are.

**Rules**
- Every number comes from the member's data. Nothing invented, and lines with digits are refused.
- No maps, places or full names: the video gets posted, and a track can show where someone lives.
- Words stay inside `SAFE` (Instagram's buttons cover the rest). Check English and Hebrew.
- FitFlex can't sign in to someone's Claude plan (Anthropic's rules), so the member runs the prompt in their own Claude.
