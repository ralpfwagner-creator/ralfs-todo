// Einkaufszettel: Abteilungen (Gemüse, Obst, Milchprodukte …) und Übernahme von Zutaten aus der Rezepte-App.
//
// Die Rezepte-App legt je Klick auf den Warenkorb eine Datei in Dropbox/Apps/Ralfs TODO App/einkauf/ ab:
//   { version: 1, erstellt, rezept: { id, titel, portionen }, zutaten: [{ name, menge, einheit }] }
// Beim Abgleich holt die ToDo-App die Dateien ab (store.holeEinkauf), sortiert jede Zutat als eigene
// Aufgabe in den Einkaufszettel ein und löscht die Datei.
import { Data, List, Task, findeFesteListe, now, uid } from './model';

export const KATEGORIEN = [
  'Obst', 'Gemüse & Kräuter', 'Brot & Backwaren', 'Fleisch & Wurst', 'Fisch', 'Milchprodukte & Eier',
  'Tiefkühl', 'Nudeln, Reis & Hülsenfrüchte', 'Backen & Süßes', 'Nüsse & Trockenobst', 'Konserven',
  'Öl, Essig & Saucen', 'Gewürze', 'Getränke', 'Haushalt', 'Sonstiges',
] as const;
export type Kategorie = (typeof KATEGORIEN)[number];

