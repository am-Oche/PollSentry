# Design rules

Every correction to the look of PollSentry becomes a rule here. Check this list before changing a screen.

## Type
- Headings use Be Vietnam Pro at weight 800 with tight letter spacing. Body text is 400 to 600. Hausa, Yoruba and Igbo use Inter, because Be Vietnam Pro lacks some of their letters.
- No text smaller than 12px.
- Polling unit codes always use the `unit-code` style.

## Colour: one job each
| Colour | Job |
|---|---|
| Deep green | Main action, "done", All-Clear |
| Gold | Report, and the guide line to my own unit |
| Blue | Where I am, and "how we know this" |
| Purple | Observers |
| Red and orange | Confirmed danger only |
| Pale yellow | Waiting, or not confirmed yet |

- Colour is never the only sign. An icon or a word always goes with it.
- A confirmed danger pin is never green.

## Buttons and shapes
- One filled green button in a view. Gold is only for Report. Other actions have an outline.
- Touch targets are at least 44px.
- No glass, no blur, no pill-shaped tags. The phone menu is the one rounded bar.
- A card must hold one thing a person can act on. Use a line between rows, not a card around each row.

## Motion
- 400ms at most, ease-out, and only `transform` and `opacity`.
- Only a confirmed pin pulses. After the All-Clear nothing moves.
- Reduced motion turns movement off, and every screen still makes sense.
- The loading screen leaves when the first page is ready. Never hold it for show. It removes itself after 8 seconds if something fails.

## Words
- Short and calm. No long dashes inside a sentence.
- Do not say the same thing twice in one view. A polling unit's name appears once per block.
- "Times are Nigeria time (WAT)" is said once, not beside every time.
- Say "Sample" wherever the data is not real.
- Never say "live" for data that is asked for every 30 seconds. Say when it was updated.

## My polling unit and other units
- "My polling unit" means the saved one. Opening another unit says "Viewing another unit" and never changes the saved one.
- Distance, the gold line and Google Maps appear only for my own unit, and only when no danger is confirmed there.
- At a confirmed danger, say "keep your distance". Never send a voter to a different unit.
- The gold line is a guide line, not road directions. The screen says so.
- A person's location stays on the phone.

## Trust
- One person alone never opens the gate, not even in the landing page example. It opens only for a different accredited observer.
- Never show a reporter's or observer's name, email or phone on a public page.
- Show an error in plain words with one next step. Never show a made-up success.
