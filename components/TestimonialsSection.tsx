import TestimonialsCarousel from "./TestimonialsCarousel";
import { testimonials } from "@/data/testimonials";

export default function TestimonialsSection() {
  return (
    <section className="py-32 bg-surface">

      <div className="max-w-7xl mx-auto px-6">

        <h2
          className="
          text-center
          text-5xl
          font-bold
          "
        >
          Member Stories
        </h2>
        <TestimonialsCarousel/>

      </div>

    </section>
  );
}