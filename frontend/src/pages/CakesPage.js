import React from 'react';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Phone, Mail, Cake, Sparkles, Heart, Gift } from 'lucide-react';

function CakesPage() {
  const cakeTypes = [
    { icon: Heart, title: 'Tradycyjne', desc: 'Klasyczne torty domowe' },
    { icon: Sparkles, title: 'Z owocami', desc: 'Świeże owoce sezonowe' },
    { icon: Cake, title: 'Czekoladowe', desc: 'Dla miłośników czekolady' },
    { icon: Gift, title: 'Z bezami', desc: 'Eleganckie torty z bezowymi dekoracjami' },
  ];

  return (
    <div className="min-h-screen py-16 md:py-24 px-6 md:px-12">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/10 mb-6">
            <Cake className="h-10 w-10 text-primary" />
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-heading font-light tracking-tight mb-4">
            Torty na zamówienie
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground font-body max-w-2xl mx-auto">
            Nasza specjalność! Wykonamy dla Ciebie <strong>niepowtarzalny tort okolicznościowy</strong>,
            dopasowany do Twojej wyjątkowej okazji.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-12 mb-16">
          <div className="grid grid-cols-2 gap-4">
            <img
              src="/images/deser.webp"
              loading="lazy"
              alt="Pavlova z owocami"
              className="rounded-2xl object-cover h-64 w-full neumorphic"
            />
            <img
              src="/images/ciasta.webp"
              loading="lazy"
              alt="Tort z owocami i kwiatami"
              className="rounded-2xl object-cover h-64 w-full neumorphic"
            />
          </div>
          <div className="flex flex-col justify-center space-y-4">
            <h2 className="text-3xl font-heading font-light">Każdy tort to dzieło sztuki</h2>
            <p className="text-muted-foreground font-body leading-relaxed">
              Pieknie kolorowe, tradycyjne, z owocami, bakaliami, czekoladowe, z bezami — robimy
              wszystko, czego potrzebujesz na swoje wyjątkowe wydarzenie.
            </p>
            <p className="text-muted-foreground font-body leading-relaxed">
              Używamy wyłącznie <strong className="text-foreground">najlepszych składników</strong> -
              pełne mleko, świeża śmietanka, bez ulepszaczy. Wszystko robimy na miejscu.
            </p>
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
          {cakeTypes.map((c, idx) => (
            <Card key={idx} className="neumorphic border-border/40 transition-transform duration-300 hover:scale-[1.03]">
              <CardContent className="p-6 text-center">
                <c.icon className="h-10 w-10 text-primary mx-auto mb-4" />
                <h3 className="font-heading font-semibold text-lg mb-2">{c.title}</h3>
                <p className="text-sm text-muted-foreground font-body">{c.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="neumorphic border-border/40 bg-gradient-to-br from-primary/5 to-accent/10">
          <CardContent className="p-8 md:p-12 text-center">
            <h2 className="text-3xl font-heading font-light mb-4">Zamów swój wymarzony tort</h2>
            <p className="text-muted-foreground font-body mb-6 max-w-xl mx-auto">
              Skontaktuj się telefonicznie lub mailowo. Zapytamy o szczegóły i przygotujemy idealny tort.
            </p>
            <div className="flex flex-wrap justify-center gap-4 mb-6">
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
            <p className="text-xs text-muted-foreground italic">
              💡 Zalecamy zamawianie tortu z wyprzedzeniem 3-7 dni
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default CakesPage;
