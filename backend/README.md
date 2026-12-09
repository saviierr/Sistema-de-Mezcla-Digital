# backend

API REST de NEURA MIX (Python sobre AWS Lambda, expuesta con API Gateway y autenticada con Cognito).

Responsabilidades previstas: biblioteca del usuario, URL firmadas de S3 para subir y descargar audio, recomendación explicada de la siguiente canción, registro de decisiones y votos de la prueba a ciegas.

Endpoints previstos: `POST /songs/upload-url`, `GET /songs`, `GET /songs/{id}`, `GET /recommendations?from={id}`, `POST /transitions`, `POST /decisions`, `POST /votes`.

Aún sin código: se implementa en la siguiente etapa.
