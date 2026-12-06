import { api } from "@repo/backend/api";
import { useMutation, useQuery } from "convex/react";
import { useActionState } from "react";

export function Guestbook() {
  const messages = useQuery(api.messages.list);
  const send = useMutation(api.messages.send);

  const [error, submit, pending] = useActionState(async (_: string | null, form: FormData) => {
    try {
      await send({ name: String(form.get("name") ?? ""), body: String(form.get("body") ?? "") });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Something went wrong";
    }
  }, null);

  return (
    <section className="mx-auto max-w-xl px-6 pb-32">
      <h2 className="text-2xl font-semibold">Guestbook</h2>
      <form action={submit} className="mt-4 flex flex-col gap-3">
        <input
          name="name"
          placeholder="Name"
          className="rounded-lg border border-current/20 bg-transparent px-3 py-2"
        />
        <textarea
          name="body"
          required
          placeholder="Say hi"
          className="rounded-lg border border-current/20 bg-transparent px-3 py-2"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-accent px-4 py-2 font-medium text-white disabled:opacity-50"
        >
          {pending ? "Sending…" : "Sign"}
        </button>
        {error && <p className="text-sm text-red-500">{error}</p>}
      </form>
      <ul className="mt-8 space-y-3">
        {messages === undefined && <li className="opacity-60">Loading…</li>}
        {messages?.map((m) => (
          <li key={m._id} className="rounded-lg border border-current/10 p-3">
            <span className="font-medium">{m.name}</span>: {m.body}
          </li>
        ))}
      </ul>
    </section>
  );
}
