"use client";

import { motion } from "framer-motion";
import { fadeUp } from "@/lib/motion";
import AnimatedCounter from "./AnimatedCounter";

const stats = [
  {
    value: 500,
    suffix: "+",
    label: "Members",
  },

  {
    value: 15,
    suffix: "+",
    label: "Universities",
  },

  {
    value: 1000,
    suffix: "+",
    label: "Alumni",
  },

  {
    value: 6,
    suffix: "",
    label: "Local Committees",
  },
];

export default function Statistics() {
  return (
    <section className="py-24 bg-surface">
      <div className="max-w-7xl mx-auto px-6">

        <div className="grid md:grid-cols-4 gap-8">

          {stats.map((stat) => (
            <motion.div
              key={stat.label}
              variants={fadeUp as any}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              className="
              rounded-2xl
              bg-white
              p-8
              text-center
              shadow-premium
              "
            >
              <h3 className="text-4xl font-bold text-primary">
                <AnimatedCounter
                  end={stat.value}
                  suffix={stat.suffix}
                />
              </h3>

              <p className="mt-2 text-muted">
                {stat.label}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}