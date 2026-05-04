import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const DIRECTIONS = [
  {
    name: "North",
    icon: "🧭",
    element: "Water",
    color: "bg-blue-50 border-blue-200",
    badge: "blue",
    governs: "Wealth, Career & Opportunities",
    remedies: ["Blue or green crystals", "Water features or fountains", "Kuber Yantra", "Money plant"],
    tips: [
      "Keep this zone clean and clutter-free for clear career opportunities.",
      "Avoid fire elements (red, orange colors or candles) in the North zone.",
      "Place a water bowl or small fountain to activate wealth energy.",
    ],
    productSlug: "north",
  },
  {
    name: "North-East",
    icon: "⬆️",
    element: "Water + Earth",
    color: "bg-teal-50 border-teal-200",
    badge: "green",
    governs: "Wisdom, Spirituality & Knowledge",
    remedies: ["Crystal ball", "Shiva Lingam", "Yellow crystals", "Meditation corner"],
    tips: [
      "This is the most sacred zone — ideal for a pooja room or study.",
      "Avoid storage of heavy furniture or toilets in North-East.",
      "Yellow or cream colors here enhance wisdom and spiritual growth.",
    ],
    productSlug: "north-east",
  },
  {
    name: "East",
    icon: "🌅",
    element: "Wood",
    color: "bg-amber-50 border-amber-200",
    badge: "gold",
    governs: "Health, Family & New Beginnings",
    remedies: ["Green plants", "Bamboo shoots", "Rising sun imagery", "Wind chimes"],
    tips: [
      "The East is the direction of new beginnings — keep it bright and airy.",
      "Place healing plants like aloe vera or tulsi here.",
      "Avoid heavy walls or blocked windows in the East.",
    ],
    productSlug: "east",
  },
  {
    name: "South-East",
    icon: "🔥",
    element: "Fire",
    color: "bg-orange-50 border-orange-200",
    badge: "muted",
    governs: "Finance, Cooking & Energy",
    remedies: ["Red crystals", "Fire-related decor", "Kitchen items", "Agni Yantra"],
    tips: [
      "Ideal placement for the kitchen — fire element governs cooking and digestion.",
      "Red, orange or pink colors activate prosperity in this zone.",
      "Avoid placing water features in the South-East.",
    ],
    productSlug: "south-east",
  },
  {
    name: "South",
    icon: "⭐",
    element: "Fire",
    color: "bg-red-50 border-red-200",
    badge: "muted",
    governs: "Fame, Reputation & Recognition",
    remedies: ["Red or pink items", "Fame-related imagery", "Certificates/awards", "Triangular decor"],
    tips: [
      "Display your achievements and awards in the South zone.",
      "Red, pink, and maroon colors boost recognition energy here.",
      "Avoid mirrors in the South as they deflect positive energy.",
    ],
    productSlug: "south",
  },
  {
    name: "South-West",
    icon: "🏔️",
    element: "Earth",
    color: "bg-yellow-50 border-yellow-200",
    badge: "gold",
    governs: "Relationships, Stability & Marriage",
    remedies: ["Heavy furniture", "Earthen items", "Paired figurines", "Rose quartz"],
    tips: [
      "Place the master bedroom in the South-West for stability.",
      "Heavy items like wardrobes and bookshelves work well here.",
      "Rose quartz or paired figurines enhance relationship harmony.",
    ],
    productSlug: "south-west",
  },
  {
    name: "West",
    icon: "🌊",
    element: "Metal",
    color: "bg-cyan-50 border-cyan-200",
    badge: "muted",
    governs: "Creativity, Children & Education",
    remedies: ["Metal wind chimes", "White or grey decor", "Round shapes", "Laughing Buddha"],
    tips: [
      "Ideal for children's study areas to boost creativity and focus.",
      "Metal wind chimes activate the West for creative success.",
      "White, silver and grey tones work best in this zone.",
    ],
    productSlug: "west",
  },
  {
    name: "North-West",
    icon: "💨",
    element: "Metal + Air",
    color: "bg-slate-50 border-slate-200",
    badge: "muted",
    governs: "Travel, Helpful People & Support",
    remedies: ["White metals", "Vayu Yantra", "Travel imagery", "Bell metal items"],
    tips: [
      "Good zone for guest rooms — attracts helpful people and supporters.",
      "Metal items and white or silver colors activate this zone.",
      "Place travel-related items here if you want to expand internationally.",
    ],
    productSlug: "north-west",
  },
];

const FAQS = [
  {
    q: "What is Vastu Shastra?",
    a: "Vastu Shastra is an ancient Indian science of architecture and spatial arrangement. It aligns your living or working space with natural energy flows, the five elements (earth, water, fire, air, space), and directional energies to promote health, prosperity, and harmony.",
  },
  {
    q: "Do Vastu remedies really work?",
    a: "Vastu remedies work on the principle that our environment deeply influences our mental, physical, and energetic well-being. By correcting directional imbalances with specific materials, colors, and objects, many people report significant positive shifts in health, relationships, finances, and overall life quality.",
  },
  {
    q: "How quickly do Vastu remedies show results?",
    a: "Most people notice subtle shifts within 21-40 days of placing remedies correctly. However, deeper issues may take 3-6 months to fully resolve. Consistency in placement and maintaining cleanliness around the remedy area is key.",
  },
  {
    q: "Can I use multiple Vastu remedies at once?",
    a: "Yes — remedies for different zones can be used simultaneously. However, we recommend starting with the most pressing Vastu challenge first, then adding remedies for other zones gradually to allow your space to adjust.",
  },
  {
    q: "Do I need a Vastu expert to place these items?",
    a: "Our products come with detailed placement notes written by our certified Vastu consultant Prachi. For most homes, following these notes is sufficient. For complex cases or major structural issues, a personal consultation is recommended.",
  },
  {
    q: "What's the difference between B2C and B2B pricing?",
    a: "B2C (retail) pricing is for individual home buyers. B2B pricing is available for interior designers, Vastu consultants, and bulk buyers. You can register with your GST number and our team will review and approve your B2B account.",
  },
];

