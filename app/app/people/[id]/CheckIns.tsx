import { ActionForm, SaveButton, TextField } from "@/components/app/forms";
import type { personCheckIns } from "@/lib/data/checkins";
import { shortDate } from "@/lib/format";

import { logCheckInAction } from "../../check-ins/actions";
import s from "../../engagement.module.css";

export function CheckIns({ personId, firstName, data }: { personId: number; firstName: string; data: NonNullable<Awaited<ReturnType<typeof personCheckIns>>> }) {
  return (
    <section className="card" aria-labelledby="check-ins">
      <div className="card-head">
        <h2 id="check-ins">Check-ins</h2>
      </div>
      {data.notes.length > 0 && (
        <ul className={s.notes}>
          {data.notes.map((n) => (
            <li key={n.id}>
              <p>{n.note}</p>
              <span>
                {n.by ? `${n.by}, ` : ""}
                {shortDate(n.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {data.canLog.map((o) => (
        <ActionForm key={o.id} action={logCheckInAction.bind(null, personId, o.id)} className={s.body}>
          <TextField
            name="note"
            label={data.canLog.length > 1 ? `Log a check-in for ${o.label}` : "Log a check-in"}
            hint={`What you talked about with ${firstName}. Seen by people who check in with this committee, and by ${firstName} if they download their data.`}
            long
            max={500}
            required
            value=""
          />
          <div>
            <SaveButton>Save</SaveButton>
          </div>
        </ActionForm>
      ))}
    </section>
  );
}
