-- SPEC 09 — Juego SERPIENTE: añade el juego al catálogo.
insert into public.games (id, title, short, long, cat, cover, color)
values (
  'serpiente',
  'SERPIENTE',
  'Cumple pedidos de fruta sin morderte la cola.',
  'Guía una serpiente de neón por un tablero sin bordes y come las frutas que pide cada pedido. Completa el pedido para subir de nivel, atrapa la fruta dorada para acortar la cola y mantén Espacio para correr y doblar los puntos. Cuidado con los bloques y con tu propia estela.',
  'ARCADE',
  'cover-serpiente',
  'yellow'
);