export default function VastuGuidePage() {
  return (
    <Layout>
      {/* Hero */}
      <section className="bg-gradient-to-br from-heer-cream via-heer-lavender/20 to-heer-cream py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="font-accent text-heer-gold text-xs uppercase tracking-widest mb-3">Ancient Wisdom, Modern Homes</p>
          <h1 className="font-heading text-4xl md:text-5xl text-heer-text mb-4">The HEER Vastu Guide</h1>
          <p className="font-body text-heer-muted text-lg max-w-2xl mx-auto">
            Understand each direction's energy, its governing element, and the best remedies to restore balance in your home.
          </p>
        </div>
      </section>

      {/* Directions */}
      <section className="py-14 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="font-heading text-2xl md:text-3xl text-heer-text mb-8">The 8 Vastu Directions</h2>
        <Accordion type="single" collapsible className="space-y-3" data-testid="accordion-directions">
          {DIRECTIONS.map((dir) => (
            <div key={dir.name} className={`border rounded-2xl overflow-hidden ${dir.color}`} data-testid={`accordion-direction-${dir.name.toLowerCase().replace("-", "")}`}>
              <AccordionItem value={dir.name} className="border-0">
                <AccordionTrigger className="px-6 py-4 hover:no-underline">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{dir.icon}</span>
                    <div className="text-left">
                      <p className="font-heading text-heer-text font-semibold text-base">{dir.name}</p>
                      <p className="font-body text-heer-muted text-sm">{dir.governs}</p>
                    </div>
                    <Badge variant="outline" className="ml-3 hidden sm:inline-flex">{dir.element}</Badge>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-6">
                  <div className="grid md:grid-cols-2 gap-6 pb-2">
                    <div>
                      <h4 className="font-accent font-medium text-heer-text text-sm mb-2">Recommended Remedies</h4>
                      <ul className="space-y-1.5">
                        {dir.remedies.map((r) => (
                          <li key={r} className="flex items-center gap-2 font-body text-sm text-heer-muted">
                            <span className="w-1.5 h-1.5 bg-heer-violet rounded-full shrink-0" />
                            {r}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-accent font-medium text-heer-text text-sm mb-2">Placement Tips</h4>
                      <ul className="space-y-2">
                        {dir.tips.map((t, i) => (
                          <li key={i} className="flex items-start gap-2 font-body text-sm text-heer-muted">
                            <span className="text-heer-gold mt-0.5 shrink-0">✦</span>
                            {t}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="pt-4 pb-2">
                    <Button asChild variant="outline" size="sm" className="gap-2" data-testid={`button-shop-direction-${dir.name}`}>
                      <Link to={`/products?direction=${dir.name}`}>
                        Shop {dir.name} Remedies <ArrowRight className="w-3 h-3" />
                      </Link>
                    </Button>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </div>
          ))}
        </Accordion>
      </section>

      {/* FAQ */}
      <section className="py-14 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <p className="font-accent text-heer-gold text-xs uppercase tracking-widest mb-2">Got Questions?</p>
            <h2 className="font-heading text-3xl text-heer-text">Frequently Asked Questions</h2>
          </div>
          <Accordion type="single" collapsible className="space-y-2" data-testid="accordion-faq">
            {FAQS.map((faq, i) => (
              <div key={i} className="border border-heer-lavender-dark rounded-xl overflow-hidden bg-heer-cream/50" data-testid={`accordion-faq-${i + 1}`}>
                <AccordionItem value={`faq-${i}`} className="border-0">
                  <AccordionTrigger className="px-5 py-3 text-left font-heading text-heer-text text-base font-semibold hover:no-underline">
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="px-5">
                    <p className="font-body text-heer-muted leading-relaxed">{faq.a}</p>
                  </AccordionContent>
                </AccordionItem>
              </div>
            ))}
          </Accordion>

          <div className="mt-10 text-center p-8 bg-heer-lavender/30 rounded-2xl">
            <h3 className="font-heading text-xl text-heer-text mb-2">Need a Personal Consultation?</h3>
            <p className="font-body text-heer-muted text-sm mb-4">Prachi offers personalized Vastu consultations for your home or office.</p>
            <Button
              asChild
              variant="whatsapp"
              className="gap-2"
              data-testid="button-consult-whatsapp"
            >
              <a href="https://wa.me/918275267680?text=Hi!%20I'd%20like%20to%20book%20a%20Vastu%20consultation." target="_blank" rel="noopener noreferrer">
                Book via WhatsApp <ArrowRight className="w-4 h-4" />
              </a>
            </Button>
          </div>
        </div>
      </section>
    </Layout>
  );
}
