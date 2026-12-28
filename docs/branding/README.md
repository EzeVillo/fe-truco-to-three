# Identidad visual de Truco a 3

**El logo es una caja de fósforos.** En el truco común los tantos se anotan con
fósforos, de a cinco. Acá se gana con 3 justos: tres fósforos cierran un triángulo, que en la
etiqueta es la "A" de "Truco a 3". El cuarto, quemado y cruzado, es el que te hace perder.

- **Dibujo**: el de los naipes españoles. Contorno grueso de tinta, tonos planos y cada fósforo
  distinto. Las letras de la caja están dibujadas a mano, no son una tipografía. Sin brillos,
  degradados, resplandores, formas geométricas perfectas ni emojis como ilustración. Las
  cartas son las del mazo del juego (`public/cards/`), nunca redibujadas.
- **Colores**: verde del paño, madera (`--t3-wood-*`) y blanco de la carta (`--t3-card-white`) para
  la acción principal. El rojo de la cabeza es sólo de los fósforos; los errores usan `--t3-danger`.
- **Tipografía**: Truculenta (`--t3-font-display`) para la marca y los títulos; Asap para el resto.
- **Puntaje**: los fósforos cuentan los puntos del set en curso. Los sets ganados de la
  partida van en texto, para que no se confundan los dos marcadores.

## Archivos

| Archivo                               | Uso                                                                                         |
| ------------------------------------- | ------------------------------------------------------------------------------------------- |
| `public/logo.svg`                     | La caja cerrada. Login y registro                                                           |
| `docs/branding/caja-abierta.svg`      | La misma caja con el cajoncito afuera. Sólo para la imagen al compartir                     |
| `public/icon.svg`                     | El triángulo solo. Header, favicon, portada, marcador y cartel del set                      |
| `public/icon.png`                     | Favicon de respaldo, 256 × 256                                                              |
| `public/icons/icon-{180,192,512}.png` | El triángulo con el quemado encima. Íconos instalables, con margen para el recorte circular |
| `public/og-image.png`                 | Imagen al compartir el enlace, 1200 × 630                                                   |

`TallyComponent` (`src/app/shared/components/tally/`) usa los fósforos de `icon.svg` por `id`
(`fosforo-1` a `fosforo-3` y `fosforo-quemado`): no renombrarlos.

El quemado va en los íconos instalables, que se ven grandes, y no en el favicon ni el header,
donde se empasta. `icon.svg` lo define sin dibujarlo; lo usan `TallyComponent` y el script.

Los PNG se regeneran en Windows, después de editar un SVG:

```powershell
pwsh ./scripts/generate-brand-assets.ps1
```
