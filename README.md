# PoolLab — Eng Amer Karim

Pool water chemistry, computed properly. The full Langelier saturation index, limits for
every reading, and doses scaled to the real volume of the pool — in the browser, no account.

- **Live:** https://amerkarim114-hab.github.io/PoolLab/
- **Author:** Eng Amer Karim — https://eng-amer-karim.vercel.app/

## What it does

| Area | Detail |
| --- | --- |
| Volume | Rectangular, round and oval pools in metres, reported in litres and US gallons |
| Saturation index | Original Langelier formulation: `LSI = pH − pHs`, with `A`, `B`, `C`, `D` terms shown |
| Limits | pH, free chlorine, total alkalinity, calcium hardness, cyanuric acid and salt against ideal ranges |
| Dosing | Sodium bicarbonate, soda ash, muriatic acid (pH and TA separately), calcium chloride, cyanuric acid, liquid chlorine, salt — grams or millilitres for this pool |
| Chlorine targets | FC floor, target and shock level derived from the FC/CYA ratio |
| Log | Readings saved locally, table plus a trend chart of pH and LSI |
| UI | Arabic/English (RTL/LTR), dark and light theme |

## The maths

```
A = (log10(TDS) − 1) / 10
B = −13.12 · log10(°C + 273) + 34.55
C = log10(Ca hardness) − 0.4
D = log10(carbonate alkalinity)
pHs = (9.3 + A + B) − (C + D)
LSI = pH − pHs
```

`-0.3 … +0.3` is balanced. Below that the water is corrosive, above it scale forms.
Doses scale linearly with volume and are printed next to the action that needs them.

## Run locally

```bash
python3 -m http.server 8080
```

## Structure

```
index.html            UI
docs.html             documentation (Arabic)
assets/pool.css       design system
assets/pool.js        UI, log, chart
assets/pool-math.js   LSI, volume and dosing maths (pure functions, no DOM)
assets/amer.png       project author
```

Built and maintained by Eng Amer Karim.
