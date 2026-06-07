export default function Footer() {
  return (
    <footer
      className="
      border-t
      border-slate-200
      py-12
      "
    >
      <div
        className="
        max-w-7xl
        mx-auto
        px-6
        "
      >
        <p
          className="
          text-center
          text-muted
          "
        >
          © {new Date().getFullYear()}
          {" "}
          AIESEC Lebanon.
          All Rights Reserved.
        </p>
      </div>
    </footer>
  );
}