// Stichwörter je Abteilung. Ein Wort trifft, wenn es im Namen vorkommt; "=wort" muss ein ganzes Wort sein.
// Bei mehreren Treffern gewinnt das Wort, das am weitesten hinten endet (deutsche Zusammensetzungen:
// "Hühnerbrühe" ist eine Brühe), danach das längere ("Tomatenmark" vor "Tomate").
const WOERTER: Record<Kategorie, string[]> = {
  'Obst': [
    'apfel', 'äpfel', 'birne', 'banane', 'orange', 'zitrone', 'limette', 'grapefruit', 'mandarine', 'clementine',
    'traube', 'erdbeere', 'himbeere', 'heidelbeere', 'blaubeere', 'brombeere', 'johannisbeere', 'kirsche',
    'pfirsich', 'nektarine', 'aprikose', 'pflaume', 'zwetschge', 'mango', 'ananas', 'kiwi', 'melone',
    'granatapfel', 'feige', 'papaya', 'passionsfrucht', 'maracuja', 'rhabarber', 'beeren', 'quitte',
    'zitronensaft', 'limettensaft', 'zitronenschale', 'limettenschale', 'orangenschale', 'avocado',
  ],
  'Gemüse & Kräuter': [
    'zwiebel', 'schalotte', 'knoblauch', 'lauch', 'porree', 'frühlingszwiebel', 'tomate', 'paprika',
    'zucchini', 'aubergine', 'gurke', 'karotte', 'möhre', 'kartoffel', 'süßkartoffel', 'kürbis', 'sellerie',
    'fenchel', 'brokkoli', 'blumenkohl', 'kohl', 'wirsing', 'spinat', 'mangold', 'salat', 'rucola',
    'feldsalat', 'chicoree', 'radieschen', 'rettich', 'rote bete', 'rote beete', 'pastinake', 'spargel',
    'erbsen', 'bohnen', 'zuckerschoten', 'mais', 'pilz', 'champignon', 'steinpilz', 'pfifferling',
    'shiitake', 'ingwer', 'chili', 'peperoni', 'jalapeño', 'jalapeno', 'okra', 'artischocke', 'kohlrabi',
    'petersilie', 'basilikum', 'koriander', 'schnittlauch', 'dill', 'minze', 'thymian', 'rosmarin',
    'salbei', 'oregano', 'estragon', 'kerbel', 'majoran', 'zitronengras', 'lorbeer', 'kräuter', 'gemüse',
    'sprossen', 'kresse', 'meerrettich', 'topinambur', 'romanesco', 'pak choi', 'kaiserschoten',
  ],
  'Brot & Backwaren': [
    'brot', 'brötchen', 'baguette', 'ciabatta', 'toast', 'fladenbrot', 'pita', 'tortilla', 'wrap', 'brezel',
    'croissant', 'semmelbrösel', 'paniermehl', 'zwieback', 'knäckebrot', 'naan',
  ],
  'Fleisch & Wurst': [
    'fleisch', '=hack', 'hackfleisch', 'gehacktes', 'rind', 'schwein', 'kalb', 'lamm', 'hähnchen', 'huhn', 'hühner', 'hühnchen',
    'pute', 'truthahn', 'ente', 'gans', 'steak', 'schnitzel', 'kotelett', 'braten', 'gulasch',
    'speck', 'bacon', 'pancetta', 'schinken', 'salami', 'chorizo', 'wurst', 'würstchen', 'bratwurst',
    'leber', 'keule', 'brust', 'schulter', 'nacken', 'rippchen', 'spareribs', 'merguez', 'kassler',
  ],
  'Fisch': [
    'fisch', 'lachs', 'thunfisch', 'kabeljau', 'dorsch', 'seelachs', 'forelle', 'heilbutt', 'zander',
    'dorade', 'wolfsbarsch', 'sardine', 'sardelle', 'anchovis', 'garnele', 'shrimp', 'krabbe', 'scampi',
    'gambas', 'muschel', 'miesmuschel', 'tintenfisch', 'calamari', 'oktopus', 'hering', 'makrele',
    'scholle', 'seeteufel', 'räucherlachs', 'kaviar', 'hummer',
  ],
  'Milchprodukte & Eier': [
    'milch', 'sahne', 'schmand', 'crème fraîche', 'creme fraiche', 'crème double', 'saure sahne', 'joghurt',
    'quark', 'butter', 'buttermilch', 'käse', 'parmesan', 'pecorino', 'mozzarella', 'burrata', 'feta',
    'ricotta', 'mascarpone', 'gouda', 'emmentaler', 'bergkäse', 'gruyère', 'gruyere', 'cheddar',
    'camembert', 'brie', 'ziegenkäse', 'halloumi', 'frischkäse', 'hüttenkäse', 'raclette', 'skyr',
    'kefir', 'margarine', '=ei', '=eier', 'eigelb', 'eiweiß', 'eiklar', 'tofu', 'tempeh', 'labneh',
    'manchego', 'gorgonzola', 'roquefort', 'grana padano', 'schlagsahne', 'kochsahne',
  ],
  'Tiefkühl': ['tiefkühl', 'tk-', 'tk ', 'gefroren', 'eiswürfel', 'blätterteig', 'eiscreme', 'speiseeis'],
  'Nudeln, Reis & Hülsenfrüchte': [
    'nudel', 'pasta', 'spaghetti', 'penne', 'fusilli', 'tagliatelle', 'linguine', 'lasagne', 'paccheri',
    'rigatoni', 'farfalle', 'orecchiette', 'gnocchi', 'tortellini', 'ravioli', 'reis', 'risotto', 'basmati',
    'jasmin', 'couscous', 'bulgur', 'quinoa', 'polenta', 'grieß', 'linsen', 'kichererbsen', 'kidneybohnen',
    'graupen', 'hirse', 'buchweizen', 'haferflocken', 'müsli', 'reisnudel', 'glasnudel', 'udon', 'soba',
    'ramen', '=mie', 'orzo', 'cannelloni', 'spätzle',
  ],
  'Backen & Süßes': [
    'mehl', 'zucker', 'puderzucker', 'rohrzucker', 'vanille', 'vanillezucker', 'hefe', 'backpulver',
    'natron', 'speisestärke', 'stärke', 'gelatine', 'agar', 'schokolade', 'kuvertüre', 'kakao',
    'honig', 'ahornsirup', 'sirup', 'marmelade', 'konfitüre', 'nutella', 'marzipan', 'karamell',
    'biskuit', 'löffelbiskuit', 'kekse', 'streusel', 'puddingpulver', 'sahnesteif', 'oblaten',
  ],
  'Nüsse & Trockenobst': [
    'nüsse', 'nuss', 'mandel', 'haselnuss', 'walnuss', 'cashew', 'pistazie', 'erdnuss', 'pinienkerne',
    'pekannuss', 'macadamia', 'sesam', 'sonnenblumenkerne', 'kürbiskerne', 'leinsamen', 'chiasamen',
    'rosinen', 'datteln', 'getrocknete aprikosen', 'cranberries', 'kokosraspel', 'tahin', 'tahini',
    'erdnussbutter', 'mandelmus',
  ],
  'Konserven': [
    'dose', 'konserve', 'passierte tomaten', 'gehackte tomaten', 'stückige tomaten', 'dosentomaten',
    'pizzatomaten', 'tomatenmark', 'tomatenpassata', 'passata', 'kokosmilch', 'kokoscreme', 'brühe',
    'fond', 'bouillon', 'oliven', 'kapern', 'getrocknete tomaten', 'artischockenherzen', 'gewürzgurke',
    'cornichons', 'sauerkraut', 'mais aus der dose', 'kichererbsen aus der dose',
  ],
  'Öl, Essig & Saucen': [
    'öl', 'olivenöl', 'sonnenblumenöl', 'rapsöl', 'sesamöl', 'essig', 'balsamico', 'senf', 'ketchup',
    'mayonnaise', 'mayo', 'sojasauce', 'sojasoße', 'worcester', 'tabasco', 'sriracha', 'harissa',
    'currypaste', 'fischsauce', 'austernsauce', 'hoisin', 'teriyaki', 'pesto', 'miso', 'sambal',
    'sauce', 'soße', 'dressing', 'mirin', 'reisessig', 'weinessig', 'ponzu', 'gochujang', 'chutney',
  ],
  'Gewürze': [
    'salz', 'pfeffer', 'paprikapulver', 'paprika edelsüß', 'paprika rosenscharf', 'curry', 'currypulver',
    'kreuzkümmel', 'cumin', 'kümmel', 'zimt', 'muskat', 'nelke', 'muskatnuss', 'kardamom', 'kurkuma', 'chiliflocken',
    'chilipulver', 'cayenne', 'piment', 'sternanis', 'anis', 'fenchelsamen', 'koriandersamen', 'senfsaat',
    'safran', 'garam masala', 'ras el hanout', 'za\'atar', 'zatar', 'sumach', 'sumak', 'gewürz',
    'pulver', 'gemahlen', 'getrocknet', 'getrocknete kräuter', 'kräuter der provence', 'lorbeerblatt',
    'wacholder', 'bockshornklee', 'fünf-gewürze', 'baharat', 'dukkah', 'piment d\'espelette', 'vanilleschote',
  ],
  'Getränke': [
    'wein', 'weißwein', 'rotwein', 'rosé', 'sekt', 'prosecco', 'champagner', 'bier', 'saft', 'orangensaft',
    'apfelsaft', 'mineralwasser', 'sprudel', 'tonic', 'soda', 'cola', 'limonade', 'ginger ale', 'ginger beer',
    '=rum', '=gin', 'wodka', 'vodka', 'whisky', 'whiskey', 'tequila', 'mezcal', 'cognac', 'brandy', 'likör',
    'vermouth', 'wermut', 'campari', 'aperol', 'amaretto', 'cointreau', 'triple sec', 'portwein', 'sherry',
    'marsala', 'kaffee', 'espresso', '=tee', 'kahlúa', 'kahlua', 'bitter', 'angostura', 'grenadine', 'pastis',
  ],
  'Haushalt': [
    'backpapier', 'alufolie', 'frischhaltefolie', 'müllbeutel', 'spülmittel', 'spültabs', 'küchenrolle',
    'servietten', 'zahnpasta', 'toilettenpapier', 'klopapier', 'waschmittel', 'taschentücher', 'schwamm',
  ],
  'Sonstiges': [],
};

