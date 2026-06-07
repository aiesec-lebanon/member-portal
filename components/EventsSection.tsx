import EventCard from "./EventCard";
import { events } from "@/data/events";

export default function EventsSection() {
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
          National Events
        </h2>

        <div
          className="
          mt-16
          grid
          lg:grid-cols-3
          gap-8
          "
        >
          {events.map((event) => (
            <EventCard
              key={event.title}
              {...event}
            />
          ))}
        </div>

      </div>

    </section>
  );
}