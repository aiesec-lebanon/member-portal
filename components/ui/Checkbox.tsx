import * as React from "react";

type Props = React.InputHTMLAttributes<HTMLInputElement>;

export function Checkbox(props: Props) {
  return (
    <input
      type="checkbox"
      className="
      h-5
      w-5
      accent-primary
      cursor-pointer
      "
      {...props}
    />
  );
}