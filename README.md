# NEURA MIX

Sistema web en la nube para el análisis, la recomendación y la mezcla musical explicable.

NEURA MIX analiza una biblioteca musical (BPM, tonalidad en notación Camelot, energía y estructura), recomienda la siguiente canción compatible, genera la transición entre ambas y explica cada decisión. El usuario puede aceptar la recomendación o elegir otra canción. La recomendación combina reglas musicales con la similitud de audio obtenida de embeddings de Amazon Nova Multimodal Embeddings (Amazon Bedrock).

Proyecto integrador de 7.º ciclo que une tres asignaturas: Programación en la Nube; Interacción Humano-Computador; y Diseño de Pruebas, Control de Calidad y Mantenimiento de Software.

**Equipo:** Savier Torres Soto (líder), Anderson Calva, Lander González.

## Arquitectura

AWS sin servidores (us-east-1): CloudFront + S3 para el panel web, Cognito para la autenticación, API Gateway (HTTP API con autorizador JWT) y Lambda para la API, colas SQS con cola de errores, y dos workers Lambda con imagen de contenedor (análisis de audio; generación de la transición). El worker de análisis obtiene el embedding de audio con Amazon Bedrock (Nova Multimodal Embeddings). Los datos se guardan en DynamoDB y S3; la infraestructura se define con AWS SAM y se despliega desde GitLab CI/CD.

![Arquitectura cloud de NEURA MIX en AWS](docs/diagramas/NEURA_MIX_arquitectura_AWS.png)

El detalle de requisitos (RF-01 a RF-13, RNF-01 a RNF-14) y de la arquitectura está en [docs/](docs/).

## Estructura del repositorio

| Carpeta / archivo | Contenido |
| --- | --- |
| [`frontend/`](frontend/) | Panel web: aplicación React ([`frontend/app/`](frontend/app/)) y primera maquetación de la Live Console ([`frontend/live-console/`](frontend/live-console/)). |
| [`backend/`](backend/) | API REST en Python sobre Lambda: biblioteca, URL firmadas, recomendación y registro de decisiones. |
| [`ai-service/`](ai-service/) | Workers de análisis de audio, embeddings de IA y generación de transiciones. |
| [`infra/`](infra/) | Infraestructura como código (plantillas AWS SAM). |
| [`tests/`](tests/) | Pruebas automatizadas del proyecto. |
| [`docs/`](docs/) | Documento de requisitos y arquitectura (Markdown y PDF) y diagrama Draw.io. |
| [`.gitlab-ci.yml`](.gitlab-ci.yml) | Pipeline de integración continua: validación, pruebas y publicación del frontend. |

## Cómo ejecutar la aplicación en local

```bash
cd frontend/app
npm install
npm run dev
```

Abrir http://localhost:5173. El acceso es simulado: cualquier correo válido y una contraseña de 8 caracteres o más. La biblioteca arranca con 8 pistas demo sintetizadas y se pueden cargar archivos MP3 o WAV propios. El detalle de lo implementado y de lo que usa datos de prueba está en [frontend/app/README.md](frontend/app/README.md).

La primera maquetación (`frontend/live-console/index.html`) se sigue pudiendo abrir directamente en el navegador.

## Pipeline (GitLab CI)

1. **validate:** comprueba la estructura base, la aplicación web y el diagrama.
2. **test:** `pytest` sobre `tests/` y, en paralelo, verificación de tipos y pruebas unitarias de `frontend/app`.
3. **build:** genera la versión de producción de la aplicación.
4. **pages:** en la rama principal publica la aplicación con GitLab Pages (y la primera maquetación en `/live-console-v1/`).
