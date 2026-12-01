"use client";

import Image from "next/image";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { applicationSchema, ApplicationSchema } from "@/lib/validations";
import { universities } from "@/lib/constants";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Checkbox } from "@/components/ui/Checkbox";
import { Button } from "@/components/ui/Button";
import { SuccessModal } from "@/components/ui/SuccessModal";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

export default function ApplyPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: {
      errors,
    },
    reset,
  } = useForm<ApplicationSchema>({
    resolver:
      zodResolver(
        applicationSchema
      ),
  });

  async function onSubmit(
    data: ApplicationSchema
  ) {
    try {
      setLoading(true);

      const response =
        await fetch(
          "/api/apply",
          {
            method: "POST",

            headers: {
              "Content-Type":
                "application/json",
            },

            body:
              JSON.stringify(
                data
              ),
          }
        );

      if (!response.ok) {
        throw new Error();
      }

      reset();

      setSuccess(true);

    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <SuccessModal open={success} onClose={() => setSuccess(false)} />

      <div className="relative min-h-screen grid lg:grid-cols-2">

        <button
          onClick={() => router.back()} // Goes back to the last page. Use router.push('/') to force home.
          className="absolute top-6 right-6 z-50 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-primary text-slate-100 shadow-sm transition-all hover:bg-slate-50 hover:text-slate-900 focus:outline-none cursor-pointer"
          aria-label="Go back"
        >
          <ArrowLeft className="h-5 w-5" /> {/* Swap with <ArrowLeft /> if you prefer an arrow */}
        </button>

        {/* Left Side */}
        <div className="relative hidden lg:block">
          <Image
            src="/images/apply/apply-hero.jpg"
            alt="Apply"
            fill
            className="object-cover"
          />

          <div
            className="
            absolute
            inset-0
            bg-black/50
            "
          />

          <div
            className="
            absolute
            bottom-16
            left-16
            max-w-lg
            text-white
            "
          >
            <h2
              className="
              text-5xl
              font-bold
              "
            >
              Leadership Starts
              With A Decision.
            </h2>

            <p className="mt-4">
              Join a generation of
              young leaders creating
              impact across Lebanon.
            </p>

          </div>

        </div>

        {/* Right Side */}
        <div
          className="
        flex
        items-center
        justify-center
        px-6
        py-20
        "
        >

          {/* Form */}
          <form onSubmit={handleSubmit(
            onSubmit
          )}
            className="
          w-full
          max-w-xl
          space-y-6
          "
          >

            {/* Title */}
            <div>
              <h1
                className="
                text-5xl
                font-bold
                "
              >
                Apply Now
              </h1>

              <p
                className="
                mt-3
                text-muted
                "
              >
                Start your leadership journey.
              </p>
            </div>

            {/* Name */}
            <div>
              <Input
                placeholder="Full Name"
                error={!!errors.name}
                {...register("name")}
              />

              <p className="text-red-500 text-sm mt-2">
                {errors.name?.message}
              </p>
            </div>

            {/* Email */}
            <div>
              <Input
                placeholder="Email"
                error={!!errors.email}
                {...register("email")}
              />

              <p className="text-red-500 text-sm mt-2">
                {errors.email?.message}
              </p>
            </div>

            {/* Phone */}
            <div>
              <Input
                placeholder="Phone Number"
                error={!!errors.phone}
                {...register("phone")}
              />

              <p className="text-red-500 text-sm mt-2">
                {errors.phone?.message}
              </p>
            </div>

            {/* University */}
            <div>

              <Select
                error={
                  !!errors.university
                }
                {...register(
                  "university"
                )}
              >

                <option value="">
                  Select University
                </option>

                {universities.map((university) => (
                  <option
                    key={university}
                    value={university}
                  >
                    {university}
                  </option>
                ))
                }

              </Select>

              <p className="text-red-500 text-sm mt-2">
                {errors.university?.message}
              </p>

            </div>

            {/* Birthday */}
            <div>

              <Input
                type="date"
                error={
                  !!errors.birthday
                }
                {...register(
                  "birthday"
                )}
              />

              <p className="text-red-500 text-sm mt-2">
                {errors.birthday?.message}
              </p>

            </div>

            {/* Hidden from people: bots that fill it are refused */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
              {...register("website")}
            />

            {/* Optional: keep the application for the next round */}
            <label className="flex items-start gap-3">
              <Checkbox
                className="mt-1 h-5 w-5 shrink-0 accent-primary cursor-pointer"
                {...register("keepForNextRound")}
              />

              <span>
                Keep my details for AIESEC in Lebanon&apos;s next recruitment round (up to 12 months). Optional.
              </span>
            </label>

            {/* Notice */}
            <p className="text-sm text-muted">
              AIESEC in Lebanon will use your details to process your membership application and
              contact you about it. See our{" "}
              <Link href="/privacy" className="underline">
                Privacy Notice
              </Link>
              .
            </p>

            {/* Submit */}
            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={loading}
            >
              {loading
                ? "Submitting..."
                : "Submit Application"}
            </Button>
          </form>
        </div>
      </div>
    </>
  );
}
