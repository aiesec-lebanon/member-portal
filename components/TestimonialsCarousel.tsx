"use client";

import useEmblaCarousel from "embla-carousel-react";

import TestimonialCard from "./TestimonialCard";

import { testimonials } from "@/data/testimonials";

export default function TestimonialsCarousel() {

  const [emblaRef] =
    useEmblaCarousel({
      loop: true,
    });

  return (
    <div
      className="overflow-hidden"
      ref={emblaRef}
    >
      <div className="flex">

        {testimonials.map(
          (testimonial) => (
            <div
              key={testimonial.name}
              className="
              min-w-full
              md:min-w-[50%]
              lg:min-w-[33.333%]
              p-4
              "
            >
              <TestimonialCard
                {...testimonial}
              />
            </div>
          )
        )}

      </div>
    </div>
  );
}