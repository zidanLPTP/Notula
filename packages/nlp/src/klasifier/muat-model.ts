import modelKlasifierJson from '../../model/classifier.json' with { type: 'json' };
import type { ModelKlasifier } from './tipe-klasifier.js';

export const MODEL_KLASIFIER_BAWAAN: ModelKlasifier = modelKlasifierJson as ModelKlasifier;
