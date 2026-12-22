# Zenit

Website: https://xraxyyy.github.io/zenit/

Live stand van de zon en maan, zonsopkomst en zonsondergang, en de langste en kortste dag van het jaar. Alles wordt in de browser berekend, zonder API-keys.

- Hemel met zon, maan en sterren op hun werkelijke plek, een 24-uursschuif en een richtkruis
- Zonnetijden, daglengte, zonnestand en maanfase voor elke plaats, in de lokale tijdzone
- Zonnewendes en equinoxen met aftelling, een jaarring en een interactieve jaargrafiek

## Starten

```sh
npm install
npm run dev
```

## Controleren

```sh
npm run build
npm test
```

De browsertests hebben een draaiende app nodig:

```sh
npx playwright install chromium
npm run dev -- --port 5199
npm run test:e2e
```

## Techniek

React, Vite, TypeScript, Tailwind CSS, Framer Motion, Lucide en [SunCalc](https://github.com/mourner/suncalc). De zonnewendes en equinoxen volgen Meeus, *Astronomical Algorithms*, hoofdstuk 27.
