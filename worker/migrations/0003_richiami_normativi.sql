-- Rimette in coda i documenti che le versioni precedenti non sapevano leggere:
-- i richiami normativi (LinkNormativa), finiti senza testo o in errore perche'
-- il crawler seguiva il rinvio ad altri server, e i fogli e le presentazioni
-- OpenDocument. Senza questo resterebbero fuori dall'indice: un documento
-- "empty" non viene riscaricato finche' non cambia o non scade la riverifica.
UPDATE documents SET status = 'discovered', error = NULL
WHERE gone = 0 AND (
  (portal_type = 'LinkNormativa' AND status IN ('empty', 'error'))
  OR (status = 'empty' AND mime IN ('application/vnd.oasis.opendocument.spreadsheet',
                                    'application/vnd.oasis.opendocument.presentation')));
