"use client";

import { useState, type FormEvent } from "react";
import type { UiStrings } from "@/lib/ui-strings";

/**
 * The contact form — the page's centre of gravity. Posts to the site's own
 * Worker (which keeps the message in D1) and writes the outcome into the
 * contract's status line. All words come from lib/ui-strings as props; the
 * component never reads lib/site-config.
 */
export function ContactForm({ strings: t }: { strings: UiStrings }) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [note, setNote] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus("sending");
    setNote("");
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") ?? ""),
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      if (response.ok) {
        form.reset();
        setStatus("sent");
        setNote(t.formOk);
      } else if (response.status === 429) {
        setStatus("error");
        setNote(t.formRateLimited);
      } else {
        setStatus("error");
        setNote(t.formInvalid);
      }
    } catch {
      setStatus("error");
      setNote(t.formError);
    }
  }

  return (
    <form className="contact-form" data-shipsite-contact aria-label={t.formAria} onSubmit={submit}>
      <h2>{t.formTitle}</h2>
      <label>
        {t.formName}
        <input type="text" name="name" autoComplete="name" placeholder={t.formNamePlaceholder} />
      </label>
      <label>
        {t.formEmail}
        <input type="email" name="email" required autoComplete="email" placeholder={t.formEmailPlaceholder} />
      </label>
      <label>
        {t.formMessage}
        <textarea name="message" required placeholder={t.formMessagePlaceholder} rows={6} />
      </label>
      <button className="ss-primary" type="submit" disabled={status === "sending"} aria-busy={status === "sending"}>
        {status === "sending" ? t.formSending : t.formSubmit}
      </button>
      <p className="contact-status" data-shipsite-status role="status" aria-live="polite">
        {status === "sent" ? t.formOk : note}
      </p>
      <p className="contact-note">{t.formPrivacyNote}</p>
    </form>
  );
}
