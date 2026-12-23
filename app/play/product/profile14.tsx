import { useEffect, useRef } from "react";
import type { Season } from "@/lib/sim/types";

export default function Manager14({
  s,
  close,
  mutate,
}: {
  s: Season;
  close: () => void;
  mutate: (f: (s: Season) => void) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const c = s.careerIdentity!.setup;
  return (
    <dialog ref={ref} className="modal14" onCancel={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const value = (k: string) => String(data.get(k)).trim();
          mutate((n) => {
            const t = n.careerIdentity!.setup;
            t.name = value("name");
            t.manager.firstName = value("first");
            t.manager.lastName = value("last");
            t.manager.nationality = value("nation");
          });
          close();
        }}
      >
        <small>PERSONAL DETAILS</small>
        <h2>Manager profile</h2>
        {(
          [
            ["Career name", "name", c.name, 80],
            ["First name", "first", c.manager.firstName, 40],
            ["Last name", "last", c.manager.lastName, 40],
            ["Nationality", "nation", c.manager.nationality, 60],
          ] as const
        ).map(([label, key, val, max]) => (
          <label key={key}>
            {label}
            <input
              required
              name={key}
              defaultValue={val}
              maxLength={max}
              pattern=".*\S.*"
            />
          </label>
        ))}
        <p>
          {c.manager.playing} · {c.manager.profession}
        </p>
        <footer>
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="accent14">Apply changes</button>
        </footer>
      </form>
    </dialog>
  );
}
