-- SPEC 07 — Juego PILA NEÓN: añade el juego al catálogo.
insert into public.games (id, title, short, long, cat, cover, color)
values (
  'pila-neon',
  'PILA NEÓN',
  'Apila piezas, libera núcleos y encadena.',
  'Encaja piezas de tres y cinco bloques en un pozo de neón. Completa filas para liberar los núcleos de energía que traen dentro y cumplir la cuota de cada nivel. Encadena limpiezas para multiplicar, y no dejes que la pila desborde.',
  'PUZZLE',
  'cover-pila-neon',
  'magenta'
);
