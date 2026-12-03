-- Optionaler Drummer pro Set in einer Setlist.
-- Noch nicht auf dem echten Projekt ausführen.
-- Tom sagt erst ja, dann diese Datei einmal im Ganzen im SQL-Fenster.
-- Zweimal laufen lassen ist ungefährlich. Es ändert keine Song-Zeile.
--
-- Leer oder fehlend = weiter songs.drummer, wie bisher.
-- Gesetzt = dieser Name gilt in dieser Setlist für jeden Song des Sets.
-- Lesen und Schreiben wie playlist_songs: ansehen ab viewer,
-- anlegen und ändern ab editor, Zeile löschen ab manager.
-- Ein Editor leert den Namen über UPDATE, nicht über DELETE.
-- Ab 30.10.2026 braucht eine neue public-Tabelle ausdrückliche Freigaben.

CREATE TABLE IF NOT EXISTS public.playlist_set_drummers (
  playlist_id bigint NOT NULL REFERENCES public.playlists(id) ON DELETE CASCADE,
  set_name text NOT NULL,
  drummer text NOT NULL DEFAULT '',
  PRIMARY KEY (playlist_id, set_name)
);

ALTER TABLE public.playlist_set_drummers DROP CONSTRAINT IF EXISTS playlist_set_drummers_set_name_check;
ALTER TABLE public.playlist_set_drummers
  ADD CONSTRAINT playlist_set_drummers_set_name_check
  CHECK (set_name IN ('Set 1', 'Set 2', 'Set 3', 'Zugaben'));

ALTER TABLE public.playlist_set_drummers DROP CONSTRAINT IF EXISTS playlist_set_drummers_drummer_check;
ALTER TABLE public.playlist_set_drummers
  ADD CONSTRAINT playlist_set_drummers_drummer_check
  CHECK (char_length(drummer) <= 80);

ALTER TABLE public.playlist_set_drummers ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON TABLE public.playlist_set_drummers TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.playlist_set_drummers TO authenticated, service_role;

DROP POLICY IF EXISTS sf_playlist_set_drummers_select ON public.playlist_set_drummers;
CREATE POLICY sf_playlist_set_drummers_select ON public.playlist_set_drummers
  FOR SELECT TO authenticated
  USING (public.band_rank(public.playlist_band(playlist_id)) >= 1);

DROP POLICY IF EXISTS sf_playlist_set_drummers_insert ON public.playlist_set_drummers;
CREATE POLICY sf_playlist_set_drummers_insert ON public.playlist_set_drummers
  FOR INSERT TO authenticated
  WITH CHECK (public.band_rank(public.playlist_band(playlist_id)) >= 2);

DROP POLICY IF EXISTS sf_playlist_set_drummers_update ON public.playlist_set_drummers;
CREATE POLICY sf_playlist_set_drummers_update ON public.playlist_set_drummers
  FOR UPDATE TO authenticated
  USING (public.band_rank(public.playlist_band(playlist_id)) >= 2)
  WITH CHECK (public.band_rank(public.playlist_band(playlist_id)) >= 2);

DROP POLICY IF EXISTS sf_playlist_set_drummers_delete ON public.playlist_set_drummers;
CREATE POLICY sf_playlist_set_drummers_delete ON public.playlist_set_drummers
  FOR DELETE TO authenticated
  USING (public.band_rank(public.playlist_band(playlist_id)) >= 3);

-- Gäste lesen das nur bei einer bewusst geteilten Setlist, analog zu den shared_*-Regeln.
DROP POLICY IF EXISTS sf_playlist_set_drummers_shared ON public.playlist_set_drummers;
CREATE POLICY sf_playlist_set_drummers_shared ON public.playlist_set_drummers
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.playlists p
      WHERE p.id = playlist_set_drummers.playlist_id
        AND p.is_shared IS TRUE
    )
  );
