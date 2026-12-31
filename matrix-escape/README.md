# Escape the Matrix

A first-person 3D escape game built with React and Three.js.

[Play it in your browser](https://ronpicard.github.io/escape-the-matrix-game-web-app/)

## The game

Morpheus opens the mission. Find three keys, take the pistol, clear the Exit Hall, free Trinity from the chamber, beat Agent Smith with your fists and walk out through the final exit. The objective and a marker always show where to go next.

- Six spaces: Hub, Office, Server Room, Archive, Exit Hall and Trinity's chamber
- Matrix Time slows everything except most of your own speed
- Agents walk around furniture and need a clear line to shoot you, so cover works
- The game saves after each key, weapon and rescue, and Continue picks up from there
- Three secret endings, with hints in the pause menu
- Cats, a white rabbit, a spoon, two pills and a phone booth

## Controls

| Action        | Keyboard and mouse            | Touch                            |
| ------------- | ----------------------------- | -------------------------------- |
| Move          | `W` `A` `S` `D` or arrow keys | Left thumb, anywhere on the left |
| Look          | Mouse, or `Q` `E` `R` `F`     | Right thumb                      |
| Fire or punch | Click, or `J`                 | Fire button (drag it to aim)     |
| Sprint        | `Shift`                       | Run button                       |
| Matrix Time   | `Space`                       | Time button                      |
| Skip a line   | `Enter`                       | Tap the line                     |
| Pause         | `Esc` or `P`                  | Pause button                     |

The pause menu has look speed, volume, brightness, agent speed, field of view, inverted look, reduced motion and graphics quality. Reduced motion follows your system setting until you change it.

## Development

Use Node 22.

```bash
npm ci
npm run dev
```

```bash
npm run lint
npm run format:check
npm test
npm run build
```

The tests cover collision, bullets, path finding, checkpoints, saved data and endings. One of them walks the level door by door and checks that every place a key can appear is reachable.

CI runs all four checks. A push to `main` then publishes `dist/` to GitHub Pages.

[AGENTS.md](../AGENTS.md) describes the source files.

## Credits

- [Three.js](https://threejs.org/) and [React](https://react.dev/), MIT
- [Chakra Petch](https://github.com/cadsondemak/Chakra-Petch) by Cadson Demak, SIL Open Font License 1.1, bundled from [Fontsource](https://fontsource.org/fonts/chakra-petch)
- Models, textures, sound and music are generated in code

A fan-made game, not affiliated with the makers of The Matrix films.

## License

MIT
