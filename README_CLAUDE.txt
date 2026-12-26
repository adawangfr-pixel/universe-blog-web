UNIVERSE — SOLAR SYSTEM INTERACTIVE ARCHIVE

PROJECT FILES
- index.html: single-page structure and article/about dialogs
- styles.css: space/HUD visual design, orbits, sun, planets, responsive layout
- script.js: procedural nebula/stars, planet placement, click interactions, article rendering
- articles.js: original five-article content. Preserve this file and all article text exactly.

HOW TO RUN
Open index.html with VS Code Live Server. Keep all four files in the same folder.

IMPORTANT DESIGN INTENT
The current version is a static-composition/procedural starting point based on a solar-system reference screenshot. It is not yet a faithful recreation of the motion language in the user's reference video. The user will provide the original video separately to Claude. Use that video as the primary motion reference.

PROMPT FOR CLAUDE (attach the original MP4/MOV reference video as well as this project ZIP)

You are helping me refine my existing personal website project, UNIVERSE. I have attached:
1. The complete current website source ZIP.
2. A reference video showing the dynamic visual effect and motion atmosphere I want.
3. A screenshot reference for the solar-system composition (if included in this conversation).

Please inspect the reference video carefully before changing code. Do not merely imitate one still frame. I want the motion language, depth, pacing, atmosphere, and spatial behavior of the video translated into my website.

CORE CONCEPT
UNIVERSE is a single-page interactive personal archive. The central sun represents the observer / universe. Each of my five articles is represented by one clickable planet. Clicking a planet opens an elegant reading dialog containing the complete corresponding article. Closing the dialog returns to the same solar-system scene. The site must remain a single page; do not turn it into a conventional scrolling blog or article-card grid.

VISUAL TARGET
Use the solar-system screenshot as the composition reference: a luminous central sun, several thin elliptical orbital paths, planets at different distances, small cyan/blue HUD labels, a deep star field, and a rich nebula / Milky Way background with warm orange-gold light and cool blue-green space tones. Keep the overall result cinematic, immersive, sophisticated, and atmospheric rather than game-like or cluttered.

MOTION TARGET — PRIORITY
Study the attached video frame by frame and identify the important motion characteristics. Recreate the feeling in the browser using suitable web techniques (Canvas 2D, CSS transforms, SVG, WebGL/Three.js only if genuinely justified). Pay particular attention to:
- camera movement: slow drift, pan, orbit, dolly, zoom, or parallax, matching what is actually present in the reference;
- depth: foreground/background separation, different motion speeds, perspective, and atmospheric depth;
- star/nebula movement: subtle flowing or drifting texture rather than a flat static background;
- orbit and planet movement: smooth, continuous, believable movement with distinct orbital speeds and directions;
- sun: animated surface texture, corona, light pulses, and restrained glow;
- transitions: refined easing and timing when hovering, selecting a planet, opening/closing an article, and returning to the system.

Do not invent dramatic motion that is not supported by the reference video. Avoid excessive spinning, fast flashing, random shaking, noisy particle explosions, or constant aggressive zooming. Motion should feel calm, fluid, spatial, cinematic, and intentional. The scene should still be comfortable to look at for several minutes.

FUNCTIONAL REQUIREMENTS
- Preserve all five original articles in articles.js exactly. Do not rewrite, shorten, paraphrase, or replace any article body.
- Keep article data-driven: the five planets are generated from window.ESSAYS.
- Each planet must be clickable and open its corresponding complete article.
- The About dialog, close controls, Escape key behavior, and Next Planet action must continue working.
- Keep the page as a single viewport experience on desktop, with sensible mobile adaptation.
- Ensure planets remain visible and clickable at common desktop and mobile sizes; labels must not overlap excessively.
- Respect prefers-reduced-motion. When enabled, provide a visually attractive still state and avoid continuous animation.
- Avoid external paid assets. If you use external libraries, explain why and provide reliable setup instructions. Prefer self-contained code.
- Keep the code readable and organized. Do not introduce unnecessary frameworks or a build process.

WORKFLOW
1. First summarize what you observe in the reference video: camera behavior, background motion, object motion, lighting, and transitions. Distinguish observed facts from your interpretation.
2. Then inspect the current HTML/CSS/JS and identify what should be retained, replaced, or corrected.
3. Implement the changes directly in the project files.
4. Return the complete updated index.html, styles.css, and script.js, plus any genuinely necessary additional files. Keep articles.js unchanged unless a technical issue makes a change unavoidable; if so, explain it first.
5. Test for JavaScript errors, broken selectors, missing elements, responsive layout issues, and working article dialogs.
6. Provide a short change log and exact run instructions.

IMPORTANT: Do not give me only a design description or snippets. I need a working updated project. Do not remove any existing article content. Do not change the single-page planet-based interaction model.
