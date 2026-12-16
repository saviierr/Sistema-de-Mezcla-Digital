# frontend

Panel web de NEURA MIX que se ejecuta en el navegador.

- [`app/`](app/): aplicación React + TypeScript (Vite) con las pantallas principales, la navegación y el motor de audio en el navegador. Ver [app/README.md](app/README.md) para ejecutarla en local.
- [`live-console/`](live-console/): primera maquetación de la Live Console (archivo HTML autocontenido). Se conserva como referencia; su motor de análisis y mezcla se reutilizó en `app/`.

En la versión desplegada, `app/` se publica en S3 + CloudFront y consume la API del `backend/`.
