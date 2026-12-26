// Words wrapped in *stars* by an editor are shown in bold.
export function Highlight({ text }: { text: string }) {
  return text.split(/\*([^*]+)\*/g).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));
}
