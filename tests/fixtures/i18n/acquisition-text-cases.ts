import type { LangCode } from '../../../src/i18n/catalog'

/** Curated lexical examples, not semantic/literary or exhaustive NLP evidence. */
export const acquisitionCases: Record<Exclude<LangCode, 'zh-CN'>, { item: string; positive: string[]; negative: string[] }> = {
  en: { item: 'Bronze Key', positive: [
    'Alice acquired the Bronze Key.', 'Alice obtained the Bronze Key again.', 'Alice got the Bronze Key.',
    'Alice took the Bronze Key.', 'Alice found the Bronze Key.', 'Alice received the Bronze Key.',
    'Alice retrieved the Bronze Key.', 'Alice picked up the Bronze Key.', 'Alice picked the Bronze Key up.',
    'Alice has just regained the Bronze Key.', 'The Bronze Key was received by Alice.', 'Alice did obtain the Bronze Key.',
  ], negative: [
    'Alice did not obtain the Bronze Key.', "Alice didn't find the Bronze Key.", 'Alice never received the Bronze Key.',
    'Alice will acquire the Bronze Key.', 'Alice might get the Bronze Key.', 'If Alice arrives, she finds the Bronze Key.',
    'Did Alice find the Bronze Key?', 'Alice took the Bronze Key out of her pocket.', 'Alice looked at the Bronze Key.',
    'Alice forgot the Bronze Key.', 'Alice received a letter. The Bronze Key stayed in her pocket.',
  ] },
  fr: { item: 'Clé de bronze', positive: [
    'Alice acquit la Clé de bronze.', 'Alice obtint la Clé de bronze.', 'Alice reçut la Clé de bronze.',
    'Alice trouva la Clé de bronze.', 'Alice prit la Clé de bronze.', 'Alice ramassa la Clé de bronze.',
    'Alice récupéra la Clé de bronze.', 'Alice a de nouveau reçu la Clé de bronze.',
    'Alice a trouvé la Clé de bronze.', 'La Clé de bronze a été reçue par Alice.', 'Alice reprit la Clé de bronze.',
  ], negative: [
    'Alice n’a pas obtenu la Clé de bronze.', 'Alice n’a jamais reçu la Clé de bronze.',
    'Alice pourrait obtenir la Clé de bronze.', 'Alice va recevoir la Clé de bronze.', 'Si Alice arrive, elle trouve la Clé de bronze.',
    'Alice a-t-elle trouvé la Clé de bronze ?', 'Alice regarde la Clé de bronze.',
    'Alice reçut une lettre. La Clé de bronze resta dans sa poche.',
  ] },
  de: { item: 'Bronzeschlüssel', positive: [
    'Alice bekam den Bronzeschlüssel.', 'Alice erhielt den Bronzeschlüssel.', 'Alice erwarb den Bronzeschlüssel.',
    'Alice hat den Bronzeschlüssel erhalten.', 'Alice bekommt den Bronzeschlüssel.',
    'Dann erhielt Alice den Bronzeschlüssel.', 'Der Bronzeschlüssel wurde von Alice erhalten.',
  ], negative: [
    'Alice erhielt den Bronzeschlüssel nicht.', 'Alice bekam niemals den Bronzeschlüssel.',
    'Alice würde den Bronzeschlüssel erhalten.', 'Alice kann den Bronzeschlüssel bekommen.',
    'Wenn Alice kommt, erhält sie den Bronzeschlüssel.', 'Hat Alice den Bronzeschlüssel erhalten?',
    'Alice betrachtet den Bronzeschlüssel.', 'Alice erhielt einen Brief. Der Bronzeschlüssel blieb in ihrer Tasche.',
  ] },
  it: { item: 'Chiave di bronzo', positive: [
    'Alice acquisì la Chiave di bronzo.', 'Alice ottenne la Chiave di bronzo.', 'Alice ricevette la Chiave di bronzo.',
    'Alice trovò la Chiave di bronzo.', 'Alice prese la Chiave di bronzo.', 'Alice raccolse la Chiave di bronzo.',
    'Alice recuperò la Chiave di bronzo.', 'Alice ha appena ricevuto la Chiave di bronzo.', 'Alice tornò a ottenere la Chiave di bronzo.',
  ], negative: [
    'Alice non ottenne la Chiave di bronzo.', 'Alice non ha mai ricevuto la Chiave di bronzo.',
    'Alice potrebbe ottenere la Chiave di bronzo.', 'Alice dovrà ricevere la Chiave di bronzo.',
    'Se Alice arriva, trova la Chiave di bronzo.', 'Alice ha trovato la Chiave di bronzo?',
    'Alice osserva la Chiave di bronzo.', 'Alice ricevette una lettera. La Chiave di bronzo rimase nella sua tasca.',
  ] },
  es: { item: 'Llave de bronce', positive: [
    'Alice adquirió la Llave de bronce.', 'Alice obtuvo la Llave de bronce.', 'Alice recibió la Llave de bronce.',
    'Alice encontró la Llave de bronce.', 'Alice halló la Llave de bronce.', 'Alice tomó la Llave de bronce.',
    'Alice recogió la Llave de bronce.', 'Alice recuperó la Llave de bronce.', 'Alice ha recibido la Llave de bronce.',
    'Alice volvió a obtener la Llave de bronce.', 'La Llave de bronce fue recibida por Alice.',
  ], negative: [
    'Alice no obtuvo la Llave de bronce.', 'Alice nunca recibió la Llave de bronce.',
    'Alice podría obtener la Llave de bronce.', 'Alice va a recibir la Llave de bronce.',
    'Si Alice llega, encuentra la Llave de bronce.', '¿Alice encontró la Llave de bronce?',
    'Alice mira la Llave de bronce.', 'Alice recibió una carta. La Llave de bronce quedó en su bolsillo.',
  ] },
}
