# Ellie & Lumi’s Flying Mat

[Fly with Ellie and Lumi](https://ka2le.github.io/shipwreck-rpg/prototypes/mat-flight/). Can a child who does not read yet choose a course and fly it alone?

Tap a world, tap an animal and press the big yellow button. Try **Forest Trail** with **Hare**. As the first star approaches, tap near the right edge to bank around the tree.

- **Turtle** flies at 10 m/s and waits at each star. Tap the arrow, tap the half of the screen it points to or press the matching arrow key.
- **Hare** flies at 14 m/s without arrows. Follow the stars and steer with the nearest screen edge or an arrow key. You can try each turn as many times as you like.
- **Cheetah** flies at 19 m/s without arrows. You start with three hearts. Each miss costs one, and the third ends the flight.

Turtle keeps the original course. The longer flights go twice as far, with new turns and twice as many stars.

| World | Turtle | Long flight | What to look for |
| --- | ---: | ---: | --- |
| Forest Trail | 8 | 16 | Duck under the ship’s beams, pass the rocky islands and follow the river. |
| Monster Grove | 9 | 18 | Weave between roots and giant mushrooms on the way to the flower glades. |
| Snow Peaks | 10 | 20 | Climb through ice arches and dive into a crystal canyon beyond the first summit. |
| Coral Reef | 9 | 18 | Find the treasure chest, follow the whale and look for the pearl beds. |
| Candy Land | 9 | 18 | Fly through a doughnut and dive under the peppermint bridge. |

After the flight, each star pops into place, golden on the first try and pale after a retry. Fly again or tap the five little pictures to choose another course.

**Pause** or Esc stops the flight. The big yellow button carries on, the round arrow starts over and the five pictures lead back to the start.

## Offline play

Open the game online and choose a world. The game saves the shared files, prioritizes that world’s animals and downloads the rest in the background. You can fly while it saves. Before disconnecting, tap the gear and check for **All courses ready offline.** If the download was interrupted, reconnect and reload.

To install on a phone, use **Add to Home Screen** in the browser’s Share menu or **Install app** in the browser menu. The installed game opens fullscreen where supported. On phones that launch it in a standalone window, the yellow button requests fullscreen once if available.

## For grown-ups

Tap the gear once on the picture menu or in Pause. Changes stay in this browser across flights, course changes and reloads. Picking an animal again restores its flying rules and leaves sound as you set it. If you switch animals in Pause, the new controls apply when you resume. Start over to change the course length.

- **Show arrows** works with any animal. With it off, tap near the left, right, top or bottom edge to bank, climb or dive. A turn carries you about 24 metres before the mat drifts back. Leave time to reverse a wrong turn.
- **Lose a life on a miss** lets you set **Starting lives** from 1 to 10. Set 1 to end a flight on the first miss. Switch it off for unlimited retries.
- **Turn time** and **Extra time** set the time to follow an arrow. It turns turquoise during extra time. With arrows on and unlimited retries, the maximum extra time means **Wait for me**. Without arrows, longer times slow the mat near stars.
- **Turbo** uses the long course, arrows and unlimited retries at 22 m/s with 0.6 seconds per arrow. For a faster challenge, raise **Flying speed** to 28 m/s, lower **Turn time** to 0.25 seconds and leave **Extra time** at 0.

## The worlds

**Forest Trail** uses the Full world valley and shipwreck. The mat looks ahead along the path to prepare vegetation around bends. The thawed winter trail, dense flower banks, nearby spring and Elder belong to this flight.

The animals are the valley’s own, without their fights. They graze, dig, swim and look up as the mat flies by. `animals/plan.js` lists who lives where. The Snowkeel is the star of Snow Peaks, where snowy ledges beside the route carry it. A course is ready to fly as soon as its first view is complete, and builds the rest behind it.

The pictures of courses, animals and stars are drawn from small 3D models. Remake them with `node scripts/mat-flight-art/render.mjs`.

The [previous five short courses](https://github.com/ka2le/shipwreck-rpg/tree/5e6489e/prototypes/mat-flight) are preserved in `5e6489e`, the version with words and three courses in `9c91042`, the three forest routes in `c2505a0`, the earlier forest flight in `be30593` and the original eight-star route in `83e2423`.
