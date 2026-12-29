# exact-watch-time

Set your watch to the exact time.

A page that reads a watch's manual, works out how that watch is set, and counts down to when to pull the crown and when to push it in. It can also read how fast or slow a watch is from a photo.

## How a manual becomes instructions

1. **Identify it.** The page reads the PDF's text in the browser and makes a key from the words. Layout and file name don't matter, so the same words give the same key.
2. **Look for it.** It checks `manuals/library.json`, then this browser, then the shared store. If the manual is there, Claude isn't asked.
3. **Read it.** If it's new, Claude fills in a fixed list of facts for each movement: whether the second hand stops, which way to approach the time, when not to change the date, which battery it takes, and so on. The list is in `PROMPT` in `js/guide.js`.
4. **Check it.** Claude must quote the manual for the facts that matter most. The page looks for each quote in the PDF. If a quote isn't there, the page doesn't trust that fact and asks the person or shows a warning. This shows that the words exist. It doesn't prove that Claude understood them.
5. **Adapt.** The page's own code turns the facts into steps, a countdown and a drawing. Claude never writes the timing.
6. **Save it.** The facts and short quotes are saved for the next person. The PDF isn't.

| The manual says | The page does this |
|---|---|
| The second hand stops | Counts down to pulling the crown at 12, then to pushing it in on the minute |
| It doesn't stop | Counts down to the second hand passing 12, and says how many seconds will be left over |
| It doesn't stop, but the watch starts when swung | Also offers to start a stopped watch at the right moment |
| It isn't clear | Asks the person to look at their watch |
| A battery number | Shows it, but only if the number is in the PDF. Watches without a battery say how to start them |
| Several movements | Asks which one, unless the file name makes it clear |

## Where it runs

The page is static. Known manuals work on any web host. Reading a new manual and the shared store need the page to be open as a Claude artifact, because it uses the viewer's own Claude access. A public site would need a small server to hold an API key and the shared store.

Raise `VERSION` in `js/guide.js` when the list of facts changes. Older saved guides are then read again.

## Adding a checked manual

Copy a saved guide into `manuals/library.json`, compare every fact with the PDF, and set `source` to `library`. Library guides always win over saved ones. Don't commit PDFs: they belong to the watch makers.

## Files

- `index.html`, `css/styles.css`: the page
- `js/guide.js`: what we know about a manual, the checks, and the steps (no page access)
- `js/app.js`: files, photo reading, countdown and drawing
- `manuals/library.json`: guides compared with the manual by hand

## Test

    npm install
    npx playwright install chromium
    npm test

Preview with `python3 -m http.server`.
