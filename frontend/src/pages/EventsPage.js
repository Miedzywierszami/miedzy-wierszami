import React from 'react';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Phone, Mail, Users, Cake, Music, Heart } from 'lucide-react';

function EventsPage() {
  const features = [
    { icon: Heart, title: 'Chrzciny i Komunie', desc: 'Kameralne przyjęcia rodzinne w przytulnym wnętrzu' },
    { icon: Cake, title: 'Urodziny i Jubileusze', desc: 'Świętuj z bliskimi w niezapomnianej atmosferze' },
    { icon: Users, title: 'Baby Shower & Wigilie firmowe', desc: 'Spotkania integracyjne i okolicznościowe' },
    { icon: Music, title: 'Wernisaże i Wystawy', desc: 'Wystawy malarstwa, fotografii, spotkania autorskie' },
  ];

  return (
    <div className="min-h-screen py-16 md:py-24 px-6 md:px-12">
      <div className="max-w-7xl mx-auto">
        {/* Hero */}
        <div className="text-center mb-16">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-heading font-light tracking-tight mb-4">
            Imprezy okolicznościowe
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground font-body max-w-2xl mx-auto">
            Nasza kawiarnia to doskonałe miejsce na kameralne przyjęcia. Dedykowana sala mieści do <strong>20 osób</strong>.
          </p>
        </div>

        {/* Photo */}
        <div className="grid md:grid-cols-2 gap-8 mb-16">
          <img
            src="/images/przyjecie-stol.webp"
            loading="lazy"
            alt="Sala na imprezy"
            className="rounded-2xl object-cover h-96 w-full neumorphic"
          />
          <div className="flex flex-col justify-center space-y-4">
            <h2 className="text-3xl font-heading font-light">Co oferujemy?</h2>
            <ul className="space-y-3 text-muted-foreground font-body">
              <li className="flex items-start"><span className="text-primary mr-2">✓</span> Osobna, dedykowana sala dla Twoich gości</li>
              <li className="flex items-start"><span className="text-primary mr-2">✓</span> Profesjonalna obsługa kelnerska</li>
              <li className="flex items-start"><span className="text-primary mr-2">✓</span> Indywidualnie ustalony wystrój sali</li>
              <li className="flex items-start"><span className="text-primary mr-2">✓</span> Przepyszne dania na słodko i wytrawnie</li>
              <li className="flex items-start"><span className="text-primary mr-2">✓</span> Aromatyczna kawa i nasze lody rzemieślnicze</li>
              <li className="flex items-start"><span className="text-primary mr-2">✓</span> Niepowtarzalny klimat księgarni-kawiarni</li>
            </ul>
          </div>
        </div>

        {/* Cards */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
          {features.map((f, idx) => (
            <Card key={idx} className="neumorphic border-border/40 transition-transform duration-300 hover:scale-[1.03]">
              <CardContent className="p-6 text-center">
                <f.icon className="h-10 w-10 text-primary mx-auto mb-4" />
                <h3 className="font-heading font-semibold text-lg mb-2">{f.title}</h3>
                <p className="text-sm text-muted-foreground font-body">{f.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* CTA */}
        <Card className="neumorphic border-border/40 bg-gradient-to-br from-primary/5 to-accent/10">
          <CardContent className="p-8 md:p-12 text-center">
            <h2 className="text-3xl font-heading font-light mb-4">Zorganizuj swoje wydarzenie u nas</h2>
            <p className="text-muted-foreground font-body mb-6 max-w-xl mx-auto">
              Skontaktuj się z nami, aby omówić szczegóły. Dostosujemy ofertę do Twoich potrzeb.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Button size="lg" className="rounded-full" asChild>
                <a href="tel:+48791041061">
                  <Phone className="mr-2 h-5 w-5" /> +48 791 041 061
                </a>
              </Button>
              <Button size="lg" variant="outline" className="rounded-full" asChild>
                <a href="mailto:kawiarnia@miedzywierszami.pl">
                  <Mail className="mr-2 h-5 w-5" /> kawiarnia@miedzywierszami.pl
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default EventsPage;
