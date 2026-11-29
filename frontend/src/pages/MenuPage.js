import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '../components/ui/card';
import { Coffee, Leaf, Sparkles, Wine, GlassWater, IceCream, Cake, UtensilsCrossed, Soup, Baby, Pizza } from 'lucide-react';
import { API } from '../App';

// Mapa nazw ikon (z bazy) na komponenty lucide
const ICONS = { Coffee, Leaf, Sparkles, Wine, GlassWater, IceCream, Cake, UtensilsCrossed, Soup, Baby, Pizza };
const iconFor = (name) => ICONS[name] || UtensilsCrossed;

// Menu awaryjne - uzywane tylko gdy nie uda sie pobrac menu z serwera.
// Wlasciwe menu edytuje sie w Panelu Pracodawcy -> zakladka Menu.
const FALLBACK_MENU = {
  kawy: {
    label: 'Kawy',
    icon: Coffee,
    color: 'from-amber-700/10 to-amber-900/5',
    items: [
      { name: 'Espresso', price: '11,00', desc: 'Klasyczna włoska intensywna kawa' },
      { name: 'Doppio espresso', price: '15,00', desc: 'Podwójne espresso' },
      { name: 'Affogato', price: '17,00', desc: 'Połączenie doppio espresso i lodów' },
      { name: 'Espresso macchiato', price: '12,00', desc: 'Klasyczne espresso splamione odrobiną mleka' },
      { name: 'Flat white', price: '19,00', desc: 'Podwójne espresso z delikatnie spienionym mlekiem' },
      { name: 'Americano', price: '15,00', desc: 'Przedłużone wodą podwójne espresso' },
      { name: 'White americano', price: '16,00', desc: 'Americano z odrobiną mleka' },
      { name: 'Cappuccino', price: '17,00', desc: 'Pojedyncze espresso ze spienionym mlekiem' },
      { name: 'Cafe latte', price: '19,00', desc: 'Pojedyncze espresso ze spienionym mlekiem' },
      { name: 'Latte macchiato', price: '19,00', desc: 'Dużo spienionego mleka splamionego espresso' },
      { name: 'Frappe', price: '19,00', desc: 'Klasyczna mrożona kawa z syropem waniliowym' },
      { name: 'Frappe z lodami', price: '23,00', desc: 'Frappe z dodatkiem naszych pysznych lodów' },
      { name: 'Przysmak Michaliny', price: '12,00', desc: 'Ciepłe spienione mleko z syropem smakowym' },
      { name: 'Mleko roślinne (dodatek)', price: '3,00', desc: 'Owsiane / sojowe / migdałowe / kokosowe' },
    ],
  },
  drinki: {
    label: 'Drinki kawowe',
    icon: Sparkles,
    color: 'from-rose-300/10 to-amber-500/5',
    items: [
      { name: 'Mocha (classic / white)', price: '25,00', desc: 'Klasyczne latte z gęstą czekoladą i bitą śmietaną' },
      { name: 'Karmelove latte', price: '24,00', desc: 'Latte z nutą karmelu' },
      { name: 'Orzech w czekoladzie', price: '24,00', desc: 'Latte, orzech i czekolada' },
      { name: 'Rafaello Latte', price: '25,00', desc: 'Latte, kokos, migdał i bita śmietana' },
      { name: 'Malinowa Mocha', price: '25,00', desc: 'Latte z białą czekoladą, śmietaną i syropem malinowym' },
    ],
  },
  czekolada: {
    label: 'Czekolada',
    icon: Cake,
    color: 'from-amber-900/10 to-stone-700/5',
    items: [
      { name: 'Gorąca czekolada z bitą śmietaną', price: '22,00', desc: 'Mała, gęsta czekolada z bitą śmietaną' },
      { name: 'Gorąca czekolada z mlekiem i bitą śmietaną', price: '29,00', desc: 'Czekolada ze spienionym mlekiem i bitą śmietaną' },
    ],
  },
  herbaty: {
    label: 'Herbaty',
    icon: Leaf,
    color: 'from-emerald-700/10 to-green-900/5',
    items: [
      { name: 'Assam organic', price: '17,00', desc: 'Czarna herbata z Indii, mocna z nutą słodu' },
      { name: 'Earl Grey Supreme', price: '17,00', desc: 'Cztery czarne herbaty z bergamotką' },
      { name: 'Paris', price: '17,00', desc: 'Czarna z porzeczką, karmelem i cytrusami' },
      { name: 'Hot Cinnamon Spice', price: '17,00', desc: 'Czarna z trzema rodzajami cynamonu' },
      { name: 'Japanese Sencha', price: '18,00', desc: 'Zielona japońska herbata' },
      { name: 'Bangkok Organic', price: '17,00', desc: 'Zielona z imbirem, kokosem i trawą cytrusową' },
      { name: 'Dragon Pearl Jasmine', price: '19,00', desc: 'Zielona z jaśminem - perełki' },
      { name: 'White Vanilla Grapefruit', price: '17,00', desc: 'Biała z wanilią i grejpfrutem' },
      { name: 'Rooibos Chai', price: '17,00', desc: 'Rooibos z cynamonem, goździkami, kardamonem' },
      { name: 'Rasberry Herbal', price: '15,00', desc: 'Maliny, hibiskus, pomarańcza, cytryna, mięta' },
      { name: 'Mint Verbena', price: '15,00', desc: 'Mięta aromatyzowana cytryną' },
      { name: 'Chamomile', price: '15,00', desc: 'Egipski rumianek z aromatem zielonego jabłka' },
      { name: 'Dodatki sezonowe', price: '5,00', desc: 'Aromatyczne dodatki do herbaty' },
    ],
  },
  matcha: {
    label: 'Matcha',
    icon: Leaf,
    color: 'from-lime-600/10 to-emerald-800/5',
    items: [
      { name: 'Matcha Latte', price: '20,00', desc: 'Matcha, mleko, miód' },
      { name: 'Matcha klasyczna', price: '17,00', desc: 'Matcha, woda' },
      { name: 'Matcha Affogato', price: '16,00', desc: 'Matcha z lodami' },
      { name: 'Matcha z sokiem pomarańczowym lub tonikiem', price: '22,00', desc: 'Matcha, sok lub tonik, kostki lodu' },
    ],
  },
  ayurveda: {
    label: 'Ayurveda Tea',
    icon: Sparkles,
    color: 'from-orange-400/10 to-yellow-600/5',
    items: [
      { name: 'VATA - uziemienie', price: '15,00', desc: 'Kardamon, kmin koptyjski, imbir, kolendra' },
      { name: 'PITTA - spokój', price: '15,00', desc: 'Kolendra, rumianek, róża, kardamon, koper, mięta' },
      { name: 'KAPHA - energia', price: '15,00', desc: 'Lukrecja, goździk, kozieradka, cynamon, anyż, imbir' },
    ],
  },
  napoje: {
    label: 'Napoje zimne',
    icon: GlassWater,
    color: 'from-sky-400/10 to-blue-600/5',
    items: [
      { name: 'Woda gazowana / niegazowana', price: '7,00', desc: 'Szklanka 400 ml' },
      { name: 'Woda gazowana / niegazowana (dzbanek)', price: '14,00', desc: 'Dzbanek 1 L' },
      { name: 'Sok świeżo wyciskany', price: '27,00', desc: 'Pomarańcz / grapefruit / mix' },
      { name: 'Sok tłoczony 100% Rembowscy', price: '13,00', desc: 'Lokalne soki tłoczone' },
      { name: 'Napój ON LEMON', price: '15,00', desc: 'Cytrynowe lemoniady rzemieślnicze' },
      { name: 'Smoothies', price: '25,00', desc: 'Mango-pomarańcza / szpinak-jabłko / malinowo-jagodowy' },
      { name: "Shake's", price: '24,00', desc: 'Na bazie mleka i dostępnych smaków lodów' },
    ],
  },
  ciasta: {
    label: 'Ciasta i desery',
    icon: Cake,
    color: 'from-pink-400/10 to-rose-600/5',
    items: [
      { name: 'Szarlotka', price: '28,00', desc: 'Świeże jabłka w kruchym cieście z cynamonem i żurawiną' },
      { name: 'Sernik', price: '30,00', desc: 'Twaróg z mascarpone z bakaliami, owocami, kawą lub kajmakiem' },
      { name: 'Brownie', price: '29,00', desc: 'Mocno czekoladowe, bezglutenowe' },
      { name: 'Beza w różnych odsłonach', price: '29,00', desc: 'Beza z owocami, rolada bezowa, torciki bezowe' },
      { name: 'Ciasta wegańskie', price: '29,00', desc: 'Słodkości z kaszy jaglanej, mleka roślinnego, daktyli' },
      { name: 'Panna cotta', price: '25,00', desc: 'Włoski deser śmietankowy' },
      { name: 'Tiramisu', price: '25,00', desc: 'Klasyczny włoski deser z mascarpone i kawą' },
      { name: 'Deser chia z mango', price: '25,00', desc: 'Zdrowy deser z nasionami chia' },
      { name: 'Rurka z bitą śmietaną', price: '12,00', desc: 'Klasyczna rurka z domową bitą śmietaną' },
    ],
  },
  dodatki: {
    label: 'Dodatki do ciasta',
    icon: Sparkles,
    color: 'from-amber-300/10 to-orange-500/5',
    items: [
      { name: 'Bita śmietana', price: '6,00' },
      { name: 'Syrop smakowy', price: '4,00' },
      { name: 'Posypka', price: '3,00' },
      { name: 'Gorące maliny', price: '8,00' },
      { name: 'Owoce', price: '9,00', desc: 'O dostępność proszę pytać obsługę' },
      { name: 'Polewa (ciemna / biała czekolada / karmel)', price: '5,00' },
      { name: 'Dodatkowe espresso (1 porcja)', price: '6,00' },
      { name: 'Porcja lodów do ciasta', price: '7,00' },
    ],
  },
  lody: {
    label: 'Lody',
    icon: IceCream,
    color: 'from-cyan-300/10 to-pink-300/5',
    items: [
      { name: 'Mała porcja (jeden smak)', price: '10,00', desc: 'Jedna gałka naszych lodów rzemieślniczych' },
      { name: 'Duża porcja (dwa smaki)', price: '16,00', desc: 'Dwie gałki - wybierz ulubione smaki' },
      { name: 'Lody na wynos', price: '68,00', desc: 'Wygodne do zabrania do domu. Nakładamy też do termosów Klienta.' },
    ],
  },
  deseryLodowe: {
    label: 'Desery lodowe',
    icon: IceCream,
    color: 'from-fuchsia-400/10 to-purple-600/5',
    items: [
      { name: 'Beza z maliną lub truskawką', price: '36,00', desc: '3 gałki lodów śmietankowych, bita śmietana, beza, owoce, polewa' },
      { name: 'Tiramisu', price: '37,00', desc: '3 gałki lodów, śmietana, polewa, biszkopty z espresso, posypka czekoladowa' },
      { name: 'Raffaello', price: '37,00', desc: '3 gałki lodów, krem raffaello, migdały, wiórki kokosowe, polewa biała' },
      { name: 'Ptasie mleczko', price: '38,00', desc: '2 gałki śmietankowych + 1 czekoladowa, śmietana, ptasie mleczko w czekoladzie' },
      { name: 'Toffik', price: '37,00', desc: '3 gałki lodów, banan, krem toffi, migdały, polewa, posypka czekoladowa' },
      { name: 'Fitness', price: '37,00', desc: '3 gałki śmietankowych/jogurtowych, musli, jogurt, truskawka, żurawina' },
      { name: 'Snajkers', price: '37,00', desc: '2 śmietankowych + 1 czekoladowa, polewa, orzeszki, baton Snickers®' },
      { name: 'Chałwowy', price: '37,00', desc: '3 gałki lodów, śmietana, chałwa, borówki, sezam, polewa' },
      { name: 'Oreos', price: '37,00', desc: '2 śmietankowe + 1 czekoladowa, śmietana, polewa, ciastka Oreo®' },
    ],
  },
  dzieci: {
    label: 'Dla dzieci',
    icon: Baby,
    color: 'from-yellow-300/10 to-orange-400/5',
    items: [
      { name: '🦕 Dinuś', price: '23,00', desc: '1 gałka śmietankowa + 1 owocowa, śmietana, owoce, posypka, wafelki' },
      { name: '🐬 Delfinek', price: '23,00', desc: '1 gałka śmietankowa + 1 owocowa, śmietana, owoce, posypka, wafelki' },
      { name: '🐝 Pszczółka', price: '23,00', desc: '1 gałka śmietankowa + 1 owocowa, śmietana, owoce, posypka, wafelki' },
    ],
  },
  makarony: {
    label: 'Makarony',
    icon: Pizza,
    color: 'from-red-500/10 to-orange-600/5',
    items: [
      { name: 'Makaron z pesto i burratą', price: '41,00', desc: 'Tagliatelle, pesto, burrata, bazylia, pecorino, cytryna, pistacje' },
      { name: 'Makaron z sosem pomidorowym, bakłażanem i ricottą', price: '39,00', desc: 'Rigatoni, sos pomidorowy, bakłażan, ricotta, bazylia, pecorino' },
    ],
  },
  salatki: {
    label: 'Sałatki i bruschetty',
    icon: UtensilsCrossed,
    color: 'from-green-500/10 to-emerald-700/5',
    items: [
      { name: 'Sałatka azjatycka', price: '42,00', desc: 'Mix sałat, groszek cukrowy, ciecierzyca, papryka, sezam, sos chili, grejpfrut' },
      { name: 'Sałatka z pieczoną gruszką i camembertem', price: '42,00', desc: 'Camembert, czerwona cebula, gruszka, orzechy włoskie, sos miodowo-musztardowy' },
      { name: 'Sałatka z czerwonym burakiem i serem feta', price: '42,00', desc: 'Burak, feta, czerwona cebula, kiełki, słonecznik, sos balsamiczny' },
      { name: 'Bruschetta z pesto (3 szt.)', price: '30,00', desc: 'Chrupiąca bruschetta z pesto z bazylii, pomidorki, mozzarella' },
      { name: 'Bruschetta klasyczna (3 szt.)', price: '30,00', desc: 'Pomidorki, czosnek, kapary, świeża bazylia' },
    ],
  },
  zupy: {
    label: 'Zupy krem',
    icon: Soup,
    color: 'from-orange-500/10 to-red-600/5',
    items: [
      { name: 'Zupa krem z pomidorów', price: '28,00', desc: 'Aromatyczny krem z dojrzałych pomidorów' },
      { name: 'Krem dnia', price: '29,00', desc: 'Codziennie inna propozycja zupy' },
    ],
  },
  tarty: {
    label: 'Tarty wytrawne',
    icon: Pizza,
    color: 'from-amber-600/10 to-yellow-800/5',
    items: [
      { name: 'Tarta włoska', price: '39,00', desc: 'Z mozzarellą i pomidorkami' },
      { name: 'Tarta dnia', price: '38,00', desc: 'Specjalność szefa kuchni' },
    ],
  },
  wina: {
    label: 'Wina',
    icon: Wine,
    color: 'from-red-700/10 to-purple-900/5',
    items: [
      { name: 'Stettyn Sauvignon Blanc', price: '80,00', desc: 'Wino białe, wytrawne (lokalne)' },
      { name: 'Stettyn Merlot', price: '80,00', desc: 'Wino czerwone, wytrawne (lokalne)' },
      { name: 'Stettyn Guardian', price: '120,00', desc: 'Wino czerwone, wytrawne (lokalne premium)' },
      { name: 'Zmora', price: '85,00', desc: 'Wino czerwone, półsłodkie' },
      { name: "Ca'tullio Prosecco", price: '95,00', desc: 'Wino białe musujące wytrawne' },
      { name: 'Villa Clara Cava', price: '89,00', desc: 'Wino białe musujące wytrawne / półsłodkie' },
      { name: 'Khora Primitivo', price: '89,00', desc: 'Wino czerwone wytrawne' },
      { name: 'Villarielli Pinot Grigio', price: '89,00', desc: 'Wino białe wytrawne' },
      { name: 'Schmitt Söhne Riesling Spätlese', price: '89,00', desc: 'Wino białe półsłodkie' },
      { name: 'Casa Saulita (białe / czerwone)', price: '26,00', desc: 'Wino do kieliszka, wytrawne' },
      { name: 'Cuvee', price: '120,00', desc: 'Wino białe wytrawne premium' },
      { name: 'Solaris', price: '120,00', desc: 'Wino białe wytrawne premium' },
    ],
  },
};

