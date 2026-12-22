# jInn

Landing page for Koigiri (鯉霧), a made-up Japanese hot spring inn. Scrolling flies you through one giant kanji per chapter.

Open `index.html` in a browser. There is no build step.

- `main.js`: the motion, built with GSAP and ScrollTrigger (copies in `vendor/`, GSAP's standard no-charge licence: https://gsap.com/standard-license)
- `booking.js`: the form and its price. Test it with `node booking.test.js`
- `fonts/murecho.woff2`: Murecho, cut down to the characters on this page. If you add Japanese text, download it again from Google Fonts with the new characters in the `text=` parameter, otherwise they show in a system font
- `fonts/noto-extra.woff2`: Noto Sans JP for 鯉, 檜 and 椀, which Murecho does not include
- `images/`: photographs from Unsplash, credited in the page footer
