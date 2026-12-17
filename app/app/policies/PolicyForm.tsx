import { ActionForm, CheckField, ChoiceField, FormSection, SaveButton, TextField } from "@/components/app/forms";
import { POLICY_AUDIENCES, type PolicyAudience } from "@/lib/compliance/values";

import s from "../compliance.module.css";
import { savePolicyAction } from "./actions";

const AUDIENCES = Object.entries(POLICY_AUDIENCES).map(([value, label]) => ({ value, label }));

type Values = { id: string; title: string; body: string; link: string | null; audience: PolicyAudience } | null;

export function PolicyForm({ policy }: { policy: Values }) {
  return (
    <ActionForm action={savePolicyAction.bind(null, policy?.id ?? null)} className="card-pad">
      <FormSection title="Policy">
        <TextField name="title" label="Title" value={policy?.title ?? ""} max={120} required />
        <TextField name="body" label="What it says" hint="What members agree to, in plain words. Line breaks are kept." value={policy?.body ?? ""} long max={5000} required />
        <TextField name="link" label="Link to the full document" hint="Optional. Starts with https://" type="url" value={policy?.link ?? ""} max={500} />
      </FormSection>
      <FormSection title="Who accepts it">
        <ChoiceField name="audience" label="Who must accept it" className="chips" value={policy?.audience ?? "ALL"} options={AUDIENCES} />
        {policy && (
          <div>
            <CheckField name="again" label="Ask everyone to accept again" checked={false} />
            <p className={s.note}>For a change people must agree to. Small fixes keep their acceptances.</p>
          </div>
        )}
      </FormSection>
      <div className="form-actions">
        <SaveButton>Save policy</SaveButton>
      </div>
    </ActionForm>
  );
}
