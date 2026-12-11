"use client";

import Image from "next/image";
import { motion } from "framer-motion";

const journey = [
  "Join AIESEC",
  "Team Member",
  "Team Leader",
  "Vice President",
  "National Leadership",
];

export default function LeadershipJourney() {
  return (
    <section className="py-32 bg-surface">

      <div className="max-w-7xl mx-auto px-6">

        <div className="grid lg:grid-cols-2 gap-16 items-center">

          <div>

            <h2
              className="
              text-5xl
              font-bold
              "
            >
              Your Leadership Journey
            </h2>

            <p
              className="
              mt-6
              text-lg
              text-muted
              "
            >
              Leadership isn&apos;t taught in a classroom.
              It is developed through experiences,
              challenges and responsibility.
            </p>

            <div className="mt-12">

              {journey.map((step, index) => (
                <motion.div
                  key={step}
                  initial={{
                    opacity: 0,
                    x: -30,
                  }}
                  whileInView={{
                    opacity: 1,
                    x: 0,
                  }}
                  viewport={{
                    once: true,
                  }}
                  transition={{
                    delay: index * 0.1,
                  }}
                  className="
                  flex
                  items-center
                  gap-4
                  mb-6
                  "
                >
                  <div
                    className="
                    h-10
                    w-10
                    rounded-full
                    bg-primary
                    text-white
                    flex
                    items-center
                    justify-center
                    font-bold
                    "
                  >
                    {index + 1}
                  </div>

                  <span
                    className="
                    text-xl
                    font-medium
                    "
                  >
                    {step}
                  </span>

                </motion.div>
              ))}

            </div>

          </div>

          <div className="relative h-[600px]">

            <Image
              src="/images/leadership/timeline.jpg"
              alt="Leadership Journey"
              fill
              className="
              rounded-3xl
              object-cover
              shadow-premium
              "
            />

          </div>

        </div>

      </div>

    </section>
  );
}