const norm = (s: string) => s.toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim();

// Unverwechselbare Treffer, die die Regel "hinten gewinnt" brechen sollen
const FEST: [RegExp, Kategorie][] = [
  [/(^|\s)(tk|tiefkühl)[\s-]/, 'Tiefkühl'],
  [/(gemahlen|getrocknet|samen|pulver)\w*\s+(koriander|kreuzkümmel|kümmel|ingwer|chili|thymian|oregano|majoran|rosmarin|minze|petersilie|basilikum|dill|fenchel|senf|muskat|nelken?)/, 'Gewürze'],
];

const LISTE: { wort: string; ganz: boolean; kat: Kategorie }[] = KATEGORIEN.flatMap((kat) =>
  WOERTER[kat].map((w) => ({ wort: norm(w.replace(/^=/, '')), ganz: w.startsWith('='), kat })),
);

/** Ordnet einen Artikel einer Abteilung zu ("2 rote Zwiebeln" → Gemüse & Kräuter). */
export function kategorisiere(name: string): Kategorie {
  const n = norm(name).replace(/^[\d.,/½¼¾⅓⅔\s–-]+(g|kg|ml|l|cl|el|tl|stück|bund|dose|dosen|pck\.?|päckchen|zehen?)?\s+/, '');
  for (const [re, k] of FEST) if (re.test(n)) return k;
  // Bewertung: Ende des getroffenen Wortes, dann ob der Treffer das Wort abschließt, dann Länge
  let best: [number, number, number] | null = null;
  let kat: Kategorie = 'Sonstiges';
  for (const { wort, ganz, kat: k } of LISTE) {
    for (let i = n.indexOf(wort); i >= 0; i = n.indexOf(wort, i + 1)) {
      const ende = i + wort.length;
      if (ganz && !((i === 0 || /[\s,(-]/.test(n[i - 1])) && (ende === n.length || /[\s,)-]/.test(n[ende])))) continue;
      let wortEnde = ende;
      while (wortEnde < n.length && /\p{L}/u.test(n[wortEnde])) wortEnde++;
      const w: [number, number, number] = [wortEnde, wortEnde === ende ? 1 : 0, wort.length];
      if (!best || w[0] > best[0] || (w[0] === best[0] && (w[1] > best[1] || (w[1] === best[1] && w[2] > best[2])))) {
        best = w;
        kat = k;
      }
    }
  }
  return kat;
}

