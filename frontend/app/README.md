# NEURA MIX · aplicación web

Interfaz web de NEURA MIX construida con React, TypeScript y Vite. Implementa las pantallas principales y la navegación entre ellas, y ejecuta en el navegador el análisis musical, la recomendación explicada y la generación de transiciones para demostrar el flujo completo sin backend.

## Requisitos

- Node.js 20 o superior (probado con Node 22)
- Chrome, Edge o Firefox de escritorio actuales

## Ejecutar en local

```bash
cd frontend/app
npm install
npm run dev          # http://localhost:5173
```

Otros comandos:

| Comando | Qué hace |
| --- | --- |
| `npm run typecheck` | Comprueba los tipos de TypeScript |
| `npm test` | Pruebas unitarias del motor (Camelot, tempo, BPM de las pistas demo, recomendación y transición) |
| `npm run build` | Genera la versión de producción en `dist/` |
| `npm run preview` | Sirve la versión de producción en http://localhost:4173 |

## Pantallas y rutas

| Ruta | Pantalla | Requisitos |
| --- | --- | --- |
| `#/login` | Inicio de sesión | RF-01 |
| `#/dashboard` | Resumen de la biblioteca, distribución de tempo y actividad reciente | RF-03 |
| `#/biblioteca` | Biblioteca con búsqueda, filtros, orden y estado de análisis; modal de carga | RF-02, RF-03 |
| `#/cancion/:id` | Ficha y análisis: BPM, tonalidad Camelot, energía, estructura y forma de onda | RF-04, RF-05, RF-06 |
| `#/recomendaciones` | Ranking explicado, activación de la similitud y elección manual | RF-07, RF-08, RF-11, RF-12 |
| `#/consola` | Live Console: dos platos, formas de onda, automatización y previa de la transición | RF-09, RF-10 |
| `#/laboratorio` | Comparación reglas frente a reglas + similitud y prueba a ciegas | RF-12, RF-13 |

## Qué está implementado y qué usa datos de prueba

| Elemento | Estado en esta versión |
| --- | --- |
| Navegación, pantallas y estados de carga, vacío y error | Implementado |
| Carga de MP3 y WAV con validación de formato y tamaño | Implementado; el audio queda en memoria del navegador (no se sube a S3) |
| Análisis en segundo plano (Web Worker): BPM, tonalidad, energía, estructura y forma de onda | Implementado en el navegador; en la arquitectura final lo hace el worker Lambda con librosa y Essentia |
| Recomendación por reglas con explicación | Implementado |
| Similitud de audio | Aproximación local con una huella espectral; el embedding de Amazon Nova Multimodal Embeddings está planificado |
| Transición: ajuste de tempo sin cambiar el tono (WSOLA), alineación a compás e intercambio de graves | Implementado en el navegador; en la versión final la genera el worker de mezcla |
| Registro de decisiones y votos de la prueba a ciegas | Implementado con `localStorage`; en la versión final se guardan en DynamoDB |
| Inicio de sesión | Simulado; en la versión final se usa Amazon Cognito |
| Biblioteca inicial | 8 pistas demo sintetizadas en el navegador, sin derechos de autor |

## Estructura

```
src/
  engine/        Motor de audio: análisis, recomendación, mezcla, worker y reproductor
  state/         Estado de la biblioteca, sesión y registro de decisiones
  components/    Componentes reutilizables (Layout, Waveform, UploadModal, ui)
  pages/         Una pantalla por archivo
  styles/        Tokens del sistema de diseño y estilos
```

Los tokens de `src/styles/tokens.css` usan los mismos nombres que las variables del archivo de Figma (por ejemplo, `--accent-ia` equivale a `accent/ia`).

El motor de análisis y mezcla parte del prototipo Live Console del equipo (`frontend/live-console/`), separado de la interfaz y sin las funciones que quedaron fuera del alcance (karaoke, votos del público y ambiente del local).
