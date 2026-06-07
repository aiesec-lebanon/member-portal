"use client";

export default function Error({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div
      className="
      flex
      min-h-screen
      flex-col
      items-center
      justify-center
      "
    >
      <h1
        className="
        text-4xl
        font-bold
        "
      >
        Something went wrong
      </h1>

      <button
        onClick={reset}
        className="
        mt-6
        rounded-xl
        bg-primary
        px-6
        py-3
        text-white
        "
      >
        Try Again
      </button>
    </div>
  );
}
