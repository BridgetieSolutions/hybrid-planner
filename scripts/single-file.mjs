// Folds dist-single/ into one self-contained HTML fragment for hosts that take a single page.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const dir = "dist-single/assets/";
const f = (ext) => readdirSync(dir).filter((n) => n.endsWith(ext)).map((n) => readFileSync(dir + n, "utf8")).join("\n");
const js = f(".js").replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
writeFileSync("dist-single/planner.html", `<title>Hybrid training planner</title>
<meta name="claude:search" content="A personal training and fueling planner for running and lifting. Shows today's sessions, meal windows with tap-to-pick macro slots that adapt to today's and tomorrow's workouts, a movable weekly schedule, a supplement stack, a food bank and a grocery list. Dark, dense mobile app layout.">
<meta name="claude:viewport-fit-sides" content="cover">
<style>${f(".css")}</style>
<div id="root"></div>
<script type="module">${js}</script>
`);
