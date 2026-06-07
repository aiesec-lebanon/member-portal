import Image from "next/image";
import Link from "next/link";

import { Button } from "./ui/Button";

export default function CTABanner() {
  return (
    <section className="py-32">

      <div className="max-w-7xl mx-auto px-6">

        <div
          className="
          relative
          overflow-hidden
          rounded-[40px]
          "
        >
          <div className="absolute inset-0">

            <Image
              src="/images/cta/cta-banner.jpg"
              alt="Join AIESEC"
              fill
              className="
              object-cover
              "
            />

          </div>

          <div
            className="
            absolute
            inset-0
            bg-black/60
            "
          />

          <div
            className="
            relative
            z-10
            py-32
            px-10
            text-center
            "
          >
            <h2
              className="
              text-5xl
              font-bold
              text-white
              "
            >
              Ready To Begin?
            </h2>

            <p
              className="
              mt-6
              text-xl
              text-white/80
              "
            >
              Join thousands of young leaders
              building a better future.
            </p>

            <Link href="/apply">

              <Button
                size="lg"
                className="mt-10"
              >
                Join Now
              </Button>

            </Link>

          </div>

        </div>

      </div>

    </section>
  );
}