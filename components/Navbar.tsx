"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";

import { useScrollDirection } from "@/hooks/useScrollDirection";
import { Button } from "@/components/ui/Button";
import Image from "next/image";

export default function Navbar() {
  const direction =
    useScrollDirection();

  const [open, setOpen] =
    useState(false);

  return (
    <>
      <motion.nav
        animate={{
          y:
            direction === "down"
              ? -100
              : 0,
        }}
        transition={{
          duration: 0.3,
        }}
        className="
        fixed
        top-0
        z-50
        w-full
        border-b
        border-slate-200
        bg-white/80
        backdrop-blur-xl
        "
      >
        <div
          className="
          mx-auto
          flex
          h-20
          max-w-7xl
          items-center
          justify-between
          px-6
          "
        >
          <Link href="https://aiesec.org">
            <div className="flex items-center gap-3">
              <Image
                src="/logos/aiesec-logo.png"
                alt="AIESEC Logo"
                width={150}  // Equivalent to h-10 (40px)
                height={40} // Equivalent to w-10 (40px)
                priority
                className="h-auto w-[150px] object-contain" 
              />
            </div>
          </Link>

          <div
            className="
            hidden
            items-center
            gap-8
            md:flex
            "
          >
            <a href="https://aieseclb.org">
              Home
            </a>

            <a href="#">
              Partners
            </a>

            <Link href="https://signup.aieseclb.org">
              <Button>
                Sign Up
              </Button>
            </Link>
          </div>

          <button
            onClick={() =>
              setOpen(!open)
            }
            className="md:hidden"
          >
            {open ? (
              <X />
            ) : (
              <Menu />
            )}
          </button>
        </div>
      </motion.nav>

      {open && (
        <div
          className="
          fixed
          top-20
          z-40
          w-full
          bg-white
          p-6
          shadow-lg
          md:hidden
          "
        >
          <div
            className="
            flex
            flex-col
            gap-4
            "
          >
            <a href="https://aieseclb.org">
              Home
            </a>

            <a href="#">
              Partners
            </a>

            <Link href="https://signup.aieseclb.org">
              Sign Up
            </Link>
          </div>
        </div>
      )}
    </>
  );
}