function fallbackCategories() {
  return Object.entries(FALLBACK_MENU).map(([key, cat]) => ({
    category_id: key,
    key,
    label: cat.label,
    icon: cat.icon.displayName || cat.icon.name || 'UtensilsCrossed',
    color: cat.color,
    items: cat.items.map((it, i) => ({ item_id: `${key}-${i}`, ...it })),
    _iconComponent: cat.icon,
  }));
}

function MenuPage() {
  const [categories, setCategories] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(`${API}/menu`);
        if (response.ok) {
          const data = await response.json();
          if (!cancelled && Array.isArray(data) && data.length > 0) {
            setCategories(data);
            setActiveId(data[0].category_id);
            setLoading(false);
            return;
          }
        }
        throw new Error('empty');
      } catch (e) {
        if (!cancelled) {
          const fb = fallbackCategories();
          setCategories(fb);
          setActiveId(fb[0].category_id);
          setLoading(false);
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const active = categories.find((c) => c.category_id === activeId) || categories[0];

  if (loading || !active) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-16 md:py-24 px-6 md:px-12">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-heading font-light tracking-tight text-foreground mb-4">
            Nasze Menu
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground font-body max-w-2xl mx-auto">
            Wszystko, co przygotowujemy z miłością na miejscu - kawa, herbaty, lody rzemieślnicze, ciasta i kuchnia włoska.
          </p>
          <p className="text-xs text-muted-foreground mt-2 italic">
            Menu 2025 • Ceny w złotych polskich
          </p>
        </div>

        {/* Featured photos */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-12">
          <img
            src="/images/kawa.webp"
            loading="lazy"
            alt="Tiramisu"
            className="rounded-2xl object-cover h-56 w-full neumorphic"
          />
          <img
            src="/images/deser.webp"
            loading="lazy"
            alt="Pavlova"
            className="rounded-2xl object-cover h-56 w-full neumorphic"
          />
          <img
            src="/images/lody.webp"
            loading="lazy"
            alt="Lody"
            className="rounded-2xl object-cover h-56 w-full neumorphic col-span-2 md:col-span-1"
          />
        </div>

        {/* Category navigation - poziome scrollowane pigułki */}
        <div className="sticky top-20 z-30 -mx-6 md:mx-0 bg-background/80 backdrop-blur-md py-4 mb-8 border-y border-border/40" data-testid="menu-categories">
          <div className="flex gap-2 overflow-x-auto px-6 md:px-0 scrollbar-hide">
            {categories.map((cat) => {
              const Icon = cat._iconComponent || iconFor(cat.icon);
              const isActive = activeId === cat.category_id;
              return (
                <button
                  key={cat.category_id}
                  onClick={() => setActiveId(cat.category_id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full whitespace-nowrap transition-all duration-300 font-body text-sm ${
                    isActive
                      ? 'bg-primary text-primary-foreground shadow-lg scale-105'
                      : 'bg-muted hover:bg-muted/80 text-foreground'
                  }`}
                  data-testid={`menu-tab-${cat.key || cat.category_id}`}
                >
                  <Icon className="h-4 w-4" />
                  {cat.label}
                  <span className={`text-xs ${isActive ? 'opacity-80' : 'opacity-60'}`}>
                    {cat.items.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Category content */}
        <div className={`rounded-3xl bg-gradient-to-br ${active.color} p-6 md:p-10`}>
          <div className="flex items-center gap-3 mb-8">
            <div className="p-3 rounded-full bg-card shadow-sm">
              {React.createElement(active._iconComponent || iconFor(active.icon), { className: 'h-6 w-6 text-primary' })}
            </div>
            <h2 className="text-3xl font-heading font-light">{active.label}</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {active.items.map((item, idx) => (
              <Card
                key={item.item_id || idx}
                className="border-border/30 bg-card/70 backdrop-blur-sm transition-all duration-300 hover:scale-[1.02] hover:shadow-lg"
                data-testid={`menu-item-${active.key || active.category_id}-${idx}`}
              >
                <CardContent className="p-5">
                  <div className="flex justify-between items-baseline gap-4 mb-1.5">
                    <h3 className="text-lg font-heading font-semibold text-foreground leading-tight">
                      {item.name}
                    </h3>
                    <span className="text-lg font-body font-bold text-primary whitespace-nowrap tabular-nums">
                      {item.price} zł
                    </span>
                  </div>
                  {item.desc && (
                    <p className="text-sm text-muted-foreground font-body leading-relaxed">
                      {item.desc}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Footer info */}
        <div className="mt-12 grid md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-muted/40 p-6 text-center">
            <Cake className="h-8 w-8 text-primary mx-auto mb-3" />
            <h3 className="font-heading font-semibold mb-2">Torty na zamówienie</h3>
            <p className="text-xs text-muted-foreground">
              Wykonamy niepowtarzalny tort okolicznościowy
            </p>
            <a href="tel:+48791041061" className="text-primary text-sm hover:underline">
              +48 791 041 061
            </a>
          </div>
          <div className="rounded-2xl bg-muted/40 p-6 text-center">
            <UtensilsCrossed className="h-8 w-8 text-primary mx-auto mb-3" />
            <h3 className="font-heading font-semibold mb-2">Catering & Imprezy</h3>
            <p className="text-xs text-muted-foreground">
              Organizujemy chrzciny, urodziny, jubileusze
            </p>
            <a href="tel:+48791041061" className="text-primary text-sm hover:underline">
              +48 791 041 061
            </a>
          </div>
          <div className="rounded-2xl bg-muted/40 p-6 text-center">
            <IceCream className="h-8 w-8 text-primary mx-auto mb-3" />
            <h3 className="font-heading font-semibold mb-2">Food Truck</h3>
            <p className="text-xs text-muted-foreground">
              Lodowóz na koncerty, festyny, eventy
            </p>
            <a href="tel:+48791041061" className="text-primary text-sm hover:underline">
              +48 791 041 061
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MenuPage;
