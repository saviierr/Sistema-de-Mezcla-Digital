/** Tipos compartidos del motor de audio y de la interfaz. */

export type AnalysisStatus = 'pendiente' | 'en_proceso' | 'completado' | 'error';

export interface KeyInfo {
  root: number;
  minor: boolean;
  /** Nombre de la tonalidad, por ejemplo "Am" o "C". */
  name: string;
  /** Notación Camelot, por ejemplo "8A". */
  cam: string;
}

export interface Segment {
  label: 'Intro' | 'Cuerpo' | 'Pico' | 'Outro';
  start: number;
  end: number;
}

export interface Analysis {
  bpm: number;
  /** Segundo del primer pulso. */
  first: number;
  key: KeyInfo;
  /** Energía estimada de 1 a 10. */
  energy: number;
  duration: number;
  nbars: number;
  /** Compás donde termina la intro. */
  introEnd: number;
  /** Compás donde empieza el outro. */
  outro: number;
  /** Energía RMS por compás. */
  bars: number[];
  /** Forma de onda en 3 bandas (graves, medios, agudos) intercaladas. */
  wave: Float32Array;
  /** Columnas de la forma de onda por segundo. */
  wps: number;
  segments: Segment[];
  /**
   * Huella espectral local (bandas de log-energía y su variación).
   * Es una aproximación calculada en el navegador para el prototipo;
   * en la versión final se reemplaza por el embedding de Amazon Nova Multimodal Embeddings.
   */
  fingerprint: number[];
}

export interface AudioData {
  /** Señal mono a la frecuencia `sr`. */
  mono: Float32Array;
  sr: number;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  genre: string;
  source: 'demo' | 'local';
  license: string;
  fileName?: string;
  status: AnalysisStatus;
  error?: string;
  analysis?: Analysis;
  addedAt: number;
}