/** Abteilung einer Aufgabe im Einkaufszettel: selbst gewählt, sonst aus dem Namen. */
export const kategorieVon = (t: Task): Kategorie =>
  (KATEGORIEN as readonly string[]).includes(t.kategorie ?? '') ? (t.kategorie as Kategorie) : kategorisiere(t.einkauf?.name ?? t.title);

export const istEinkaufsliste = (l: Pick<List, 'name'>) => /einkauf/i.test(l.name);

/** Offene Artikel nach Abteilung gruppiert, in Laufreihenfolge durch den Laden. */
export function einkaufGruppen(tasks: Task[]) {
  const m = new Map<Kategorie, Task[]>();
  for (const t of tasks) {
    const k = kategorieVon(t);
    m.set(k, [...(m.get(k) ?? []), t]);
  }
  return KATEGORIEN.filter((k) => m.has(k)).map((k) => ({ title: k, tasks: m.get(k)! }));
}

// ---------- Mengen ----------

const BRUECHE: [number, string][] = [[0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾']];

export function mengeText(menge: number | null, einheit: string | null): string {
  if (menge === null) return einheit ?? '';
  const ganz = Math.floor(menge + 1e-9);
  const rest = menge - ganz;
  const bruch = BRUECHE.find(([w]) => Math.abs(w - rest) < 0.02)?.[1];
  const zahl = rest < 0.02 ? ganz.toLocaleString('de-DE') : bruch ? (ganz ? `${ganz} ${bruch}` : bruch)
    : menge.toLocaleString('de-DE', { maximumFractionDigits: 2 });
  return einheit ? `${zahl} ${einheit}` : zahl;
}

export const artikelTitel = (e: NonNullable<Task['einkauf']>) => [mengeText(e.menge, e.einheit), e.name].filter(Boolean).join(' ');

// ---------- Übernahme aus der Rezepte-App ----------

export interface EinkaufZutat { name: string; menge: number | null; einheit: string | null }
export interface EinkaufDatei {
  version: 1;
  erstellt: string;
  rezept: { id: string; titel: string; portionen: string };
  zutaten: EinkaufZutat[];
}

export function parseEinkauf(text: string): EinkaufDatei {
  const d = JSON.parse(text);
  if (!d || d.version !== 1 || !Array.isArray(d.zutaten) || !d.rezept?.titel) throw new Error('Ungültige Einkaufsdatei');
  return d;
}

const gleich = (a: string | null, b: string | null) => norm(a ?? '') === norm(b ?? '');

/**
 * Sortiert die Zutaten einer Einkaufsdatei in den Einkaufszettel ein.
 * Gibt es denselben Artikel (Name und Einheit) schon offen auf dem Zettel, wird die Menge addiert.
 * Neue Aufgaben bekommen feste IDs aus dem Dateinamen, damit zwei Geräte nichts doppelt anlegen.
 */
export function uebernehmeEinkauf(data: Data, datei: string, e: EinkaufDatei): Data {
  const ts = now();
  let lists = data.lists;
  let liste = findeFesteListe(data, 'zettel');
  if (!liste) {
    liste = { id: 'einkaufszettel', name: 'EINKAUFSZETTEL', order: Math.max(0, ...lists.map((l) => l.order)) + 1, createdAt: ts, updatedAt: ts };
    lists = [...lists.filter((l) => l.id !== liste!.id), liste];
  }
  const herkunft = `${e.rezept.titel} (${e.rezept.portionen})`;
  const tasks = [...data.tasks];
  e.zutaten.forEach((z, i) => {
    const offen = tasks.findIndex((t) => t.listId === liste!.id && !t.done && !t.deleted && t.einkauf
      && gleich(t.einkauf.name, z.name) && gleich(t.einkauf.einheit, z.einheit));
    if (offen >= 0) {
      const t = tasks[offen];
      const alt = t.einkauf!;
      const menge = alt.menge !== null && z.menge !== null ? Math.round((alt.menge + z.menge) * 100) / 100 : alt.menge ?? z.menge;
      const einkauf = { ...alt, menge };
      const note = t.note.includes(herkunft) ? t.note : [t.note, herkunft].filter(Boolean).join('\n');
      tasks[offen] = { ...t, einkauf, title: artikelTitel(einkauf), note, updatedAt: ts };
      return;
    }
    const einkauf = { name: z.name, menge: z.menge, einheit: z.einheit };
    tasks.push({
      id: `einkauf:${datei}:${i}`, listId: liste!.id, title: artikelTitel(einkauf), note: herkunft,
      done: false, important: false, steps: [], einkauf, kategorie: kategorisiere(z.name),
      order: -Date.parse(e.erstellt || ts) + i, createdAt: ts, updatedAt: ts,
    });
  });
  return { ...data, lists, tasks };
}

/**
 * „Leerer Kühlschrank“: kopiert alle offenen Artikel aus EINKAUF BASICS in den Einkaufszettel.
 * Was dort schon offen steht (gleicher Name), wird nicht doppelt angelegt. Die Basics bleiben stehen.
 */
export function basicsInZettel(data: Data): { data: Data; anzahl: number } {
  const zettel = findeFesteListe(data, 'zettel');
  const basics = findeFesteListe(data, 'basics');
  if (!zettel || !basics) return { data, anzahl: 0 };
  const schluessel = (t: Task) => norm(t.einkauf?.name ?? t.title);
  const offen = new Set(data.tasks.filter((t) => t.listId === zettel.id && !t.done && !t.deleted).map(schluessel));
  const ts = now();
  const neu: Task[] = [];
  const quelle = data.tasks.filter((t) => t.listId === basics.id && !t.done && !t.deleted).sort((a, b) => a.order - b.order);
  quelle.forEach((t, i) => {
    if (offen.has(schluessel(t))) return;
    offen.add(schluessel(t));
    neu.push({
      id: uid(), listId: zettel.id, title: t.title, note: '', done: false, important: t.important, steps: [],
      ...(t.einkauf ? { einkauf: t.einkauf } : {}), kategorie: kategorieVon(t),
      order: -Date.now() + i, createdAt: ts, updatedAt: ts,
    });
  });
  return { data: neu.length ? { ...data, tasks: [...data.tasks, ...neu] } : data, anzahl: neu.length };
}

// ---------- Export ----------

/** Einkaufszettel als Text zum Weiterleiten, nach Abteilungen gruppiert (nur offene Artikel). */
export function einkaufText(tasks: Task[], titel = 'Einkaufszettel'): string {
  const datum = new Date().toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
  const teile = einkaufGruppen(tasks.filter((t) => !t.done && !t.deleted))
    .map((g) => `${g.title}\n${g.tasks.map((t) => `• ${t.title}`).join('\n')}`);
  return [`🛒 ${titel} (${datum})`, ...teile].join('\n\n');
}
