import React from 'react';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Phone, Mail, Truck, IceCream, Music, Calendar } from 'lucide-react';

function FoodTruckPage() {
  return (
    <div className="min-h-screen py-16 md:py-24 px-6 md:px-12">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/10 mb-6">
            <Truck className="h-10 w-10 text-primary" />
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-heading font-light tracking-tight mb-4">
            Nasz Food Truck
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground font-body max-w-2xl mx-auto">
            Lodowóz, który dowozi nasze pyszne lody rzemieślnicze na Twoje wydarzenie.
            Mieści ponad <strong>100 litrów</strong> lodów!
          </p>
        </div>

        {/* Galeria: trzy zdjęcia w tym samym formacie 4:3, żeby układ był spójny */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6 mb-16" data-testid="foodtruck-gallery">
          <img
            src="/images/lodowoz-1.webp"
            loading="lazy"
            alt="Lodowóz Między Wierszami"
            className="rounded-2xl object-cover aspect-[4/3] w-full neumorphic"
            data-testid="foodtruck-photo-1"
          />
          <img
            src="/images/lodowy-bus-tyl.webp"
            loading="lazy"
            alt="Lodowóz Między Wierszami od tyłu"
            className="rounded-2xl object-cover aspect-[4/3] w-full neumorphic"
            style={{ objectPosition: '50% 70%' }}
            data-testid="foodtruck-photo-2"
          />
          <img
            src="/images/lodowoz-3.webp"
            loading="lazy"
            alt="Lodowóz Między Wierszami z markizą"
            className="rounded-2xl object-cover aspect-[4/3] w-full neumorphic"
            data-testid="foodtruck-photo-3"
          />
        </div>

        <div className="max-w-3xl mx-auto space-y-6 mb-16">
          <h2 className="text-3xl font-heading font-light text-center">Idealne na każde wydarzenie</h2>
          <p className="text-muted-foreground font-body leading-relaxed text-center">
            Z racji na duże zainteresowanie naszymi lodami, od 2018 roku posiadamy samochód
            gastronomiczny, który od wiosny do jesieni dostarcza lody do szkół i obsługuje
            eventy: koncerty, festyny i wydarzenia firmowe.
          </p>
          <div className="grid sm:grid-cols-2 gap-4 pt-2">
            {[
              { icon: Music, text: 'Koncerty i festyny plenerowe' },
              { icon: Calendar, text: 'Wydarzenia firmowe i integracyjne' },
              { icon: IceCream, text: 'Eventy w szkołach i przedszkolach' },
              { icon: Truck, text: 'Pikniki rodzinne i prywatne przyjęcia' },
            ].map((item, idx) => (
              <div key={idx} className="flex items-center space-x-3">
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <item.icon className="h-5 w-5 text-primary" />
                </div>
                <span className="text-foreground font-body">{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        <Card className="neumorphic border-border/40 bg-gradient-to-br from-primary/5 to-accent/10">
          <CardContent className="p-8 md:p-12 text-center">
            <h2 className="text-3xl font-heading font-light mb-4">Chcesz mieć nasz lodowóz na swoim evencie?</h2>
            <p className="text-muted-foreground font-body mb-6 max-w-xl mx-auto">
              Skontaktuj się z nami, aby omówić termin i ustalić szczegóły. Działamy w sezonie wiosna - jesień.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Button size="lg" className="rounded-full" asChild>
                <a href="tel:+48791041061">
                  <Phone className="mr-2 h-5 w-5" /> +48 791 041 061
                </a>
              </Button>
              <Button size="lg" variant="outline" className="rounded-full" asChild>
                <a href="mailto:kawiarnia@miedzywierszami.pl">
                  <Mail className="mr-2 h-5 w-5" /> Napisz do nas
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default FoodTruckPage;
