# Identidad visual de Truco a 3

**La marca son tres fósforos que cierran un triángulo.** En el truco común los tantos se anotan
con fósforos, de a cinco. Acá se gana con 3 justos: el triángulo se cierra con el tercero y no
queda lugar para un cuarto. En el logo, ese cuarto aparece quemado y cruzado: es el que te hace
perder.

- **Dibujo**: el de los naipes españoles. Contorno de tinta, dos tonos planos por cara, veta y cada
  fósforo distinto. Sin brillos, degradados, resplandores, formas geométricas perfectas ni emojis
  como ilustración. Las cartas son las del mazo del juego (`public/cards/`), nunca redibujadas.
- **Colores**: verde del paño, madera (`--t3-wood-*`) y blanco de la carta (`--t3-card-white`) para
  la acción principal. El rojo de la cabeza es sólo de los fósforos; los errores usan `--t3-danger`.
- **Tipografía**: Truculenta (`--t3-font-display`) para la marca y los títulos; Asap para el resto.
- **Puntaje**: los fósforos cuentan los puntos del set en curso. Los sets ganados de la
  partida van en texto, para que no se confundan los dos marcadores.

## Archivos

| Archivo                               | Uso                                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------ |
| `public/logo.svg`                     | Original con tinta y veta. Login, registro, portada, cartel del set e imagen al compartir  |
| `public/icon.svg`                     | Original simplificado, para tamaños chicos. Header, favicon, íconos instalables y marcador |
| `public/icon.png`                     | Favicon de respaldo, 256 × 256                                                             |
| `public/icons/icon-{180,192,512}.png` | Íconos instalables, con margen para el recorte circular                                    |
| `public/og-image.png`                 | Imagen al compartir el enlace, 1200 × 630                                                  |

`TallyComponent` (`src/app/shared/components/tally/`) usa los fósforos de esos SVG por `id`
(`fosforo-1` a `fosforo-3` y `fosforo-quemado`): no renombrarlos.

El ícono va sin el quemado, porque en tamaño chico se empasta. `icon.svg` lo define sólo para el
marcador, con un borde del color de ese panel: sobre otro fondo, usar el de `logo.svg`.

Los PNG se regeneran en Windows, después de editar un SVG:

```powershell
pwsh ./scripts/generate-brand-assets.ps1
```
