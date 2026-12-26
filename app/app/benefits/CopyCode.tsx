import { CopyButton } from "@/components/app/CopyButton";

export const CopyCode = ({ code }: { code: string }) => <CopyButton text={code} label={`Copy code ${code}`} copiedLabel="Code copied" />;
