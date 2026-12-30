UNIVERSE - SOLAR SYSTEM, LIVING VERSION

RUN
  Double-click index.html, or open the folder in VS Code and start Live Server.
  No build step and no install. It also works offline (only the web fonts need a connection).

FILES
  index.html            page structure, reading window, About window
  styles.css            interface, reading windows, responsive rules
  articles.js           your six articles, each in Chinese and English, with dates, labels and opening thoughts
  fragments.js          the eight names, concepts and statements, and the copyright month and year
  creator.js            the identity card behind the sun: name, introduction, photo, email, GitHub
  assets/               your photograph goes here, as IMG_0195.jpeg
  script.js             planet buttons, labels, clicks, dialogs, drag / hold / zoom
  universe.js           the 3D scene: camera, orbits, light, opening sequence
  shaders.js            GLSL: nebula, sun, corona, planets, linked circles, bloom
  vendor/three.min.js   Three.js 0.188.0, stored locally (MIT licence alongside)
  README_CLAUDE.txt     your earlier brief, unchanged

CONTROLS
  Click a planet        fly to it and open its article
  Hover a planet        time slows, so it is easy to catch
  Drag / scroll         look around / move closer or further
  Hover the sun         the creator's card appears beside it (on a phone: tap to open, tap again or outside to close)
  Press and hold space  the linked circles bloom; release and they settle
  Hover an outer name   its concept and statement appear together (on a phone: tap to open, tap again to close)
  #about                add this to the page address to open the About window
  CHINESE / ENGLISH     bottom left of an article: switch language, keeping your place
  THE WORK              beside the languages: the original work behind the article (edit "work" in articles.js)
  Esc                   skip the opening, or close a window
  Tab / Enter           every planet works from the keyboard

ADJUST (top of universe.js, CONFIG)
  introLength   length used for the opening hand-over, in seconds
  drift         0 = still camera, 1 = default, 2 = more travel
  circles       brightness of the linked circles (0 hides them)
  bloom         strength of the glow
  planets[]     orbit size, tilt, period (seconds per orbit), radius, colours, spin
  Each article needs its own entry in planets[], in the same order. The sixth is the small moon of
  L'Inconnue (moonOf). List new planets before the moons and keep the article order the same.

BEHAVIOUR
  Resolution lowers itself automatically if the computer cannot keep up.
  With "reduce motion" enabled in the system settings, there is no opening and the scene is a still.
  Without WebGL, a simple static background is shown and all articles still open.
