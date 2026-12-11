"use client";

import Image from "next/image";
import Link from "next/link";

import { motion } from "framer-motion";

import { Button } from "./ui/Button";

export default function Hero() {
  return (
    <section
      className="
      relative
      min-h-screen
      overflow-hidden
      "
    >
      <Image
        src="/images/hero/hero-main.jpg"
        alt="AIESEC Lebanon"

        fill

        className="
        object-cover
        "
        priority
      />

      <div
        className="
        absolute
        inset-0
        bg-black/55
        "
      />

      <div
        className="
        relative
        z-10
        flex
        min-h-screen
        items-center
        "
      >
        <div className="max-w-7xl mx-auto px-6">

          <motion.h1
            initial={{
              opacity: 0,
              y: 40,
            }}

            animate={{
              opacity: 1,
              y: 0,
            }}

            transition={{
              duration: 0.8,
            }}

            className="
            max-w-4xl
            text-5xl
            md:text-7xl
            lg:text-8xl
            font-bold
            leading-[0.95]
            tracking-tight
            text-white
            "
          >
            Develop Yourself.
            <br />
            Impact Lebanon.
            <br />
            Lead The Future.
          </motion.h1>

          <motion.p
            initial={{
              opacity: 0,
            }}

            animate={{
              opacity: 1,
            }}

            transition={{
              delay: 0.3,
            }}

            className="
            mt-8
            max-w-2xl
            text-xl
            text-white/90
            "
          >
            Join the world&apos;s largest youth-led
            organization and build leadership
            through real experiences.
          </motion.p>

          <div
            className="
            mt-10
            flex
            flex-col
            gap-4
            sm:flex-row
            "
          >

            <Link href="/apply">
              <Button size="lg">
                Join Now
              </Button>
            </Link>

            <Button
              size="lg"
              variant="secondary"
            >
              Learn More
            </Button>

          </div>

        </div>
      </div>
    </section>
  );
}