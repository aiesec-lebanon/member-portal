import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="max-w-xl">
      <h1 className="t-title">Page not found</h1>
      <p className="mt-3 t-lead">It may have moved, or it may belong to a role you don&apos;t hold.</p>
      <ButtonLink href="/app" className="mt-6">
        Back to home
      </ButtonLink>
    </div>
  );
}
