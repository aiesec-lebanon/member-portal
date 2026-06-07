"use client";

import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2 } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function SuccessModal({
  open,
  onClose,
}: Props) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="
            fixed
            inset-0
            bg-black/60
            z-50
            "
          />

          <motion.div
            initial={{
              opacity: 0,
              scale: 0.9,
            }}
            animate={{
              opacity: 1,
              scale: 1,
            }}
            exit={{
              opacity: 0,
              scale: 0.9,
            }}
            className="
            fixed
            left-1/2
            top-1/2
            z-50
            w-[90%]
            max-w-md
            -translate-x-1/2
            -translate-y-1/2
            rounded-3xl
            bg-white
            p-8
            text-center
            shadow-premium
            "
          >
            <CheckCircle2
              size={60}
              className="
              mx-auto
              text-green-500
              "
            />

            <h2
              className="
              mt-6
              text-3xl
              font-bold
              "
            >
              Application Submitted
            </h2>

            <p
              className="
              mt-4
              text-muted
              "
            >
              Thank you for applying to
              AIESEC in Lebanon.
              Our team will contact you soon.
            </p>

            <button
              onClick={onClose}
              className="
              mt-8
              w-full
              rounded-xl
              bg-primary
              py-3
              text-white
              "
            >
              Continue
            </button>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}