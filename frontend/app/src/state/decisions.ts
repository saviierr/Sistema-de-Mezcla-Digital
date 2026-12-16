/**
 * Registro de decisiones (RF-11) y votos de la prueba a ciegas (RF-13).
 * Prototipo: se guardan en localStorage. Versión final: POST /decisions y POST /votes (DynamoDB).
 */
export interface Decision {
  at: number;
  fromId: string;
  fromTitle: string;
  recommendedId: string;
  recommendedTitle: string;
  chosenId: string;
  chosenTitle: string;
  accepted: boolean;
  variant: 'reglas' | 'reglas_ia';
  explanation: string;
}

export interface Vote {
  at: number;
  fromTitle: string;
  rulesTitle: string;
  iaTitle: string;
  preferred: 'reglas' | 'reglas_ia';
}

const read = <T,>(k: string): T[] => {
  try { return JSON.parse(localStorage.getItem(k) || '[]') as T[]; } catch { return []; }
};

export const decisions = {
  list: () => read<Decision>('neuramix.decisions'),
  add: (d: Decision) => localStorage.setItem('neuramix.decisions', JSON.stringify([d, ...read<Decision>('neuramix.decisions')].slice(0, 200))),
};

export const votes = {
  list: () => read<Vote>('neuramix.votes'),
  add: (v: Vote) => localStorage.setItem('neuramix.votes', JSON.stringify([v, ...read<Vote>('neuramix.votes')].slice(0, 500))),
};
