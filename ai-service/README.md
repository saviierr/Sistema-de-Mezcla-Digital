# ai-service

Procesamiento pesado de audio e IA, ejecutado como workers Lambda con imagen de contenedor que leen de colas SQS.

- **Worker de análisis:** pulsos y BPM (librosa), tonalidad en notación Camelot (Essentia), energía, segmentos y embedding de audio con un modelo preentrenado en PyTorch (p. ej. PANNs).
- **Worker de mezcla:** genera la transición entre dos canciones con tempo sincronizado (pyrubberband) y la guarda en S3.

Aún sin código: se implementa en la siguiente etapa.
