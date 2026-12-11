import Image from "next/image";

interface Props {
  name: string;
  role: string;
  quote: string;
  image: string;
}

export default function TestimonialCard({
  name,
  role,
  quote,
  image,
}: Props) {
  return (
    <div
      className="
      rounded-3xl
      bg-white
      p-8
      shadow-premium
      border border-slate-100
      "
    >
      <div className="flex items-center gap-4">

        <Image
          src={image}
          alt={name}
          width={70}
          height={70}
          className="
          rounded-full
          object-cover
          "
        />

        <div>

          <h4 className="font-semibold">
            {name}
          </h4>

          <p className="text-muted">
            {role}
          </p>

        </div>

      </div>

      <div className="mt-6 text-lg leading-relaxed">
        <span className="text-primary text-4xl block font-serif">
          &quot;
        </span>

        <p className="mt-2">
          {quote}
        </p>
      </div>

    </div>
  );
}