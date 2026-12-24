# Wildlife walk without combat

Can you tell what each creature was doing before you arrived, and when it feels safe enough to resume?

[Walk the trail](https://ka2le.github.io/shipwreck-rpg/prototypes/living-grove-01/). Start under the same hanging shoots as the [third Awakening Grove walk](https://ka2le.github.io/shipwreck-rpg/). Cross the old overlook and take the downhill fork towards the waterfall. Follow the pool around to the warm ledge. The trail bends past the guarding parent to a second view of the mountains, about 109 metres from the start. Take the wooded ridge back uphill.

Look down as you reach the first burrow. Watch the coin, step towards the mole and then back away. Try the same approach at the pelican bloom and the two reef snails. Beyond the pool, watch the octo-rat change its grip and give the Ventback room to settle over its eggs.

Move with WASD. Look with the mouse or arrow keys. Esc pauses and R returns to the start. On touch screens, drag on the left to walk and on the right to look. Tap pause for Start over. Display preferences and the position restored after changing detail belong to this walk alone.

## First walk · In review

The opening reuses the terrain, lighting, plants, wind and controls of the third walk at `e5b5e83`. The lower wood has a second contact field, its own trails, a spring and five [habitats](wildlife/README.md). The [octo-rat rig](motion-rat/README.md) runs on the game mesh. The other animals use their existing clips with local reactions. All source models stay in the individual studies. The small animals have been scaled for a standing observer.

The world loads first. Seven model files totalling 50.2 MB stream in as you approach, including both grazers and the clutch. Light and Balanced reduce texture sizes after download. A slow connection can delay an animal's appearance. Shadows on the ground are baked in sections. The moving animals have approximate contact shadows.

## Production walk on Intel UHD 630

Chromium on Windows with D3D11, Balanced at 1280 × 720, reached the first frame in 2.65 seconds. The route used normal walking speed with turns at each bend. Times include first encounters.

| Section | Mean fps | Median / 95th percentile | Mean triangles / draws |
| --- | ---: | ---: | ---: |
| First hanging shoots | 52.1 | 22.8 / 30.2 ms | 686,875 / 189 |
| Through the trees to the old lip | 44.4 | 18.9 / 26.7 ms | 1,010,458 / 257 |
| Descent past the spring | 49.1 | 18.7 / 28.1 ms | 940,023 / 190 |
| Ledge and overlook | 59.9 | 16.4 / 22.1 ms | 492,005 / 111 |
| Return ridge | 56.9 | 17.4 / 26.6 ms | 1,078,692 / 246 |

The first descent included brief stalls up to 690 ms. At the overlook the renderer reported 135 geometries and 76 textures, with an approximate 148 MB JavaScript heap. High at 1920 × 1080 reached the first frame in 3.62 seconds and averaged 16.9 fps walking to the old lip. Use Balanced on this GPU. Touch controls were checked with phone emulation. A physical phone and gaming GPU remain untested.
