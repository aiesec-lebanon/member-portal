import Image from "next/image";

interface Props {
  title: string;
  frequency: string;
  image: string;
  description: string;
}

export default function EventCard({
  title,
  frequency,
  image,
  description,
}: Props) {
  return (
    <div
      className="
      group
      overflow-hidden
      rounded-3xl
      bg-white
      shadow-premium
      transition-all
      duration-300
      hover:-translate-y-3
      hover:shadow-2xl
      "
    >
      <div className="relative h-64">

        <Image
          src={image}
          alt={title}
          fill
          className="
          object-cover
          transition-transform duration-700
          group-hover:scale-105
          "
        />

      </div>

      <div className="p-8">

        <span
          className="
          rounded-full
          bg-primary/10
          px-3
          py-1
          text-sm
          text-primary
          "
        >
          {frequency}
        </span>

        <h3
          className="
          mt-4
          text-2xl
          font-semibold
          "
        >
          {title}
        </h3>

        <p
          className="
          mt-3
          text-muted
          "
        >
          {description}
        </p>

      </div>

    </div>
  );
}