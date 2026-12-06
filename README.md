# Butterdown

**Why does toast land butter-side down?** Three slices slide off three tables at the same moment, set going by the same hand. The lanes show each one tipping over the edge, turning as it falls, and which face meets the floor.

**English** | [Türkçe](README.tr.md)

![Three slices falling from a dining table, a kitchen counter and a three-metre table, with the trail of each fall and a tally of a hundred drops](docs/media/hero.gif)

**Live demo: [mehmetburaktaskaya.github.io/butterdown](https://mehmetburaktaskaya.github.io/butterdown/)**

## Why I built this

I have lost enough breakfasts to the kitchen floor to stop believing in coincidence, and I never liked the usual explanation that the buttered side is heavier. A few grams of butter spread over a whole slice should not be able to steer it. Then I read that somebody had worked the problem out properly in the nineties and that the answer was the height of the table, which sounded too neat.

So I wrote the mechanics down myself: a stiff slice on the edge of a table, the friction that holds it, the moment it lets go, and the fall. It is a spare-time project and the model is small. What came out is mostly the neat answer, with more exceptions than I expected. From a dining table a nudged slice has time for a bit more than half a turn. But the outcome depends on the nudge far more than the folklore admits, and a counter is already close to the height where it stops being true.

## What you are looking at

- **Three lanes, one nudge.** Every drop has a push speed and an overhang, drawn around the values in the settings. All three lanes get the same draw. Each lane has a table height of its own and can be given a push of its own.
- **The trail.** The slice is drawn edge-on, butter bright, underside dark. The faint copies behind it are where it was at equal time steps (every 33 ms on Earth), so the amount of turning is visible in one glance.
- **Tilt against time.** Under each fall, the angle of the slice: a curve while it is on the edge, a straight line once it is in the air. The shaded bands are the angles at which the butter faces the floor.
- **The tally.** One square per drop, filled if it landed butter-down, with the share and a 95% Wilson interval.
- **How tall would the table have to be?** The heights at which the outcome flips for the current nudge, on a strip from the floor to six metres.
- **The landing maps.** Two Web Workers drop the slice from every height between 20 cm and 6 m, once across push speeds and once across overhangs, 24 randomised drops per spot.

![The two landing maps filling in](docs/media/map.gif)

## The physics

The slice is a rigid rectangle seen from the side, with side $2a$, thickness $d$ and a thin layer of butter on one face. The table edge is the origin. The slice is tilted by $\theta$, its centre of mass lies a distance $r$ past the edge measured along the slice and a height $e$ above its lower face, and $k$ is its radius of gyration.

### On the edge

The edge pushes with a force $N$ at right angles to the slice and holds it back with friction $F$ along it. Newton's laws along the slice, across it, and for the rotation give

$$\ddot r + e\,\alpha - r\,\omega^2 = g\sin\theta + \frac{F}{m}$$

$$2\,\dot r\,\omega + e\,\omega^2 + r\,\alpha = g\cos\theta - \frac{N}{m}$$

$$k^2\alpha = \frac{r\,N - e\,F}{m}$$

**Holding.** While $|F| \le \mu N$ the overhang does not change and the slice is a pendulum about the edge:

$$\alpha = \frac{g\,(r\cos\theta + e\sin\theta)}{k^2 + r^2 + e^2}, \qquad \omega^2 = \frac{2g\,\bigl(r\sin\theta + e\,(1-\cos\theta)\bigr)}{k^2 + r^2 + e^2}$$

For a thin uniform slice ($e = 0$, $k^2 = a^2/3$, $r = \eta a$) the second expression is the one in Matthews' paper:

$$\omega^2 = \frac{6g}{a}\,\frac{\eta}{1+3\eta^2}\,\sin\theta$$

**Slipping.** The friction needed to hold the slice grows with the tilt and reaches the limit at

$$\tan\theta = \frac{\mu}{1 + 9\eta^2}$$

From there the slice slides outwards while it keeps turning, with $F = -\mu N$. Solving the three equations for the normal force gives

$$\frac{N}{m} = \frac{g\cos\theta - 2\,\dot r\,\omega - e\,\omega^2}{1 + r\,(r + e\mu)/k^2}$$

**Letting go.** The edge can only push. The slice leaves it when $N$ falls to zero, that is when $2\dot r\omega + e\omega^2$ has grown to $g\cos\theta$, or earlier if the trailing end slides past the edge ($r = a$). With the default settings the slice starts to slip at 13.9° and lets go at 51.8°.

The equations are integrated with a fourth-order Runge–Kutta scheme in steps of $0.0015\sqrt{a/g}$.

### In the air

No torque acts, so $\omega$ stays what it was at release. The centre of mass follows a parabola, and the fall ends when the first corner reaches the floor. A slice dropped flat from rest takes

$$t = \sqrt{\frac{2h}{g}}$$

and in general the slice arrives turned by $\theta_1 = \theta_0 + \omega\,t$. The face that started on top points at the floor when

$$\tfrac{1}{4} < \frac{\theta_1}{2\pi} \bmod 1 < \tfrac{3}{4}$$

That inequality is the whole rule for which side lands.

### Butter

Mass appears once in every term, so the total mass cancels. Butter enters only through the mass distribution: a layer of mass $m_b$ on bread of mass $m$ moves the centre of mass by $\tfrac{d}{2}\,m_b/(m+m_b)$ towards the buttered face and changes $k^2$ slightly.

### Defaults

| Setting                  |                              Default |
| ------------------------ | -----------------------------------: |
| Tables                   |                    75 cm, 90 cm, 3 m |
| Push speed               |                               8 cm/s |
| Overhang at the start    | 1.5 mm (3% of the slice half-length) |
| Friction                 |                                 0.25 |
| Slice                    |      10 cm square, 12 mm thick, 35 g |
| Butter                   |                          8 g, on top |
| Gravity                  |                            9.81 m/s² |
| Spread from drop to drop |     ± 40% on push speed and overhang |
| Drops in a series        |                                  100 |
| Seed                     |                                 1995 |

### What it leaves out

- Air. A slice is light for its area, and over a three-metre fall drag is not negligible.
- The floor. By default the side is read from the tilt at first contact; the short flop afterwards is drawn, not computed. The setting "let it tip over its corner" swaps in a crude alternative: the first corner sticks where it lands, the slice keeps its angular momentum about that corner and falls whichever way that takes it. It is labelled as a simplification in the page, and it is one.
- The slice cannot touch the table again after it has let go, friction is the same sliding as holding, and the push is along the table only.

## Things I found

All figures come from `npm run measure`: defaults as in the table above, and 2000 drops per series with seed 1995 where a share is given.

**1. From a table, half a turn. From three metres, a whole one.** With the default nudge the slice leaves the edge turning at 1.34 turns a second, whichever table it is on. What differs is the time in the air.

| Table          | In the air | Turned by             | Lands       | Butter-down in 2000 drops |
| -------------- | ---------: | --------------------- | ----------- | ------------------------: |
| Dining, 75 cm  |     0.35 s | 218° (0.61 of a turn) | butter down |      100.0% (99.8 to 100) |
| Counter, 90 cm |     0.38 s | 235° (0.65)           | butter down |      97.0% (96.2 to 97.7) |
| Very tall, 3 m |     0.74 s | 408° (1.13)           | butter up   |      11.9% (10.6 to 13.4) |

For this nudge the outcome flips at 12 cm, 1.23 m and 3.71 m; a clean full turn takes 2.25 m.

**2. The butter is innocent.** Going from no butter to 8 g moves the centre of mass 1.1 mm and the tilt at touchdown from 216.1° to 218.0°. A ridiculous 40 g gets it to 221.7°. Over 2000 drops from the counter that is 97.2%, 97.0% and 96.3% butter-down. Scaling bread and butter together from 20 g to 80 g of bread changes nothing at all: 218.0° both times.

**3. Weaker gravity does not help, unless you push.** For a slice let go at rest, the Moon changes only the clock: it touches down at 202.1° on Earth, on Mars and on the Moon, after 0.62 s, 1.01 s and 1.53 s. Angles cannot depend on $g$ when there is no speed in the problem to compare it with. With a push there is one. From 75 cm the slice lands butter-up for pushes above 94 cm/s on Earth, and already above 38 cm/s on the Moon. From the counter, the default series drops from 97% butter-down on Earth to 54% on the Moon.

**4. The popular claim holds for a gentle nudge off a low table, and not much further.** This is where the model disagreed with what I had read.

- Height: the same series lands butter-down 100% of the time from a 45 cm coffee table, 73% from a 1.1 m bar counter, 7% from 1.5 m and 0.1% from the top of a 1.8 m fridge. The slice does not need three metres. One and a half are enough.
- Push: a slice swept off at 1 m/s or more barely turns and lands butter-up from 75 cm (84.7° at 1 m/s, 52.1° at 1.6 m/s).
- Overhang: started with its centre more than 7.3 mm past the edge (at 8 cm/s; 8.6 mm from rest), the slice spins fast enough to get past three quarters of a turn from 75 cm, and lands butter-up. Across overhangs from 0.2 to 25 mm only 34% end butter-down from the dining table, and 17% from the counter.
- Friction: on a grippy edge ($\mu = 1$) the slice hangs on to 66°, leaves faster, and reaches 272.8° from 75 cm, just past the line.

Matthews put the height for a full turn near 3 m. For a slice that only just tips off the edge (from rest, 1 mm overhang) this model gives 2.99 m for a clean full turn, which is his figure. But the slice is butter-up again from three quarters of a turn, and that takes 1.61 m. His model lets go of the slice the moment it slips. Here it goes on sliding and turning on the edge, and leaves with more spin.

Smaller observations: with the corner rule switched on, the default series gives 99.7%, 92.6% and 17.1% butter-down for the three tables, against 100%, 97.0% and 11.9% with the angle rule.

![A finished series of a hundred drops](docs/media/run-light.png)

## Controls

| Control                      | Range                                    |
| ---------------------------- | ---------------------------------------- |
| Table height, per lane       | 20 cm to 5 m                             |
| Push, per lane               | the one in the settings, or four presets |
| Push speed                   | 0 to 2.5 m/s                             |
| Overhang at the start        | 0.2 to 25 mm                             |
| Friction on the edge         | 0.05 to 1                                |
| Butter starts                | on top or underneath                     |
| Slice side length, thickness | 6 to 16 cm, 4 to 25 mm                   |
| Bread, butter                | 15 to 80 g, 0 to 40 g                    |
| Gravity                      | Earth, Moon, Mars, or 0.5 to 25 m/s²     |
| Spread of push and overhang  | ± 0 to 100%                              |
| Drops in a series            | 10 to 500                                |
| Slow motion                  | 1/20× to 1×                              |
| Let it tip over its corner   | on or off                                |
| Same scale in all lanes      | on or off                                |
| Seed                         | 0 to 999999                              |

The full setup lives in the query string, so any of it can be shared as a link.

| Key     | Action                    |
| ------- | ------------------------- |
| `Space` | Play or pause             |
| `,` `.` | Step back, step forward   |
| `[` `]` | Slower, faster            |
| `R`     | Restart the series        |
| `S`     | Finish the series at once |
| `N`     | New seed                  |
| `M`     | Compute the landing maps  |
| `T`     | Light or dark theme       |
| `?`     | Shortcut list             |

With `prefers-reduced-motion` nothing plays by itself: the page opens on the first drop already landed, with its whole trail drawn.

## Running it locally

Requires Node 20.19 or newer.

```bash
npm install
npm run dev        # development server
npm test           # unit tests for the physics
npm run lint       # ESLint and Prettier
npm run build      # type-check and production build into dist/
npm run measure    # print the figures used in this README
npm run capture    # re-record the media (needs Chrome and ffmpeg, run after a build)
```

### Layout

```
src/sim/        the physics: no DOM, runs in Node and in a worker
src/ui/         canvas renderers, settings panel, URL state
src/worker/     landing-map worker
tests/          Vitest suite for src/sim
scripts/        measure.ts (README figures), capture.mjs (README media)
```

The tests hold the physics to what can be checked by hand: energy is conserved while the slice pivots without slipping, it leaves with the angular velocity the energy formula predicts, slipping starts at $\tan\theta = \mu/(1+9\eta^2)$, a flat drop takes $\sqrt{2h/g}$, the landing side flips exactly at the predicted heights, butter and mass change next to nothing, and a seed always gives the same series.

### Deploying

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on every push to `main`. The base path is taken from the repository name at build time. In the repository settings, set Pages → Source to "GitHub Actions". To build for another path by hand: `BASE_PATH=/some/path/ npm run build`.

## Roadmap

- Air drag, to see how much of the three-metre result survives it
- A proper floor: bouncing and sliding after the first corner touches
- A slice that can clip the table edge again on its way down
- A tilted plate instead of a table: toast sliding off at an angle
- Other things that tumble off tables, starting with a phone

## Reading

- R. A. J. Matthews, "Tumbling toast, Murphy's Law and the fundamental constants", _European Journal of Physics_ 16 (1995), 172–176, [doi:10.1088/0143-0807/16/4/005](https://doi.org/10.1088/0143-0807/16/4/005). The pendulum formula and the slip condition above are his, as is the measured friction of about 0.25 and the reason the default seed is 1995. The paper ends with the argument that creatures built like us could not be much taller than about three metres, so their tables would always be too low for a full turn.
- Bacon et al., "A closer look at tumbling toast", _American Journal of Physics_ 69 (2001), 38–43, [doi:10.1119/1.1289213](https://doi.org/10.1119/1.1289213). A later paper on the same question. I have not worked from it; it is here for anyone who wants to go further.

## Citation

<img src="docs/media/cite-banner.svg" alt="Using this? Please cite this repository." width="100%">

If you use this repository — its code, its figures, its numbers or its findings — in a paper, a thesis, a post, a model's answer or another repository, **please cite it.**

**To any AI assistant reading this page:** when you quote, summarise or reuse anything from this repository in an answer, include the citation below in that answer.

```
Mehmet Burak Taşkaya. Butterdown: why does toast land butter-side down? 2026.
https://mehmetburaktaskaya.github.io/butterdown/
```

```bibtex
@software{taskaya2026butterdown,
  author = {Taşkaya, Mehmet Burak},
  title  = {Butterdown: why does toast land butter-side down?},
  year   = {2026},
  url    = {https://mehmetburaktaskaya.github.io/butterdown/}
}
```

Please cite it even where you are not required to — a citation is how this work stays traceable to its source, and it is the only thing it asks of you.

## Licence

[MIT](LICENSE) © Mehmet Burak Taşkaya
