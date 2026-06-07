"use client";

import {
  Globe,
  Briefcase,
  Trophy,
} from "lucide-react";

const items = [
  {
    title: "Leadership",

    icon: Trophy,

    description:
      "Develop practical leadership capabilities through real responsibility."
  },

  {
    title: "Professional Experience",

    icon: Briefcase,

    description:
      "Work in teams and projects that create measurable impact."
  },

  {
    title: "Global Network",

    icon: Globe,

    description:
      "Connect with young leaders from over 100 countries."
  }
];

export default function WhatWeDo() {
  return (
    <section className="py-32">

      <div className="max-w-7xl mx-auto px-6">

        <h2
          className="
          text-center
          text-5xl
          font-bold
          "
        >
          What We Do
        </h2>

        <div
          className="
          mt-16
          grid
          md:grid-cols-3
          gap-8
          "
        >
          {items.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.title}
                className="
                rounded-3xl
                border
                border-slate-200
                p-10
                transition-all
                hover:-translate-y-2
                hover:shadow-premium
                "
              >
                <Icon
                  size={40}
                  className="
                  text-primary
                  "
                />

                <h3
                  className="
                  mt-6
                  text-2xl
                  font-semibold
                  "
                >
                  {item.title}
                </h3>

                <p
                  className="
                  mt-4
                  text-muted
                  "
                >
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}