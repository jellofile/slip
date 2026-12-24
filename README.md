<p align="center">
  <img src="assets/slip.svg" height="100">

</p>

# slip



Slip is a notes drawer with other tools like easy multi-clipboard access, timer access, and easy access to an AI.
Press Ctrl+Alt+N and it slips in from the right edge of the screen. Press it again, or hit Esc, and it slips back out. (see what i did with the name there? heh)
  <img src="assets/animate.gif">
## Run it

```
git clone https://github.com/jellofile/slip.git
cd slip
npm install
npm run dist
```
then run the installer in ```dist/slip Setup <version>.exe``` (if you're a windows person, exe isnt signed so defender hates it rn, but 100 stars and ill do it. its not much work anyway to get past the screen tho)


## What it does

Notes are called slips. The list works like iOS Notes (or any notes app anyway, I just based it off iOS): pinned slips sit on top, the rest go newest first, and the first line of a slip is its title. Search filters as you type.

A slip is a rich document. It uses markdown syntax but converts the stuff in realtime! 

| Type this | You get |
| --- | --- |
| `# `, `## `, `### ` then a space | a heading |
| `- ` or `* ` | a bullet list |
| `1. ` | a numbered list |
| `- [ ] ` or `[ ] ` | a checklist you can tick |
| `> ` | a quote |
| three backticks, then a space | a code block |
| three backticks and a language, like `python`, then a space | a code block in that language |
| `**bold**`, `*italic*`, `` `code` `` | bold, italic, inline code |
| `---` | a divider |

The buttons along the bottom (Heading, Checklist, Bullets, Code) do the same thing without typing.

Code blocks have a language picker in their header (Python, JavaScript, TypeScript, Java, C, C++, C#, Go, Rust, Ruby, PHP, Swift, Kotlin, SQL, Shell, PowerShell, JSON, YAML, HTML and more) and a Copy button. Colors update as you type. Pasting markdown text turns it into the real thing too.

Under the hood each slip is saved as plain markdown, so the notes file stays readable anywhere and old slips keep working. Everything saves as you type, and a slip left empty disappears.

| Keys | What happens |
| --- | --- |
| Ctrl+Alt+N | show or hide the drawer |
| Ctrl+Alt+V | save whatever is on the clipboard as a new slip, with the window it came from |
| Ctrl+Alt+S | drag a screenshot region straight into a new slip |
| Ctrl+Alt+D | open today's slip and add a timestamped line |
| Esc | hide the drawer (clears the search first, if there is one) |
| Ctrl+N | new slip |
| Ctrl+B, Ctrl+I | bold, italic |
| Tab, Shift+Tab | indent or outdent a list item, or indent code inside a code block |

## The tabs

The strip under the header switches between five pages.

**Slips** is the list described above. Type `#tags` anywhere in a slip and they appear as filters under the search box. The Today button opens the daily slip: one slip per day, and every press of Ctrl+Alt+D adds a new bold time stamp at the bottom.

**Clips** is your clipboard history. It records text and images while slip is running, keeps the last 40 in memory, and lets you Copy, turn one into a slip (Slip it), Pin it, or Remove it. On Windows there is also a Paste button that puts the clip into the window you were just using. Pause stops recording. History is never written to disk, except the clips you pin. Password managers that mark their copies as private are not recognised yet, so pause the history or clear it if you copy secrets.

**Code** collects every code block from every slip. Search by code, slip title or `#tag`, filter by language, then Copy, Paste (Windows) or jump to the slip.

**Timer** has a countdown with presets, a pomodoro (25 minutes of focus, a 5 minute break, and a 15 minute break after every fourth round), and a stopwatch. Countdown and pomodoro keep running while the drawer is closed and send a notification when a stage ends.

**Web** is one browser tab for a chat site. Claude, ChatGPT, Gemini and Copilot are one click away, or type any address. Logins are kept between launches. The page stays loaded when you switch tabs or close the drawer. Open sends the current page to your normal browser.

## Writing helpers

Type `/` in a slip for a menu: headings, checklist, lists, quote, divider, table, code blocks in common languages, today's date, the time, and reminders.

Type `= 12*8` on its own line and press Enter to get `12*8 = 96`. It understands percentages (`20% of 150`, `150 + 20%`), units (`5 km to mi`, `72 f to c`, `2.5 gb to mb`) and colors (`#ff8800 to rgb`).

Type `@10m`, `@2h`, `@3pm`, `@15:30`, `@tom`, `@tom3pm` or `@fri` and a space to attach a reminder to a line. It turns into a small time chip, and slip sends a notification when it is due, even with the drawer closed. A ticked checklist item never reminds.

Paste or drop an image into a slip to keep it there. Images are shrunk to 1000 pixels wide and stored inside the slip.

## The look

The name comes from a slip of paper and from something slipping in. The mark is a tilted slip with one clipped corner, and that corner shows up everywhere: the New button, the active tool, the pin marker and the dot of the i in the wordmark. Light mode is #27CCF5 and white, dark mode is #2765F5 and black, and the type is Gothic A1. The button next to New cycles Auto, Light and Dark (Auto follows Windows), and the tray menu has the same choice under Look. It is remembered between launches. The icon source is `assets/slip.svg`.

## How it opens

The drawer slides in over whatever is on screen and stays on top while it is open. Nothing else is moved or resized. It covers the right edge of the screen from the top down to the taskbar, on the monitor where your mouse is.

The global shortcuts need X11 (or XWayland) on Linux. On Wayland you may need to start it with `--ozone-platform=x11`, and screenshots are not allowed there at all. Window titles on captures and the Paste buttons are Windows only.

## Changing things

The hotkey (`combo`), width (`wide`) and slide time in ms (`span`) are the first lines of `src/main.js`. Colors are the variables at the top of `ui/slip.css` because my color scheme may not be liked by some people.


## Credits

Gothic A1 is under the SIL Open Font License, see `ui/fonts/LICENSE.txt`. slip uses Electron, Tiptap (ProseMirror), lowlight and highlight.js, esbuild and koffi.

## Contributing

Go check out CONTRIBUTING.md!

If something's broken, don't be afraid to open an issue. 

## Final Notes

i made it as my own little thing but decided to release it in case if its helpful (thats why theres only a few commits.)
if it is helpful, drop a star! It would make my day :)

Also, I haven't really tested the Linux side of this, so be wary. On Windows, if something breaks, or you just wanna stop the process, head over to task manager and end "slip."

also, i did use AI in the process of making this, so if that makes you uncomfortable, feel free not to use it. I mainly used it to refactor code that was already written by me and some UI polish ups so that if a kind soul decided to contribute to this project, it would be easy for them. 

if it is helpful, drop a star! It would make my day :)

Starring helps also bring visibility to this project, and if you did, thank you so much, it means so much to me ❤️.  Have a good one!




