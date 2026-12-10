-- SPEC 08 — Juego ROMPE CRISTALES: añade el juego al catálogo.
insert into public.games (id, title, short, long, cat, cover, color)
values (
  'rompe-cristales',
  'ROMPE CRISTALES',
  'Quiebra cristales, atrapa chispas y encadena.',
  'Rebota la bola contra un muro de cristales de neón. Los cristales dorados sueltan chispas al romperse: atrápalas con la pala antes de que toquen el suelo para cumplir la cuota de cada nivel. Encadena capturas para multiplicar, y no dejes caer la bola.',
  'ARCADE',
  'cover-rompe-cristales',
  'cyan'
);
