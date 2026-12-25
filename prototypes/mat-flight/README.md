# Ellie & Lumi’s Flying Mat

[Fly with Ellie and Lumi](https://ka2le.github.io/shipwreck-rpg/prototypes/mat-flight/). Can a child who does not read yet choose a course and fly it alone?

Tap a picture to choose where to fly. Tap an animal to choose how fast. Press the big yellow button. In the air, tap anywhere on the half of the screen with the arrow, or press its matching arrow key.

- **Forest Trail** has eight stars. Turn right around a tree, climb over a branch by the falls and turn left before the hollow Elder.
- **Monster Grove** has nine stars. Skim the ground among the creatures, weaving left, right and left through the roots.
- **Snow Peaks** has ten stars. Climb through the first ice arch, bank left above the snow and dive twice on the way to the summit.
- **Coral Reef** has nine stars. Dive under a coral arch and the mast of a sunken ship, then turn right past the treasure chest.
- **Candy Land** has nine stars. Fly through a giant doughnut, climb over the ice cream and finish by the castle.

The **turtle** waits at each star until you tap. The **rabbit** flies faster, the **cheetah** fastest, and both give less time for each turn.

A missed star comes back until you catch it. After the flight the stars pop in one at a time, golden when you caught them on the first try and pale when it took another. Then fly the same course again, or tap the five little pictures to choose another.

**Pause** or Esc stops the flight. The big yellow button carries on, the round arrow starts over and the five pictures lead back to the start.

To install on a phone, open the game online and let it load. Use **Add to Home Screen** in the browser’s Share menu or **Install app** in the browser menu. The installed game opens fullscreen where supported. On phones that launch it in a standalone window, the yellow button requests fullscreen once if available.

## For grown-ups

The gear on the first screen and in pause opens the settings with words. On a touch screen, hold it for a second while the ring fills. Preferences stay in this browser, separate from the other studies.

- Switch off **Show arrows** to steer by yourself. Watch where the star sits in each opening and tap the left, right, top or bottom edge of the screen to bank, climb or dive. Arrow keys work too. A turn carries you about 24 metres before the mat drifts back. If you turn the wrong way, allow time to turn back. Reach the opening by the time the front of the mat gets there.
- **Crash on a missed turn** limits the number of recoveries per flight. Each heart saves you from one crash. Set **Extra lives** to 0 to end the flight on the first crash.
- **Gentle** waits for you at every turn. With crashes on or arrows off it gives four seconds plus four extra seconds. **Breezy** and **Speedy** shorten the time. A visible arrow turns turquoise during extra time.
- **Turbo** flies at 22 m/s with 0.6 seconds per arrow and no extra time. For the tightest turns, raise **Flying speed** to 28 m/s, lower **Turn time** to 0.25 seconds and leave **Extra time** at 0. Both timers adjust in 0.05-second steps. With the arrows off the mat slows near a ring when you need more time to bank.

## The worlds

**Forest Trail** uses the Full world valley and shipwreck. The mat looks ahead along the path to prepare vegetation around bends. The thawed winter trail, dense flower banks, nearby spring and Elder belong to this flight.

The animals are the valley’s own, without their fights. They graze, dig, swim and look up as the mat flies by. `animals/plan.js` lists who lives where. The Snowkeel is the star of Snow Peaks, where snowy ledges beside the route carry it. A course is ready to fly as soon as its first view is complete, and builds the rest behind it.

The pictures of courses, animals and stars are drawn from small 3D models. Remake them with `node scripts/mat-flight-art/render.mjs`.

The version with words and three courses is preserved in `9c91042`, the three forest routes in `c2505a0`, the earlier forest flight in `be30593` and the original eight-star route in `83e2423`.
