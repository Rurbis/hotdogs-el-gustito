-- Esquema inicial de El Gustito (D1 / SQLite).
-- Los precios son pesos enteros. Las horas son minutos desde la medianoche del día:
-- 1140 = 7 p.m., 1440 = 12 de la noche, 1500 = 1 a.m. del día siguiente.
-- Las reglas de aquí se repiten en los esquemas Zod de packages/shared/src/schema.ts.

-- Ajustes del negocio como pares clave → JSON (business, texts, carousel).
-- Cada clave tiene su esquema Zod; así se agregan ajustes sin migrar la tabla.
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL CHECK (json_valid(value))
);

CREATE TABLE locations (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  -- Cómo encontrarla: "afuera de Zapatería Berlín".
  reference TEXT,
  -- Lo que se busca en Google Maps para el mapa y el botón "Cómo llegar" (sin API key).
  maps_query TEXT NOT NULL,
  -- Pin exacto del mapa; opcional hasta que el dueño lo marque en el panel.
  lat REAL CHECK (lat IS NULL OR lat BETWEEN -90 AND 90),
  lng REAL CHECK (lng IS NULL OR lng BETWEEN -180 AND 180),
  -- Se muestra cuando no hay horario: "Pregunta el horario por WhatsApp".
  hours_note TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

-- Un turno por día. El día que no aparece es de descanso.
CREATE TABLE location_hours (
  location_id INTEGER NOT NULL REFERENCES locations (id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  opens INTEGER NOT NULL CHECK (opens BETWEEN 0 AND 1439),
  closes INTEGER NOT NULL CHECK (closes > opens AND closes <= opens + 1440),
  PRIMARY KEY (location_id, weekday)
);

-- Avisos del día ("Hoy no abrimos", "Hoy abrimos a las 8", "Hoy estamos en…").
-- Sin sucursal = para todas. Vencen solos después de ends_on.
CREATE TABLE notices (
  id INTEGER PRIMARY KEY,
  location_id INTEGER REFERENCES locations (id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  starts_on TEXT NOT NULL CHECK (date(starts_on) = starts_on),
  ends_on TEXT NOT NULL CHECK (date(ends_on) = ends_on),
  -- none: solo informa; closed: ese día no abre; hours: ese día abre con otro horario.
  effect TEXT NOT NULL DEFAULT 'none' CHECK (effect IN ('none', 'closed', 'hours')),
  opens INTEGER CHECK (opens IS NULL OR opens BETWEEN 0 AND 1439),
  closes INTEGER CHECK (closes IS NULL OR (closes > opens AND closes <= opens + 1440)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (ends_on >= starts_on),
  CHECK ((effect = 'hours') = (opens IS NOT NULL AND closes IS NOT NULL))
);

CREATE INDEX notices_ends_on ON notices (ends_on);

CREATE TABLE menu_categories (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  -- Lista corta que acompaña a la categoría, como las salsas del boneless.
  extras_title TEXT,
  extras TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(extras) AND json_type(extras) = 'array'),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE menu_items (
  id INTEGER PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES menu_categories (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  price INTEGER NOT NULL CHECK (price >= 0),
  -- Solo los dogos tienen precio "con papas".
  price_with_fries INTEGER CHECK (price_with_fries IS NULL OR price_with_fries >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1))
);

CREATE INDEX menu_items_category ON menu_items (category_id, sort_order);

CREATE TABLE event_packages (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  includes TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- Precio total de cada paquete según cuántos dogos se piden.
CREATE TABLE event_package_prices (
  package_id INTEGER NOT NULL REFERENCES event_packages (id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  price INTEGER NOT NULL CHECK (price >= 0),
  PRIMARY KEY (package_id, quantity)
);

-- Las listas de la sección de eventos: qué incluye cada dogo, la barra,
-- lo que tiene costo extra, para qué ocasiones y lo que ofrecen.
CREATE TABLE event_lists (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('included', 'bar', 'extra_cost', 'occasion', 'value')),
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- Fotos y videos guardados en R2. bytes alimenta el tope de espacio del plan gratis (T13).
CREATE TABLE media (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('photo', 'video')),
  r2_key TEXT NOT NULL UNIQUE,
  content_type TEXT NOT NULL,
  width INTEGER NOT NULL CHECK (width > 0),
  height INTEGER NOT NULL CHECK (height > 0),
  bytes INTEGER NOT NULL DEFAULT 0 CHECK (bytes >= 0),
  alt TEXT NOT NULL,
  caption TEXT,
  credit TEXT,
  -- Punto que no se debe recortar, como en CSS object-position: "50% 60%".
  focus TEXT,
  -- Miniatura del video.
  poster_key TEXT,
  in_carousel INTEGER NOT NULL DEFAULT 0 CHECK (in_carousel IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX media_carousel ON media (in_carousel, sort_order);

-- Reseñas que el dueño elige mostrar. El seed no trae ninguna: nunca se inventan.
CREATE TABLE reviews (
  id INTEGER PRIMARY KEY,
  author TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'google', 'facebook', 'instagram')),
  source_url TEXT,
  reviewed_on TEXT CHECK (reviewed_on IS NULL OR date(reviewed_on) = reviewed_on),
  is_visible INTEGER NOT NULL DEFAULT 1 CHECK (is_visible IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0
);
