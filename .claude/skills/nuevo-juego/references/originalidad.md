# Originalidad de los juegos

Arcade Vault solo publica juegos originales. Se pueden usar **mecánicas de género**
(inercia, gravedad, piezas que caen, una pala que rebota una bola, espacio toroidal),
porque no pertenecen a nadie. No se recrea un juego concreto.

## Qué se puede tomar de `references/started-games/`

- El género y la lista de mecánicas genéricas (para saber qué tipo de juego es).
- Ideas de estructura técnica general (bucle con `requestAnimationFrame`, canvas 800×600).

## Qué no se toma

- Nombre del juego o de sus elementos (nada de "Asteroids", "Tetris", "Arkanoid",
  "tetrominós", "Vaus"…).
- Código: no se copia ni se traduce `game.js`, `levels.js`, etc. Se escribe desde cero en
  TypeScript siguiendo `contrato-motor.md`.
- Arte, spritesheets, sonidos, favicon, colores o siluetas reconocibles.
- Disposición de niveles, constantes numéricas, tablas de puntos.

## Cómo hacerlo original (patrón de ROMPE ROCAS)

| Clásico (referencia)     | ROMPE ROCAS                                          |
| ------------------------ | ---------------------------------------------------- |
| Nave triangular vectorial | Dron minero redondo con faro cian                   |
| Puntos por asteroide      | Las rocas pequeñas sueltan gemas que caducan        |
| Oleadas sin fin           | Niveles por cuota de gemas y disposiciones propias  |
| —                         | Multiplicador por encadenar, rocas rojas inestables |

Para cada juego nuevo, define en la spec al menos:

1. Un **objetivo propio** (qué se persigue además de sobrevivir).
2. Un **elemento nuevo** con regla propia (un recurso, un enemigo, un bloque especial).
3. Una **regla de nivel propia** (cuota, tiempo, patrón).
4. Un **aspecto propio** acorde con la estética CRT/neón del Vault.

Registra en "Decisiones" de la spec: `**No:** portar o imitar <clásico>.`
